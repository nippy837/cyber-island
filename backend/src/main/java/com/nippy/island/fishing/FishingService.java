package com.nippy.island.fishing;

import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.LifeState;
import com.nippy.island.nature.SeaWeather;

import java.security.SecureRandom;
import java.util.Map;

import static com.nippy.island.common.Rules.require;

// 钓鱼、鱼种图鉴、鱼篓与鱼缸间的转移规则。
public final class FishingService {

    private static final SecureRandom RANDOM = new SecureRandom();

    // 首次亲手钓到该鱼种的经验，收礼只点亮图鉴
    public static final int CATCH_XP = 5;

    // 码头开放等级
    public static final int FISHING_LEVEL = 2;

    // 扩建水下世界前后的展示容量
    public static final int TANK_CAPACITY = 3;
    public static final int AQUARIUM_CAPACITY = 10;

    public static final Map<String, Species> FISH = Map.of(
            // 晴朗白天
            "clown", new Species("小丑鱼", 10),
            // 全时段常见
            "puffer", new Species("河豚", 6),
            // 夜间
            "lantern", new Species("灯笼鱼", 10),
            // 雪天
            "snowfish", new Species("雪花鱼", 20),
            // 雨后
            "rainfish", new Species("彩虹鱼", 25),
            // 流星雨
            "jelly", new Species("星光水母", 30),
            // 全时段稀有
            "koi", new Species("黄金锦鲤", 50),
            // 全时段常见
            "bluefish", new Species("蓝鳍鱼", 8)
    );

    public record Species(
            // 鱼种名称
            String name,
            // 每条的出售价格
            int price
    ) {
    }

    private FishingService() {
    }

    public static String fishName(String id) {
        require(id != null && FISH.containsKey(id), "请选一种鱼");
        return FISH.get(id).name();
    }

    public static void cast(IslandEntity island, long now) {
        LifeState life = island.getLife();
        require(island.level() >= FISHING_LEVEL, "升到 " + FISHING_LEVEL + " 级就能在码头借鱼竿");
        require(life.getBiteAt() == 0, "鱼竿还在海里，请先收竿");

        // 借竿等待 4 至 8 秒，海鸥带来的专属鱼竿只需 2 至 4 秒
        boolean rod = island.getCollection().getOrDefault("rod", 0) > 0;
        life.setBiteAt(now + (rod ? RANDOM.nextInt(2_000, 4_001) : RANDOM.nextInt(4_000, 8_001)));
    }

    public static void reel(IslandEntity island, long now) {
        //1、以咬钩时的真实天气判断鱼种，离线或错过时段不会丢鱼
        LifeState life = island.getLife();
        long biteAt = life.getBiteAt();
        require(biteAt > 0, "先在码头抛竿吧");
        require(biteAt <= now, "浮漂还没动，再等一下");

        String id = catchFish(biteAt);
        life.getFish().merge(id, 1, Integer::sum);
        life.setBiteAt(0);
        life.setLastFish(id);

        //2、图鉴可以由好友点亮，亲钓记录独立保存，不受卖出、赠送或放生影响
        life.discover(id);
        if (!life.getCaughtFish().contains(id)) {
            life.getCaughtFish().add(id);
            life.addMemory(now, "第一次亲手钓到了" + fishName(id) + "。");
            island.setXp(island.getXp() + CATCH_XP);
        }
    }

    private static String catchFish(long biteAt) {
        SeaWeather.Period period = SeaWeather.at(biteAt);
        int chance = RANDOM.nextInt(100);

        if (chance == 0) {
            return "koi";
        }

        if (chance <= 35) {
            if ("meteor".equals(period.wonder(biteAt))) {
                return "jelly";
            }
            if ("snow".equals(period.sky())) {
                return "snowfish";
            }
            if (period.afterRain()) {
                return "rainfish";
            }
            if (SeaWeather.night(biteAt)) {
                return "lantern";
            }
            if ("clear".equals(period.sky())) {
                return "clown";
            }
        }

        return RANDOM.nextBoolean() ? "puffer" : "bluefish";
    }

    public static void sell(IslandEntity island, String id) {
        Species species = take(island.getLife(), id);
        island.setCoins(island.getCoins() + species.price());
    }

    public static void release(LifeState life, String id, long now) {
        Species species = take(life, id);
        life.addEntry(now, "你把一条" + species.name() + "放回了大海。");
    }

    public static int capacity(LifeState life) {
        return life.getAreas().contains("aquarium") ? AQUARIUM_CAPACITY : TANK_CAPACITY;
    }

    public static void display(LifeState life, String id) {
        require(life.getTank().size() < capacity(life), "鱼缸满了，先取回一条吧");

        take(life, id);
        life.getTank().add(id);
    }

    public static void withdraw(LifeState life, String id) {
        require(FISH.containsKey(id), "请选一种鱼");
        require(life.getTank().remove(id), "鱼缸里没有这条鱼");
        life.getFish().merge(id, 1, Integer::sum);
    }

    // 卖出、放生、入缸时共用库存扣减，送鱼时由好友互动事务负责双方存档
    private static Species take(LifeState life, String id) {
        //1、校验鱼种和当前鱼篓库存
        Species species = FISH.get(id);
        require(species != null, "请选一种鱼");

        Map<String, Integer> fish = life.getFish();
        int count = fish.getOrDefault(id, 0);
        require(count > 0, "鱼篓里没有这条鱼了");

        //2、数量归零后从鱼篓移除，保留图鉴记录
        if (count == 1) {
            fish.remove(id);
        } else {
            fish.put(id, count - 1);
        }

        return species;
    }
}
