package com.nippy.island.decoration;

import com.nippy.island.decoration.Placement.Footprint;
import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.LifeState;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Predicate;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import static com.nippy.island.common.Rules.invalid;
import static com.nippy.island.common.Rules.require;
import static com.nippy.island.goal.GoalArchiveService.isTree;

// 一次操作对应一个布局快照，保存、撤销、好友显示均以岛主的实际库存为准。
public final class LayoutService {

    private static final int MAX_MOVES = 12;
    // 兼容未迁移的旧布置。只处理这五类坐标和收纳记录，购买凭据由补偿事务处理。
    private static final Set<String> LEGACY_FIXTURES = Set.of("spring", "forest", "aquarium", "observatory", "archipelago");
    // 平面坐标保留至多两位小数，朝向为 0 到 359 度。
    private static final Pattern POSE = Pattern.compile(
            "-?[0-9]{1,2}(?:[.][0-9]{1,2})?,-?[0-9]{1,2}(?:[.][0-9]{1,2})?,[0-9]{1,3}");

    private LayoutService() {
    }

    static boolean isDecoration(String id) {
        return ShopService.PRICES.containsKey(id) && Placement.ITEMS.containsKey(id);
    }

    // 对方无需知道移入背包的商品及它们原来的位置。
    public static Map<String, String> visibleLayout(LifeState life, List<String> placed) {
        return life.getLayout().entrySet().stream()
                .filter(entry -> visible(life, placed, entry.getKey()))
                .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
    }

    // 旧的单岛存档没有桥和沿路保护带。读取时仅在内存中修正与新地形或其他物件相撞的坐标。
    // 先固定仍可用的全部位置，再为冲突项找最近空地。直到玩家主动保存布置前不回写旧数据。
    public static void align(IslandEntity island) {
        LifeState life = island.getLife();
        Map<String, String> layout = life.getLayout();
        layout.keySet().removeAll(LEGACY_FIXTURES);
        life.getHidden().removeAll(LEGACY_FIXTURES);
        if (life.getPreviousLayout() != null) life.getPreviousLayout().keySet().removeAll(LEGACY_FIXTURES);
        if (life.getPreviousHidden() != null) life.getPreviousHidden().removeAll(LEGACY_FIXTURES);
        if (layout.isEmpty()) return;
        Map<String, Footprint> taken = occupied(island);
        List<Placement> custom = new ArrayList<>();
        for (Map.Entry<String, String> entry : layout.entrySet()) {
            if (taken.remove(entry.getKey()) != null) custom.add(Placement.at(entry.getKey(), entry.getValue()));
        }
        // JSON 对象的遍历顺序不固定。优先保留占地更大的建筑，访客、岛主和相册得到同一布置。
        custom.sort(Comparator.<Placement>comparingDouble(p -> Placement.item(p.id()).radius())
                .reversed().thenComparing(Placement::id));
        List<Placement> conflicts = new ArrayList<>();
        for (Placement pose : custom) {
            Footprint shape = pose.footprint();
            if (LayoutTerrain.accepts(pose, shape) && taken.values().stream().noneMatch(shape::overlaps)) {
                taken.put(pose.id(), shape);
            } else {
                conflicts.add(pose);
            }
        }
        for (Placement conflict : conflicts) {
            Placement next = nearest(conflict, taken.values());
            // 极端拥挤的历史布局也要能进岛，原物件保留给玩家手动移动或收纳。
            if (next != null) layout.put(conflict.id(), next.encode());
            taken.put(conflict.id(), (next == null ? conflict : next).footprint());
        }
    }

