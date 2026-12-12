package com.nippy.island;

import java.security.SecureRandom;
import java.util.Map;

import static com.nippy.island.LifeService.require;

final class FishingService {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final Map<String, Species> FISH = Map.of(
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

    private record Species(
            // 鱼种名称
            String name,
            // 每条的出售价格
            int price
    ) {
    }

    private FishingService() {
    }

    static String fishName(String id) {
        require(id != null && FISH.containsKey(id), "请选一种鱼");
        return FISH.get(id).name();
    }

    static void cast(IslandEntity island, long now) {
        LifeState life = island.getLife();
        require(island.level() >= 2, "升到 2 级就能在码头借鱼竿");
        require(life.getBiteAt() == 0, "鱼竿还在海里，请先收竿");

        // 借竿等待 4 至 8 秒，海鸥带来的专属鱼竿只需 2 至 4 秒
        boolean rod = island.getCollection().getOrDefault("rod", 0) > 0;
        life.setBiteAt(now + (rod ? RANDOM.nextInt(2_000, 4_001) : RANDOM.nextInt(4_000, 8_001)));
    }

    static void reel(IslandEntity island, long now) {
        //1、以咬钩时的真实天气判断鱼种，离线或错过时段不会丢鱼
        LifeState life = island.getLife();
        long biteAt = life.getBiteAt();
        require(biteAt > 0, "先在码头抛竿吧");
        require(biteAt <= now, "浮漂还没动，再等一下");

        String id = catchFish(biteAt);
        life.getFish().merge(id, 1, Integer::sum);
        life.setBiteAt(0);
        life.setLastFish(id);

        //2、图鉴记录独立于鱼篓，卖掉、送人或放生都保留
        if (life.discover(id)) {
            life.addEntry(now, "第一次钓到了" + fishName(id) + "，图鉴多了一页。");
            island.setXp(island.getXp() + 5);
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

    static void handleFish(IslandEntity island, LifeDTO.Type type, String id, long now) {
        //1、从鱼缸取回时，在同一版本内移除鱼缸的一条并补回鱼篓
        LifeState life = island.getLife();
        String name = fishName(id);
        Map<String, Integer> fish = life.getFish();

        if (type == LifeDTO.Type.UNTANK) {
            require(life.getTank().remove(id), "鱼缸里没有这条鱼");
            fish.merge(id, 1, Integer::sum);
            return;
        }

        //2、先核对鱼篓库存及展示容量，成功后才扣减一条
        int count = fish.getOrDefault(id, 0);
        require(count > 0, "鱼篓里没有这条鱼了");

        switch (type) {
            case TANK -> {
                int capacity = life.getAreas().contains("aquarium") ? 10 : 3;
                require(life.getTank().size() < capacity, "鱼缸满了，先取回一条吧");
                life.getTank().add(id);
            }
            case SELL -> island.setCoins(island.getCoins() + FISH.get(id).price());
            case RELEASE -> life.addEntry(now, "你把一条" + name + "放回了大海。");
            default -> throw LifeService.invalid("请选择鱼篓操作");
        }

        if (count == 1) {
            fish.remove(id);
        } else {
            fish.put(id, count - 1);
        }
    }
}
