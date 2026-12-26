package com.nippy.island.exploration;

import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.LifeState;

import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;

import static com.nippy.island.common.Rules.require;

// 航线资格、每日探索奖励和一次性纪念品。
public final class ExplorationService {

    public record Route(
            // 海域名称
            String name,
            // 最低等级
            int level,
            // 唯一纪念物
            String souvenir,
            // 每日首次探索的经验
            int xp,
            // 首次收藏纪念物的金币
            int souvenirCoins,
            // 木材和贝壳各自的最低数量
            int minMaterials,
            // 木材数量上限
            int maxWood,
            // 贝壳数量上限
            int maxShells
    ) {
    }

    // 高等级航线提高每日收益和首次收藏奖励，首次抵达仍只赠一颗钻石
    public static final Map<String, Route> ROUTES = Map.of(
            "wild", new Route("无人岛", 10, "旧航海图", 10, 15, 1, 3, 5),
            "reef", new Route("珊瑚礁", 12, "月光珍珠", 15, 25, 2, 4, 6),
            "archipelago", new Route("私人群岛", 30, "海风徽章", 25, 50, 3, 5, 7)
    );

    private ExplorationService() {
    }

    public static Route checkAccess(IslandEntity island, String id) {
        //1、按目的地核验船、等级和区域建设
        Route route = ROUTES.get(id);
        require(route != null, "这条航线暂未开放");
        require(island.level() >= route.level(), "等级还不够，先继续经营小岛吧");
        require(island.getOwned().contains("boat") && island.getPlaced().contains("boat"), "出发前请先买好并摆放帆船");

        LifeState life = island.getLife();
        require(!"archipelago".equals(id) || life.getAreas().contains(id), "请先建设自己的私人群岛");
        return route;
    }

    public static void explore(IslandEntity island, String id, String today, long now) {
        Route route = checkAccess(island, id);
        LifeState life = island.getLife();
        require(!today.equals(life.getExploredOn().get(id)), "今天已去过这里，明天再启航吧");

        //2、首次探索奖励钻石，每次到访都会找到不同物资
        boolean first = !life.getExpeditions().contains(id);
        if (first) {
            life.getExpeditions().add(id);
            island.getCollection().merge("diamond", 1, Integer::sum);
        }

        life.getExploredOn().put(id, today);
        ThreadLocalRandom random = ThreadLocalRandom.current();
        int wood = random.nextInt(route.minMaterials(), route.maxWood() + 1);
        int shells = random.nextInt(route.minMaterials(), route.maxShells() + 1);
        life.setWood(life.getWood() + wood);
        life.setShells(life.getShells() + shells);
        island.setXp(island.getXp() + route.xp());

        String message = "从" + route.name() + "带回 " + wood + " 木材、" + shells + " 贝壳";
        if (first) {
            life.addMemory(now, message + "和 1 颗钻石。");
        } else {
            life.addEntry(now, message + "。");
        }
    }

    public static void souvenir(IslandEntity island, String id, String today, long now) {
        // 未结束的航程可以跨日续玩，纪念物仍然只能收藏一次。
        LifeState life = island.getLife();
        Route route = ROUTES.get(id);
        var trip = island.getVoyage().getRun();
        boolean aboard = trip != null && id.equals(trip.getRoute());
        require(route != null && (aboard || today.equals(life.getExploredOn().get(id))), "请先乘船抵达这片海域");
        require(island.getPlaced().contains("boat"), "请先把帆船停在码头");
        require(!life.getSouvenirs().contains(id), "这件纪念物已经收藏过啦");

        //2、仅首次找到时奖励金币，不能通过反复上岸领取
        life.getSouvenirs().add(id);
        island.setCoins(island.getCoins() + route.souvenirCoins());
        life.addMemory(now, "远航找到「" + route.souvenir() + "」，获得 " + route.souvenirCoins() + " 枚金币。");
    }
}