    // 单件依旧使用 id:x,z,角度。玩家确认让位预览后，用 | 附上需要挪动的邻居。
    public static void move(IslandEntity island, String value) {
        require(value.length() <= 600, "请分几次调整");
        String[] input = value.split("[|]", -1);
        require(input.length <= MAX_MOVES, "请分几次调整");
        Map<String, Footprint> occupied = occupied(island);
        Map<String, String> updates = new HashMap<>();
        List<Footprint> targets = new ArrayList<>();
        for (String part : input) {
            String[] pair = part.split(":", 2);
            String id = pair[0];
            checkItem(island, id);
            require(pair.length == 2 && POSE.matcher(pair[1]).matches(), "摆放位置有误");
            require(Integer.parseInt(pair[1].split(",")[2]) < 360, "请选择有效角度");
            require(updates.put(id, pair[1]) == null, "同一件物品只能移动一次");
            Footprint old = occupied.remove(id);
            if (!targets.isEmpty()) {
                // 不允许借让位取出别人的纪念树、未展示的商品或仍在枝头的苹果。
                require(old != null && old.overlaps(targets.getFirst()), "周围的布置已改变，请重新选址");
            }
            Placement placement = Placement.at(id, pair[1]);
            Footprint shape = placement.footprint();
            require(LayoutTerrain.accepts(placement, shape), "这里放不下，试试白点附近");
            targets.add(shape);
        }

        for (Footprint target : targets) {
            require(occupied.values().stream().noneMatch(target::overlaps), "位置重叠了，试试旁边的白点");
            occupied.put(target.id(), target);
        }
        snapshot(island);
        island.getLife().getLayout().putAll(updates);
        show(island, targets.getFirst().id());
    }

    public static void stow(IslandEntity island, String id) {
        checkItem(island, id);
        require(!Placement.item(id).essential(), "这座建筑可以移动，需要为它保留位置");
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
        place(island.getLife().getLayout(), occupied(island), id, null);
        show(island, id);
    }

    public static void resetItem(IslandEntity island, String id) {
        checkItem(island, id);
        require(!isTree(id), "纪念树没有初始位置，可以移动或收起");
        Placement origin = Placement.at(id, null);
        if (origin != null && visible(island.getLife(), island.getPlaced(), id)) {
            Map<String, Footprint> neighbors = occupied(island);
            neighbors.remove(id);
            require(neighbors.values().stream().noneMatch(origin.footprint()::overlaps), "原处已被占用，请先腾出空间");
        }
        snapshot(island);
        island.getLife().getLayout().remove(id);
    }

    public static void resetAll(IslandEntity island) {
        snapshot(island);
        island.getLife().getLayout().clear();
        island.getLife().getHidden().clear();
    }

    private static void checkItem(IslandEntity island, String id) {
        require(Placement.ITEMS.containsKey(id) || Placement.APPLE.matcher(id).matches() || isTree(id), "请选择可布置的物品");
        require(!isDecoration(id) || island.getOwned().contains(id), "请先购买这件装饰");
        require(available(island.getLife(), id), "这座建筑还没有出现在岛上");
    }

    // 一级菜园从登岛起就存在，扩建只增加地块，不改变玩家选好的位置。
    private static boolean available(LifeState life, String id) {
        return switch (id) {
            case "tank" -> !life.getTank().isEmpty();
            case "goalTree" -> life.getTreeTarget() > 0 || life.isTreeMatured();
            default -> !LEGACY_FIXTURES.contains(id);
        };
    }

    // 快照只记录布局，撤销不能逆转购买、穿戴、成长和奖励。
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

    static void placePurchase(IslandEntity island, String item) {
        if (isDecoration(item)) placeNew(island, item);
        island.getPlaced().add(item);
    }

    // 买入或首次放鱼时为上一步快照也寻找可用位置，随后撤销不会撞上新物件。
    public static void placeNew(IslandEntity island, String id) {
        LifeState life = island.getLife();
        // 新购时避开帐篷和信箱。老岛的默认位置、手动摆放及重置规则保持不变。
        String suggestion = switch (id) {
            case "throne" -> "-3.56,1.42,18";
            case "balloons" -> "5.89,0.72,0";
            default -> null;
        };
        place(life.getLayout(), occupied(island), id, suggestion);
        Map<String, String> previous = life.getPreviousLayout();
        List<String> hidden = life.getPreviousHidden();
        if (previous != null && hidden != null) {
            Map<String, Footprint> before = occupied(previous, key ->
                    available(life, key) && !hidden.contains(key) && (!isDecoration(key) || island.getOwned().contains(key)));
            place(previous, before, id, suggestion);
        } else if (previous != null && suggestion != null) {
            // 最早的快照只有坐标，撤销时会沿用当前收纳状态。
            place(previous, occupied(previous, key -> isTree(key) || visible(life, island.getPlaced(), key)), id, suggestion);
        }
    }

