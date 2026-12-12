package com.nippy.island;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.ZonedDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import java.util.regex.Pattern;

final class LifeService {

    private static final int MAX_GOALS = 10;
    private static final int MAX_PETS_PER_DAY = 3;
    private static final int MAX_HOUSE_LEVEL = 5;
    private static final Pattern INVALID_TEXT = Pattern.compile("[\\p{Cc}\\p{Zl}\\p{Zp}]");
    private static final Pattern TARGET = Pattern.compile("[0-9]{1,3}");

    // 存档只记分类编号，日记记录解锁的物品
    private static final Map<String, String> TROPHIES = Map.of(
            "study", "书架", "sport", "哑铃", "work", "工具箱", "sleep", "月亮挂饰",
            "water", "泉水", "code", "小机器人", "goal", "纪念碑"
    );

    private record Project(
            // 建筑名称
            String name,
            // 需要的小岛等级
            int level,
            // 金币费用
            int coins,
            // 木材费用
            int wood,
            // 钻石费用
            int diamonds
    ) {
    }

    private static final Map<Integer, Project> HOUSES = Map.of(
            2, new Project("花园小屋", 5, 150, 1, 0),
            3, new Project("阁楼海景房", 8, 300, 2, 0),
            4, new Project("双层别墅", 12, 600, 3, 0),
            5, new Project("玻璃花房庄园", 18, 1200, 4, 0)
    );

    private static final Map<String, Project> AREAS = Map.of(
            "garden", new Project("菜园", 8, 180, 0, 0),
            "aquarium", new Project("水下世界", 8, 300, 0, 0),
            "forest", new Project("森林瀑布", 15, 450, 0, 0),
            "spring", new Project("温泉", 15, 600, 0, 1),
            "observatory", new Project("天文台", 20, 800, 0, 2),
            "archipelago", new Project("私人群岛", 30, 1500, 0, 3)
    );

    private static final Map<String, Integer> ROUTES = Map.of("wild", 10, "reef", 12, "archipelago", 30);

    // 航线和各自可找到的唯一纪念物
    private static final Map<String, String> SOUVENIRS = Map.of(
            "wild", "旧航海图",
            "reef", "月光珍珠",
            "archipelago", "海风徽章"
    );

    private LifeService() {
    }

    static void apply(IslandEntity island, LifeDTO input, ZonedDateTime time) {
        long now = time.toInstant().toEpochMilli();
        String today = time.toLocalDate().toString();
        String value = input.value() == null ? "" : input.value().strip();
        LifeState life = island.getLife();

        switch (input.type()) {
            case NAME_CAT -> {
                checkTitle(value, 10, "猫名");
                life.setCatName(value);
                life.addEntry(now, "给小猫取了一个名字，叫「" + value + "」。");
            }
            case PET -> pet(life, today, now);
            case FEED -> feed(island, now);
            case COLLECT -> IslandNature.collect(island, value, now);
            case SNOWMAN -> IslandNature.snowman(island, now);
            case WISH -> IslandNature.wish(island, now, today);
            case CAST -> FishingService.cast(island, now);
            case REEL -> FishingService.reel(island, now);
            case SELL, RELEASE, TANK, UNTANK -> FishingService.handleFish(island, input.type(), value, now);
            case ADD_GOAL -> addGoal(life, value, input.extra(), now);
            case CHECK_GOAL -> checkGoal(island, value, today, now);
            case REMOVE_GOAL -> {
                require(life.getGoals().removeIf(goal -> goal.id().equals(value)), "没有找到这棵目标树");
                refreshTree(life);
            }
            case UPGRADE -> upgrade(island, now);
            case HOUSE -> {
                require(value.matches("[1-5]") && Integer.parseInt(value) <= life.getHouseLevel(), "请先升级小屋");
                life.setHouse(Integer.parseInt(value));
            }
            case BUILD -> build(island, value, now);
            case EXPLORE -> explore(island, value, today, now);
            case SOUVENIR -> souvenir(island, value, today, now);
            case LAYOUT, STOW, RESTORE, RESET_ITEM, RESET_LAYOUT, UNDO_LAYOUT ->
                    LayoutService.apply(island, input.type(), value);
            default -> throw invalid("小岛还没有这种玩法");
        }
    }

