package com.nippy.island.farming;

import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.Plot;
import com.nippy.island.nature.SeaWeather;

import java.time.ZonedDateTime;
import java.util.Map;
import java.util.regex.Pattern;

import static com.nippy.island.common.Rules.require;

// 播种、收获与独立果实的成熟规则，生长只按服务端时间结算。
public final class FarmingService {

    // 采摘一颗苹果的经验奖励
    private static final int APPLE_XP = 1;

    // 摘取一颗成熟苹果的金币奖励
    private static final int APPLE_COINS = 2;

    // 每颗苹果独立生长 10 分钟
    private static final long APPLE_GROWTH_MILLIS = 10 * 60_000L;

    // 两棵苹果树在场景中的果实下标为 0 到 11
    private static final Pattern APPLE_INDEX = Pattern.compile("[0-9]|1[01]");

    private record Flower(
            // 成熟所需毫秒数
            long durationMillis,
            // 每次收获的金币数
            int reward,
            // 每次收获的经验值
            int xp
    ) {
    }

    private static final Map<String, Flower> FLOWERS = Map.of(
            // 雏菊
            "daisy", new Flower(180_000L, 5, 1),
            // 郁金香
            "tulip", new Flower(600_000L, 10, 2),
            // 向日葵
            "sunflower", new Flower(1_800_000L, 18, 4)
    );

    private FarmingService() {
    }

    public static void plant(IslandEntity island, String kind, ZonedDateTime now) {
        //1、检查种子和花圃空位
        Flower flower = FLOWERS.get(kind);
        require(flower != null, "请选择一种花");

        int index = island.getPlots().indexOf(null);
        require(index >= 0, "花圃已满，收获后再来种吧");

        //2、使用服务端时间记录开花时刻
        long readyAt = SeaWeather.readyAt(now.toInstant().toEpochMilli(), flower.durationMillis());
        island.getPlots().set(index, new Plot(kind, readyAt));
    }

    public static void harvest(IslandEntity island, String value, ZonedDateTime now) {
        //1、确认花圃位置与开花时间
        require(value.length() == 1 && value.charAt(0) >= '0' && value.charAt(0) <= '2', "请选择有效的花圃");

        int index = Integer.parseInt(value);
        Plot plot = island.getPlots().get(index);
        require(plot != null, "这里还没有种花");
        require(now.toInstant().toEpochMilli() >= plot.readyAt(), "花还没开，再等一会儿吧");

        //2、发放收益并腾出花圃
        Flower flower = FLOWERS.get(plot.kind());
        island.setCoins(island.getCoins() + flower.reward());
        island.setXp(island.getXp() + flower.xp());
        island.setHarvests(island.getHarvests() + 1);
        island.getLife().setFlowers(island.getLife().getFlowers() + 1);
        island.getPlots().set(index, null);
    }

    public static void pickApple(IslandEntity island, String value, ZonedDateTime now) {
        //1、按果实下标检查独立的成熟时间
        require(APPLE_INDEX.matcher(value).matches(), "请选择一颗苹果");

        int index = Integer.parseInt(value);
        long timestamp = now.toInstant().toEpochMilli();
        require(island.getAppleReadyAt().get(index) <= timestamp, "这颗苹果还在长大，等它变红再摘吧");

        //2、在同一次存档中发放金币并记录下次成熟时间
        island.setCoins(island.getCoins() + APPLE_COINS);
        island.setXp(island.getXp() + APPLE_XP);
        island.getAppleReadyAt().set(index, timestamp + APPLE_GROWTH_MILLIS);
    }
}