    public static void undo(IslandEntity island) {
        LifeState life = island.getLife();
        require(life.getPreviousLayout() != null, "还没有可以撤销的调整");

        life.setLayout(life.getPreviousLayout());
        life.setPreviousLayout(null);
        List<String> hidden = life.getPreviousHidden();
        if (hidden == null) {
            align(island);
            return;
        }
        life.setHidden(hidden.stream()
                .filter(id -> !isDecoration(id))
                .collect(Collectors.toCollection(ArrayList::new)));
        island.getPlaced().removeIf(LayoutService::isDecoration);
        island.getOwned().stream()
                .filter(LayoutService::isDecoration)
                .filter(id -> !hidden.contains(id))
                .forEach(island.getPlaced()::add);
        life.setPreviousHidden(null);
        align(island);
    }

    private static boolean visible(LifeState life, List<String> placed, String id) {
        if (isTree(id)) return life.getLayout().containsKey(id);
        if (isDecoration(id)) return placed.contains(id);
        return available(life, id) && !life.getHidden().contains(id);
    }

    private static void show(IslandEntity island, String id) {
        if (!isDecoration(id)) {
            island.getLife().getHidden().remove(id);
        } else if (!island.getPlaced().contains(id)) {
            island.getPlaced().add(id);
        }
    }

    private static Map<String, Footprint> occupied(IslandEntity island) {
        LifeState life = island.getLife();
        return occupied(life.getLayout(), id -> visible(life, island.getPlaced(), id));
    }

    private static Map<String, Footprint> occupied(Map<String, String> layout, Predicate<String> visible) {
        Set<String> ids = new HashSet<>(Placement.ITEMS.keySet());
        layout.keySet().stream().filter(id -> Placement.APPLE.matcher(id).matches() || isTree(id)).forEach(ids::add);
        Map<String, Footprint> result = new HashMap<>();
        for (String id : ids) {
            if (visible.test(id)) result.put(id, Placement.at(id, layout.get(id)).footprint());
        }
        return result;
    }

    private static void place(Map<String, String> layout, Map<String, Footprint> occupied, String id, String suggestion) {
        occupied.remove(id);
        if (suggestion != null && !layout.containsKey(id)) {
            Placement candidate = Placement.at(id, suggestion);
            Footprint shape = candidate.footprint();
            if (LayoutTerrain.accepts(candidate, shape) && occupied.values().stream().noneMatch(shape::overlaps)) {
                layout.put(id, suggestion);
                return;
            }
        }
        Placement preferred = Placement.at(id, layout.get(id));
        if (preferred == null) return;
        Footprint target = preferred.footprint();
        if (!LayoutTerrain.accepts(preferred, target) || occupied.values().stream().anyMatch(target::overlaps)) {
            Placement next = nearest(preferred, occupied.values());
            if (next == null) throw invalid("暂时放不下，请先腾出空间");
            layout.put(id, next.encode());
        } else if (isTree(id)) {
            layout.put(id, preferred.encode());
        }
    }

    private static Placement nearest(Placement preferred, Collection<Footprint> occupied) {
        Placement nearest = null;
        double best = Double.MAX_VALUE;
        double angle = Math.toRadians(Math.round(Math.toDegrees(preferred.angle())));
        for (int i = LayoutTerrain.LEFT; i <= LayoutTerrain.RIGHT; i++) {
            for (int j = LayoutTerrain.TOP; j <= LayoutTerrain.BOTTOM; j++) {
                double x = i / 10.0, z = j / 10.0;
                double distance = Math.hypot(x - preferred.x(), z - preferred.z());
                if (distance >= best) continue;
                Placement next = new Placement(preferred.id(), x, z, angle);
                Footprint shape = next.footprint();
                if (LayoutTerrain.accepts(next, shape) && occupied.stream().noneMatch(shape::overlaps)) {
                    nearest = next;
                    best = distance;
                }
            }
        }
        return nearest;
    }
}
