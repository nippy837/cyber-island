package com.nippy.island.nature;

import com.nippy.island.home.model.IslandEntity;

import java.security.SecureRandom;
import java.time.ZonedDateTime;

import static com.nippy.island.common.Rules.require;

// 首轮与后续礼物共用概率。领取后生成新一轮礼物和到访时间。
public final class GullService {

    // 每次领取的经验奖励
    private static final int GULL_XP = 3;

    // 拾取后至少 2 分钟再来，最长 59 分钟，给接近沙滩和落地留出时间
    private static final long MIN_GULL_DELAY_MILLIS = 2 * 60_000L;
    private static final long MAX_GULL_DELAY_MILLIS = 59 * 60_000L;

    private static final SecureRandom RANDOM = new SecureRandom();

    private GullService() {
    }

    public static String nextGullItem() {
        int roll = RANDOM.nextInt(100);

        // 薯条 40%，面包屑 40%，鱼竿 15%，钻石 5%
        if (roll < 40) {
            return "fries";
        }

        if (roll < 80) {
            return "crumbs";
        }

        return roll < 95 ? "rod" : "diamond";
    }

    public static void pickGull(IslandEntity island, ZonedDateTime now) {
        //1、按服务端时间检查本轮物品是否可以领取
        long timestamp = now.toInstant().toEpochMilli();
        require(timestamp >= island.getGullReadyAt(), "海鸥还在路上，请稍等");

        //2、只发放存档中的物品和经验，独立抽取下次物品
        island.getLife().discover("gull");
        island.getLife().addEntry(timestamp, "海鸥从远处捎来一份小礼物。");
        island.getCollection().merge(island.getGullItem(), 1, Integer::sum);
        island.setXp(island.getXp() + GULL_XP);
        island.setGullItem(nextGullItem());

        //3、只在领取成功时抽取下次到访时间，刷新和离线不会重新计时
        long delay = RANDOM.nextLong(MIN_GULL_DELAY_MILLIS, MAX_GULL_DELAY_MILLIS + 1);
        island.setGullReadyAt(timestamp + delay);
    }
}
