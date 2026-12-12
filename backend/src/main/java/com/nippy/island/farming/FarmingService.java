package com.nippy.island.farming;

import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.Plot;
import com.nippy.island.nature.SeaWeather;

import java.time.ZonedDateTime;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

import static com.nippy.island.common.Rules.require;

// 播种、收获与独立果实的成熟规则，生长只按服务端时间结算。
public final class FarmingService {

    // 采摘一颗苹果的经验奖励
    public static final int APPLE_XP = 1;

    // 摘取一颗成熟苹果的金币奖励
    public static final int APPLE_COINS = 2;

    // 每颗苹果独立生长 10 分钟
    public static final int APPLE_SECONDS = 10 * 60;

    // 两棵苹果树在场景中的果实下标为 0 到 11
    private static final Pattern APPLE_INDEX = Pattern.compile("[0-9]|1[01]");

    public record Flower(
            // 花名
            String name,
            // 无雨时的基础生长秒数
            int seconds,
            // 每次收获的金币数
            int reward,
            // 每次收获的经验值
            int xp
    ) {
    }

    // 同一花圃按基础时长连续种植 30 分钟，金币和经验随花期逐档提高
    public static final Map<String, Flower> SEEDS = Map.of(
            "daisy", new Flower("小雏菊", 180, 5, 1),
            "tulip", new Flower("郁金香", 600, 20, 4),
            "sunflower", new Flower("向日葵", 1800, 70, 14)
    );

    private FarmingService() {
    }

    public static void plant(IslandEntity island, String kind, Integer plot, ZonedDateTime now) {
        //1、检查种子和花圃空位
        Flower flower = SEEDS.get(kind);
        require(flower != null, "请选择一种花");

        int index = plot == null ? island.getPlots().indexOf(null) : plot;
        require(index >= 0 && index < island.getPlots().size(),
                plot == null ? "花圃已满，收获后再来种吧" : "请选择有效的花圃");
        require(island.getPlots().get(index) == null, "这里已经种了花，请另选空位");

        //2、使用服务端时间记录开花时刻
        long readyAt = SeaWeather.readyAt(now.toInstant().toEpochMilli(), TimeUnit.SECONDS.toMillis(flower.seconds()));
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
        Flower flower = SEEDS.get(plot.kind());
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
        island.getAppleReadyAt().set(index, timestamp + TimeUnit.SECONDS.toMillis(APPLE_SECONDS));
    }
}
