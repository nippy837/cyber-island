package com.nippy.island.decoration;

import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.LifeState;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;

import static com.nippy.island.common.Rules.invalid;
import static com.nippy.island.common.Rules.require;
import static com.nippy.island.goal.GoalArchiveService.isTree;

// 布置操作只修改物品位置、放置状态和上一步快照，持久化由小岛事务完成。
public final class LayoutService {

    // 平面坐标保留至多两位小数，朝向为 0 到 359 度
    private static final Pattern POSE = Pattern.compile(
            "-?[0-9](?:[.][0-9]{1,2})?,-?[0-9](?:[.][0-9]{1,2})?,[0-9]{1,3}");

    // 两棵果树共十二颗可独立移动的苹果
    private static final Pattern APPLE = Pattern.compile("apple(?:[0-9]|1[01])");
    private static final double APPLE_RADIUS = 0.14;

    // 纪念树没有固定归位点，首次放回从草坪边缘向附近寻找空位
    private static final Spot MEMORY_ORIGIN = new Spot(-2.84, 0.24, 0.34);

    // 帆船固定在码头，皇冠和斗篷跟随小猫，不占草地
    private static final Set<String> DECORATIONS = Set.of("tent", "balloons", "windmill", "throne");

    // 与岛上模型共用初始位置和占地半径。苹果离开树枝后才占用草地
    private static final Map<String, Spot> DEFAULTS = Map.ofEntries(
            Map.entry("house", new Spot(0.31, -0.8, 1.16)),
            Map.entry("tree0", new Spot(2.93, -0.68, 0.47)),
            Map.entry("tree1", new Spot(-1.89, -0.46, 0.39)),
            Map.entry("pine0", new Spot(-3.98, -0.78, 0.23)),
            Map.entry("pine1", new Spot(-2.0, -2.06, 0.23)),
            Map.entry("pine2", new Spot(-1.46, -1.57, 0.23)),
            Map.entry("pine3", new Spot(-0.88, -2.6, 0.23)),
            Map.entry("pine4", new Spot(0.72, -2.75, 0.23)),
            Map.entry("pine5", new Spot(1.65, -2.36, 0.23)),
            Map.entry("pine6", new Spot(2.43, -1.95, 0.23)),
            Map.entry("pine7", new Spot(3.21, -1.43, 0.23)),
            Map.entry("pine8", new Spot(4.01, -0.47, 0.23)),
            Map.entry("tent", new Spot(-2.27, 1.12, 0.62)),
            Map.entry("balloons", new Spot(-1.13, 0.71, 0.23)),
            Map.entry("windmill", new Spot(3.72, 0.69, 0.43)),
            Map.entry("throne", new Spot(-1.78, 2.2, 0.56))
    );

    private record Spot(
            // 东西坐标
            double x,
            // 南北坐标
            double z,
            // 占地半径
            double radius
    ) {
        private double distance(Spot other) {
            return Math.hypot(x - other.x(), z - other.z());
        }

        // 岛的外缘、灯塔、邮箱和花圃不能被占用
        private boolean available(List<Spot> occupied) {
            return Math.hypot(x / (4.66 - radius), (z + 0.31) / (3.37 - radius)) <= 1
                    && Math.hypot(x + 3.03, z + 1.25) >= 0.65 + radius
                    && Math.hypot(x + 1.17, z - 1.41) >= 0.20 + radius
                    && (Math.abs(x - 1.97) >= 1.10 + radius || Math.abs(z - 1.36) >= 0.39 + radius)
                    && occupied.stream().allMatch(other -> distance(other) >= radius + other.radius());
        }
    }

    private LayoutService() {
    }

    static boolean isDecoration(String id) {
        return DECORATIONS.contains(id);
    }

    // 对方无需知道移入背包的商品及它们原来的位置
    public static Map<String, String> visibleLayout(LifeState life, List<String> placed) {
        return life.getLayout().entrySet().stream()
                .filter(entry -> visible(life, placed, entry.getKey()))
                .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
    }

    public static void move(IslandEntity island, String value) {
        //1、只接受有权限移动的物品和安全坐标，客户端提示不能代替服务端碰撞检查
        String[] input = value.split(":", 2);
        String id = input[0];
        checkItem(island, id);
        require(input.length == 2 && POSE.matcher(input[1]).matches(), "摆放位置有误");
        require(Integer.parseInt(input[1].split(",")[2]) < 360, "请选择有效角度");
        require(spot(id, input[1]).available(occupied(island, id)), "这里放不下，试试旁边的草地");

        //2、移动和从背包放回共用快照，一次撤销可恢复原来位置和展示状态
        snapshot(island);
        island.getLife().getLayout().put(id, input[1]);
        show(island, id);
    }

    public static void stow(IslandEntity island, String id) {
        checkItem(island, id);
        require(visible(island.getLife(), island.getPlaced(), id), "这件物品已经收起了");

        snapshot(island);
        if (isTree(id)) {
            island.getLife().getLayout().remove(id);
        } else if (isDecoration(id)) {
            island.getPlaced().remove(id);
        } else {
            island.getLife().getHidden().add(id);
        }
    }

    public static void restore(IslandEntity island, String id) {
        checkItem(island, id);
        require(!visible(island.getLife(), island.getPlaced(), id), "这件物品已经放回了");

        snapshot(island);
        place(island, id);
    }

