package com.nippy.island.farming;

import com.nippy.island.home.model.CropShare;
import com.nippy.island.home.model.FarmState;
import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.Plot;
import com.nippy.island.nature.SeaWeather;

import java.time.ZonedDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

import static com.nippy.island.common.Rules.require;

// 花圃与菜地复用播种、成熟、收获和浇水规则。结算只信任服务端的地块、时间和种子目录。
public final class FarmingService {
    public static final int APPLE_XP = 1;
    public static final int APPLE_COINS = 2;
    public static final int APPLE_SECONDS = 10 * 60;
    public static final int STARTER_SECONDS = 8;
    public static final int FLOWER_BEDS = 3;
    private static final Pattern APPLE_INDEX = Pattern.compile("[0-9]|1[0-7]");

    public record Seed(String name, int seconds, int reward, int xp, boolean vegetable) {
        Seed asVegetable(String label) {
            return new Seed(label, seconds, reward, xp, true);
        }
    }

    private static final Seed DAISY = new Seed("小雏菊", 180, 5, 1, false);
    private static final Seed TULIP = new Seed("郁金香", 600, 20, 4, false);
    private static final Seed SUNFLOWER = new Seed("向日葵", 1800, 70, 14, false);
    public static final Map<String, Seed> SEEDS = Map.of(
            "daisy", DAISY, "tulip", TULIP, "sunflower", SUNFLOWER,
            "carrot", DAISY.asVegetable("胡萝卜"),
            "tomato", TULIP.asVegetable("小番茄"),
            "pumpkin", SUNFLOWER.asVegetable("南瓜")
    );

    private FarmingService() {
    }

    // 外部编号 0..2 永远对应原花圃，3 起为已解锁菜地。越界时绝不改种到别处。
    public static void plant(IslandEntity island, String kind, Integer plot, ZonedDateTime now) {
        Seed seed = SEEDS.get(kind);
        require(seed != null, "请选择种子");
        FarmState farm = island.getFarm();
        List<Plot> beds = seed.vegetable() ? farm.getBeds() : island.getPlots();
        int offset = seed.vegetable() ? FLOWER_BEDS : 0;
        int index = plot == null ? beds.indexOf(null) : plot - offset;
        require(index >= 0 && index < beds.size(), plot == null ? "收获后再来种吧" : "这块地不适合这种种子");
        require(beds.get(index) == null, "这里已经种上了");

        long timestamp = now.toInstant().toEpochMilli();
        boolean starter = seed.vegetable() && farm.getHarvests() == 0 && beds.stream().allMatch(Objects::isNull);
        long readyAt = starter ? timestamp + STARTER_SECONDS * 1000L
                : SeaWeather.readyAt(timestamp, TimeUnit.SECONDS.toMillis(seed.seconds()));
        island.getCropShares().remove(index + offset);
        beds.set(index, new Plot(kind, readyAt, starter ? STARTER_SECONDS : null));
    }

    // 好友只提交所看到的那一茬，避免旧面板的点击落到刚补种的新作物上。
    public record CropClaim(Integer plot, String kind, Long readyAt) {
    }

    public record Share(String name, int coins, int remaining) {
    }

    // 对外只展示当前茬次被领取的数额。访客身份只写在双方的日记里。
    public static Map<Integer, Integer> stolen(IslandEntity island) {
        if (island.getCropShares().isEmpty()) return Map.of();
        Map<Integer, Integer> active = new HashMap<>();
        island.getCropShares().forEach((number, share) -> {
            boolean vegetable = number >= FLOWER_BEDS;
            int index = vegetable ? number - FLOWER_BEDS : number;
            List<Plot> beds = vegetable ? island.getFarm().getBeds() : island.getPlots();
            if (index >= 0 && index < beds.size() && share.matches(beds.get(index))) {
                active.put(number, share.coins());
            }
        });
        return active;
    }

    private record Ripe(List<Plot> beds, int index, Plot plot, Seed seed, int stolen) {
    }