    private static void pet(LifeState life, String today, long now) {
        // 每天前三次抚摸增加亲密度，之后也能继续互动
        if (!today.equals(life.getPetDate())) {
            life.setPetDate(today);
            life.setPetCount(0);
        }

        if (life.getPetCount() < MAX_PETS_PER_DAY) {
            life.setPetCount(life.getPetCount() + 1);
            life.setBond(life.getBond() + 1);
        }

        String name = life.getCatName();
        String action = switch (life.getPersonality()) {
            case "clingy" -> "跟着你绕了两圈，又把爪子搭在你手心。";
            case "foodie" -> "闻了闻你的手，像在找小零食。";
            case "shy" -> life.getBond() < 7 ? "小心地凑了过来。" : "终于肯在你膝上打盹了。";
            case "playful" -> "扑向你晃动的手指，轻轻拍了一下。";
            default -> life.getBond() < 7 ? "装作没听见，尾巴却翘了起来。" : "悄悄把脑袋靠在了你肩上。";
        };

        if (life.getBond() >= 20 && life.getPetCount() == 1) {
            action = "认出了你的脚步声，主动跑来蹭蹭你。";
        }
        life.setCatHint(name + action);
        if (life.getPetCount() == 1) {
            life.addEntry(now, life.getCatHint());
        }
    }

    private static void feed(IslandEntity island, long now) {
        int crumbs = island.getCollection().getOrDefault("crumbs", 0);
        require(crumbs > 0, "没有面包屑了，留心海鸥带回的小礼物");

        island.getCollection().put("crumbs", crumbs - 1);
        LifeState life = island.getLife();
        life.setBond(life.getBond() + 3);
        life.setCatHint(life.getCatName() + "吃完面包屑，满足地打了个滚。");
        life.addEntry(now, life.getCatHint());
    }

    static String category(String value) {
        String category = value == null || value.isBlank() ? "goal" : value;
        require(TROPHIES.containsKey(category), "请选择有效的活动分类");

        return category;
    }

    static void recordActivity(LifeState life, String category, long now) {
        if ("work".equals(category)) {
            life.setWood(life.getWood() + 1);
        }
        if (!"goal".equals(category)) {
            unlock(life, category, now);
        }

        life.setCatHint(life.getCatName() + "叼来一朵小花，庆祝你又完成了一件事。");
    }

    private static void unlock(LifeState life, String category, long now) {
        if (!life.getTrophies().contains(category)) {
            life.getTrophies().add(category);
            life.addEntry(now, "今天的坚持给岛上添了一件纪念物「" + TROPHIES.get(category) + "」。");
        }
    }

    private static void checkTitle(String value, int limit, String label) {
        require(!value.isBlank() && value.codePointCount(0, value.length()) <= limit
                && !INVALID_TEXT.matcher(value).find(), label + "请填 1 到 " + limit + " 个字，不含换行");
    }

    private static void addGoal(LifeState life, String title, String extra, long now) {
        checkTitle(title, 30, "目标");
        require(life.getGoals().size() < MAX_GOALS, "最多同时种下 10 棵目标树");
        String[] parts = extra == null ? new String[0] : extra.split(",", 2);
        require(parts.length == 2 && TARGET.matcher(parts[1]).matches(), "请选择分类和天数");

        String category = category(parts[0]);
        int target = Integer.parseInt(parts[1]);
        require(target >= 7 && target <= 365, "目标天数请填写 7 到 365");

        life.getGoals().addFirst(new LifeState.Goal(UUID.randomUUID().toString(), title, 0, target, category, ""));
        life.addEntry(now, "为「" + title + "」种下一棵小树苗。");
        refreshTree(life);
    }

    private static void checkGoal(IslandEntity island, String id, String today, long now) {
        //1、按北京时间每天只能长大一次，中途停下不会损失进度
        LifeState life = island.getLife();
        List<LifeState.Goal> goals = life.getGoals();
        LifeState.Goal goal = goals.stream()
                .filter(item -> item.id().equals(id))
                .findFirst()
                .orElseThrow(() -> invalid("找不到这棵目标树"));
        require(!today.equals(goal.lastDate()), "今天已经打过卡啦");
        require(goal.days() < goal.target(), "这棵目标树已经长成");

        //2、留下每日记录，周里程碑或完成日只发一份钻石
        int days = goal.days() + 1;
        goals.set(goals.indexOf(goal), new LifeState.Goal(id, goal.title(), days, goal.target(), goal.category(), today));
        island.setXp(island.getXp() + 15);
        island.setCoins(island.getCoins() + 15);
        recordActivity(life, goal.category(), now);
        if (days % 7 == 0 || days == goal.target()) {
            island.getCollection().merge("diamond", 1, Integer::sum);
        }
        if (days == goal.target()) {
            unlock(life, "goal", now);
        }

        String note = days == goal.target() ? "，目标树已长成！" : "，树苗又长高了一点。";
        life.addEntry(now, "「" + goal.title() + "」坚持了 " + days + " 天" + note);
        refreshTree(life);
    }