    public static void resetItem(IslandEntity island, String id) {
        checkItem(island, id);
        require(!isTree(id), "纪念树没有初始位置，可以移动或收起");
        Spot origin = DEFAULTS.get(id);
        boolean displayed = visible(island.getLife(), island.getPlaced(), id);
        require(!displayed || origin == null || origin.available(occupied(island, id)), "原处已被占用，请先腾出空间");

        snapshot(island);
        island.getLife().getLayout().remove(id);
    }

    public static void resetAll(IslandEntity island) {
        snapshot(island);
        island.getLife().getLayout().clear();
        island.getLife().getHidden().clear();
    }

    private static void checkItem(IslandEntity island, String id) {
        require(DEFAULTS.containsKey(id) || APPLE.matcher(id).matches() || isTree(id), "请选择可布置的物品");
        require(!isDecoration(id) || island.getOwned().contains(id), "请先购买这件装饰");
    }

    // 快照只记录布局，撤销不能逆转购买、穿戴、成长和奖励
    private static void snapshot(IslandEntity island) {
        LifeState life = island.getLife();
        life.setPreviousLayout(new HashMap<>(life.getLayout()));

        List<String> hidden = new ArrayList<>(life.getHidden());
        island.getOwned().stream()
                .filter(LayoutService::isDecoration)
                .filter(id -> !island.getPlaced().contains(id))
                .forEach(hidden::add);
        life.setPreviousHidden(hidden);
    }

    // 购买不会覆盖布局的撤销记录
    static void placePurchase(IslandEntity island, String item) {
        if (isDecoration(item)) {
            place(island, item);
        } else {
            island.getPlaced().add(item);
        }
    }

    public static void undo(IslandEntity island) {
        LifeState life = island.getLife();
        require(life.getPreviousLayout() != null, "还没有可以撤销的调整");

        //1、恢复编辑前的坐标和显隐，清空已使用的撤销快照
        life.setLayout(life.getPreviousLayout());
        life.setPreviousLayout(null);
        List<String> hidden = life.getPreviousHidden();
        if (hidden == null) {
            return;
        }

        //2、后买的装饰排在原有物品后面，原位冲突时只需就近调整新物品
        life.setHidden(hidden.stream()
                .filter(id -> !isDecoration(id))
                .collect(Collectors.toCollection(ArrayList::new)));

        island.getPlaced().removeIf(LayoutService::isDecoration);
        island.getOwned().stream()
                .filter(LayoutService::isDecoration)
                .filter(id -> !hidden.contains(id))
                .forEach(id -> place(island, id));
        life.setPreviousHidden(null);
    }

    private static boolean visible(LifeState life, List<String> placed, String id) {
        if (isTree(id)) {
            return life.getLayout().containsKey(id);
        }
        return isDecoration(id) ? placed.contains(id) : !life.getHidden().contains(id);
    }

    private static void show(IslandEntity island, String id) {
        if (!isDecoration(id)) {
            island.getLife().getHidden().remove(id);
        } else if (!island.getPlaced().contains(id)) {
            island.getPlaced().add(id);
        }
    }

    private static List<Spot> occupied(IslandEntity island, String moving) {
        LifeState life = island.getLife();
        Map<String, String> layout = life.getLayout();
        Stream<String> extras = layout.keySet().stream().filter(id -> APPLE.matcher(id).matches() || isTree(id));

        return Stream.concat(DEFAULTS.keySet().stream(), extras)
                .filter(id -> !moving.equals(id) && visible(life, island.getPlaced(), id))
                .map(id -> spot(id, layout.get(id)))
                .toList();
    }

    private static Spot spot(String id, String pose) {
        Spot origin = isTree(id) ? MEMORY_ORIGIN : DEFAULTS.get(id);
        if (pose == null) {
            return origin;
        }

        String[] parts = pose.split(",");
        return new Spot(Double.parseDouble(parts[0]), Double.parseDouble(parts[1]),
                origin == null ? APPLE_RADIUS : origin.radius());
    }

    private static void place(IslandEntity island, String id) {
        //1、优先保留收起前的位置，没有独立坐标的苹果仍在原来的树上
        Map<String, String> layout = island.getLife().getLayout();
        String pose = layout.get(id);
        Spot preferred = spot(id, pose);

        if (preferred != null) {
            List<Spot> occupied = occupied(island, id);

            if (isTree(id) || !preferred.available(occupied)) {
                //2、原位被占用时按编辑器的 0.1 单位网格就近安放，保留朝向
                Spot next = preferred.available(occupied) ? preferred : nearest(preferred, occupied);
                String degrees = pose == null ? initialAngle(id) : pose.split(",")[2];
                layout.put(id, next.x() + "," + next.z() + "," + degrees);
            }
        }

        show(island, id);
    }

    private static Spot nearest(Spot preferred, List<Spot> occupied) {
        return IntStream.rangeClosed(-45, 45).boxed()
                .flatMap(x -> IntStream.rangeClosed(-35, 30)
                        .mapToObj(z -> new Spot(x / 10.0, z / 10.0, preferred.radius())))
                .filter(spot -> spot.available(occupied))
                .min(Comparator.comparingDouble(preferred::distance))
                .orElseThrow(() -> invalid("草地上暂时放不下，请先腾出空间"));
    }

    private static String initialAngle(String id) {
        return switch (id) {
            case "house" -> "337";
            case "tent" -> "14";
            case "balloons" -> "11";
            case "windmill" -> "341";
            default -> "0";
        };
    }
}
