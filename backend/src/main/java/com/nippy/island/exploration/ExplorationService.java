package com.nippy.island.exploration;

import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.LifeState;

import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;

import static com.nippy.island.common.Rules.require;

// 航线资格、每日探索奖励和一次性纪念品。
public final class ExplorationService {

    // 每日首次探索的经验奖励，首次收藏每条航线的纪念物另给金币
    private static final int EXPLORATION_XP = 10;
    private static final int SOUVENIR_COINS = 15;

    private record Route(
            // 海域名称
            String name,
            // 最低等级
            int level,
            // 唯一纪念物
            String souvenir
    ) {
    }

    private static final Map<String, Route> ROUTES = Map.of(
            "wild", new Route("无人岛", 10, "旧航海图"),
            "reef", new Route("珊瑚礁", 12, "月光珍珠"),
            "archipelago", new Route("私人群岛", 30, "海风徽章")
    );

    private ExplorationService() {
    }

    public static void explore(IslandEntity island, String id, String today, long now) {
        //1、按目的地核验船、等级和区域建设
        Route route = ROUTES.get(id);
        require(route != null, "这条航线暂未开放");
        require(island.level() >= route.level(), "等级还不够，先继续经营小岛吧");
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
        island.setXp(island.getXp() + EXPLORATION_XP);

        String message = "从" + route.name() + "带回 " + wood + " 木材、" + shells + " 贝壳";
        if (first) {
            life.addMemory(now, message + "和 1 颗钻石。");
        } else {
            life.addEntry(now, message + "。");
        }
    }

    public static void souvenir(IslandEntity island, String id, String today, long now) {
        //1、仅接受当天已出航的海域，未找到时可再次登岛
        LifeState life = island.getLife();
        Route route = ROUTES.get(id);
        require(route != null && today.equals(life.getExploredOn().get(id)), "请先乘船抵达这片海域");
        require(island.getPlaced().contains("boat"), "请先把帆船停在码头");
        require(!life.getSouvenirs().contains(id), "这件纪念物已经收藏过啦");

        //2、仅首次找到时奖励金币，不能通过反复上岸领取
        life.getSouvenirs().add(id);
        island.setCoins(island.getCoins() + SOUVENIR_COINS);
        life.addMemory(now, "远航找到「" + route.souvenir() + "」，获得 " + SOUVENIR_COINS + " 枚金币。");
    }
}