    private static void refreshTree(LifeState life) {
        LifeState.Goal representative = life.getGoals().stream()
                .max(Comparator.comparingDouble(goal -> (double) goal.days() / goal.target()))
                .orElse(null);

        life.setTreeDays(representative == null ? 0 : representative.days());
        life.setTreeTarget(representative == null ? 0 : representative.target());
    }

    private static void upgrade(IslandEntity island, long now) {
        LifeState life = island.getLife();
        require(life.getHouseLevel() < MAX_HOUSE_LEVEL, "小屋已升到最高等级");
        int next = life.getHouseLevel() + 1;

        pay(island, HOUSES.get(next), now);
        life.setHouseLevel(next);
        life.setHouse(next);
    }

    private static void build(IslandEntity island, String id, long now) {
        require(AREAS.containsKey(id), "请选择可扩建区域");
        require(!island.getLife().getAreas().contains(id), "这里已经建好了");

        pay(island, AREAS.get(id), now);
        island.getLife().getAreas().add(id);
    }

    private static void pay(IslandEntity island, Project project, long now) {
        LifeState life = island.getLife();
        int diamonds = island.getCollection().getOrDefault("diamond", 0);
        require(island.level() >= project.level(), "升到 " + project.level() + " 级后再来建设吧");
        require(island.getCoins() >= project.coins(), "金币还不够");
        require(life.getWood() >= project.wood(), "木材不足，试试完成工作待办或去沙滩捡漂流木");
        require(diamonds >= project.diamonds(), "钻石还不够，试试坚持目标打卡");

        island.setCoins(island.getCoins() - project.coins());
        island.getCollection().put("diamond", diamonds - project.diamonds());
        life.setWood(life.getWood() - project.wood());
        life.addEntry(now, "岛上建好了「" + project.name() + "」。");
    }

    private static void explore(IslandEntity island, String id, String today, long now) {
        //1、按目的地核验船、等级和区域建设
        require(ROUTES.containsKey(id), "这条航线暂未开放");
        require(island.level() >= ROUTES.get(id), "等级还不够，先继续经营小岛吧");
        require(island.getOwned().contains("boat") && island.getPlaced().contains("boat"), "出发前请先买好并摆放帆船");
        LifeState life = island.getLife();
        require(!"archipelago".equals(id) || life.getAreas().contains(id), "请先建设自己的私人群岛");
        require(!today.equals(life.getExploredOn().get(id)), "今天已去过这里，明天再启航吧");

        //2、首次探索奖励钻石，每次到访都会找到不同物资
        boolean first = !life.getExpeditions().contains(id);
        if (first) {
            life.getExpeditions().add(id);
            island.getCollection().merge("diamond", 1, Integer::sum);
        }

        life.getExploredOn().put(id, today);
        int wood = ThreadLocalRandom.current().nextInt(1, 4);
        int shells = ThreadLocalRandom.current().nextInt(1, 6);
        life.setWood(life.getWood() + wood);
        life.setShells(life.getShells() + shells);
        island.setXp(island.getXp() + 10);
        String destination = switch (id) {
            case "wild" -> "无人岛";
            case "reef" -> "珊瑚礁";
            default -> "私人群岛";
        };
        life.addEntry(now, "从" + destination + "带回 " + wood + " 木材、" + shells + " 贝壳"
                + (first ? "和 1 颗钻石。" : "。"));
    }

    private static void souvenir(IslandEntity island, String id, String today, long now) {
        //1、仅接受当天已出航的海域，未找到时可再次登岛
        LifeState life = island.getLife();
        require(SOUVENIRS.containsKey(id) && today.equals(life.getExploredOn().get(id)), "请先乘船抵达这片海域");
        require(island.getPlaced().contains("boat"), "请先把帆船停在码头");
        require(!life.getSouvenirs().contains(id), "这件纪念物已经收藏过啦");

        //2、仅首次找到时奖励金币，不能通过反复上岸领取
        life.getSouvenirs().add(id);
        island.setCoins(island.getCoins() + 15);
        life.addEntry(now, "远航找到「" + SOUVENIRS.get(id) + "」，获得 15 枚金币。");
    }

    static void require(boolean valid, String message) {
        if (!valid) {
            throw invalid(message);
        }
    }

    static ResponseStatusException invalid(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
