package com.nippy.island.construction;

import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.LifeState;

import java.util.Map;

import static com.nippy.island.common.Rules.require;

// 建造、升级与房屋外观切换。建造费用只在首次获得时扣除。
public final class ConstructionService {

    public record Project(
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

    public static final Map<Integer, Project> HOUSES = Map.of(
            1, new Project("温馨木屋", 1, 0, 0, 0),
            2, new Project("花园小屋", 1, 5, 0, 0),
            3, new Project("阁楼海景房", 3, 180, 1, 0),
            4, new Project("双层别墅", 8, 600, 3, 0),
            5, new Project("玻璃花房庄园", 12, 1200, 4, 0)
    );

    public static final Map<String, Project> AREAS = Map.of(
            "garden", new Project("菜园扩建", 4, 180, 0, 0),
            "aquarium", new Project("水下世界", 8, 300, 0, 0),
            "forest", new Project("森林瀑布", 15, 450, 0, 0),
            "spring", new Project("温泉", 15, 600, 0, 1),
            "observatory", new Project("天文台", 20, 800, 0, 2),
            "archipelago", new Project("私人群岛", 30, 1500, 0, 3)
    );

    private ConstructionService() {
    }

    // 切换已拥有的外观时保留建筑等级、布局和库存
    public static void chooseHouse(LifeState life, String value) {
        require(value.length() == 1 && value.charAt(0) >= '1' && value.charAt(0) <= '9', "请先升级小屋");
        int level = Integer.parseInt(value);
        require(level <= life.getHouseLevel() && HOUSES.containsKey(level), "请先升级小屋");

        life.setHouse(level);
    }

    public static void upgrade(IslandEntity island, long now) {
        LifeState life = island.getLife();
        int next = life.getHouseLevel() + 1;
        Project project = HOUSES.get(next);
        require(project != null, "小屋已升到最高等级");

        pay(island, project, now);
        life.setHouseLevel(next);
        life.setHouse(next);
        island.getFarm().unlock(life);
    }

    public static void build(IslandEntity island, String id, long now) {
        require(AREAS.containsKey(id), "请选择可扩建区域");
        require(!island.getLife().getAreas().contains(id), "这里已经建好了");

        pay(island, AREAS.get(id), now);
        island.getLife().getAreas().add(id);
        island.getFarm().unlock(island.getLife());
    }

    private static void pay(IslandEntity island, Project project, long now) {
        //1、用服务端工程目录统一核对等级和各项花费
        LifeState life = island.getLife();
        int diamonds = island.getCollection().getOrDefault("diamond", 0);
        require(island.level() >= project.level(), "升到 " + project.level() + " 级后再来建设吧");
        require(island.getCoins() >= project.coins(), "金币还不够");
        require(life.getWood() >= project.wood(), "木材不足，试试去沙滩捡漂流木或出海探险");
        require(diamonds >= project.diamonds(), "钻石还不够，试试拾取海鸥的礼物或探索新海域");

        //2、扣减材料并保存建设回忆
        island.setCoins(island.getCoins() - project.coins());
        island.getCollection().put("diamond", diamonds - project.diamonds());
        life.setWood(life.getWood() - project.wood());
        life.addMemory(now, "岛上建好了「" + project.name() + "」。");
    }
}