    private static Ripe ripe(IslandEntity island, int number, long now) {
        boolean vegetable = number >= FLOWER_BEDS;
        List<Plot> beds = vegetable ? island.getFarm().getBeds() : island.getPlots();
        int index = vegetable ? number - FLOWER_BEDS : number;
        require(index >= 0 && index < beds.size(), "这块地还没开放");
        Plot plot = beds.get(index);
        require(plot != null, "这里还没有播种");
        require(now >= plot.readyAt(), "还在长大，再等一会儿吧");
        Seed seed = SEEDS.get(plot.kind());
        require(seed != null && seed.vegetable() == vegetable, "暂时无法收获这株作物");
        CropShare share = island.getCropShares().get(number);
        int stolen = share != null && share.matches(plot) ? share.coins() : 0;
        return new Ripe(beds, index, plot, seed, stolen);
    }

    // 只在这株作物上标记一次。不会扣岛主已有余额、经验、材料或收获次数。
    public static Share steal(IslandEntity island, CropClaim claim, long now) {
        require(claim != null && claim.plot() != null, "请选择一株成熟的作物");
        Ripe ripe = ripe(island, claim.plot(), now);
        Plot plot = ripe.plot();
        require(plot.kind().equals(claim.kind()) && Objects.equals(claim.readyAt(), plot.readyAt()),
                "这块地已经换了一茬，看看新作物吧");
        require(ripe.stolen() == 0, "这茬已经被偷过了，看看其他地块吧");

        Seed seed = ripe.seed();
        int coins = seed.reward() / 2;
        island.getCropShares().put(claim.plot(), new CropShare(plot.kind(), plot.readyAt(), coins));
        return new Share(seed.name(), coins, seed.reward() - coins);
    }

    public static void harvest(IslandEntity island, String value, ZonedDateTime now) {
        require(value.length() == 1 && value.charAt(0) >= '0' && value.charAt(0) <= '9', "请选择地块");
        int number = value.charAt(0) - '0';
        Ripe ripe = ripe(island, number, now.toInstant().toEpochMilli());
        Seed seed = ripe.seed();
        FarmState farm = island.getFarm();
        island.setCoins(island.getCoins() + Math.max(0, seed.reward() - ripe.stolen()));
        island.setXp(island.getXp() + seed.xp());
        if (seed.vegetable()) {
            farm.setHarvests(farm.getHarvests() + 1);
            farm.getKitchen().collect(ripe.plot().kind());
            if (farm.getHarvests() == 1) {
                island.getLife().addMemory(now.toInstant().toEpochMilli(), "菜园第一次丰收，摘下了" + seed.name() + "。");
            }
        } else {
            island.setHarvests(island.getHarvests() + 1);
            island.getLife().setFlowers(island.getLife().getFlowers() + 1);
        }
        island.getCropShares().remove(number);
        ripe.beds().set(ripe.index(), null);
    }

    public static void water(IslandEntity island, long now) {
        boolean watered = false;
        for (List<Plot> beds : List.of(island.getPlots(), island.getFarm().getBeds())) {
            for (int i = 0; i < beds.size(); i++) {
                Plot plot = beds.get(i);
                if (plot != null && plot.readyAt() > now) {
                    beds.set(i, new Plot(plot.kind(), now + (plot.readyAt() - now) * 3 / 4, plot.starterSeconds()));
                    watered = true;
                }
            }
        }
        require(watered, "现在没有需要浇水的作物");
    }

    public static void irrigate(IslandEntity island, long now, String today) {
        require(island.getLife().getHouseLevel() >= 5, "玻璃花房建成后就能浇水了");
        require(!today.equals(island.getFarm().getWateredOn()), "今天已经浇过水了");
        water(island, now);
        island.getFarm().setWateredOn(today);
    }

    public static void pickApple(IslandEntity island, String value, ZonedDateTime now) {
        require(APPLE_INDEX.matcher(value).matches(), "请选择一颗苹果");
        int index = Integer.parseInt(value);
        require(index < 12 || !island.getLife().getHidden().contains("foodTree"), "先把果树摆回小岛吧");
        long timestamp = now.toInstant().toEpochMilli();
        require(island.getAppleReadyAt().get(index) <= timestamp, "等苹果变红再摘吧");
        island.getFarm().getKitchen().collect("apple");
        island.setCoins(island.getCoins() + APPLE_COINS);
        island.setXp(island.getXp() + APPLE_XP);
        island.getAppleReadyAt().set(index, timestamp + TimeUnit.SECONDS.toMillis(APPLE_SECONDS));
    }
}
