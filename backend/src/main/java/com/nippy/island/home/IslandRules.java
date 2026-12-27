package com.nippy.island.home;

import com.nippy.island.construction.ConstructionService;
import com.nippy.island.decoration.ShopService;
import com.nippy.island.exploration.VoyageService;
import com.nippy.island.farming.FarmingService;
import com.nippy.island.fishing.FishingService;
import com.nippy.island.home.model.CatStyles;
import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.TravelAvatar;
import com.nippy.island.kitchen.KitchenService;
import com.nippy.island.nature.GullService;
import com.nippy.island.social.HarborService;

import java.util.Map;

// 仅随全量岛屿响应下发，复用各领域的结算规则，不写入个人存档。
public record IslandRules(
        // 商品编号到售价
        Map<String, Integer> prices,
        // 鱼种编号到名称与售价
        Map<String, FishingService.Species> fish,
        // 房屋阶段到建造要求
        Map<Integer, ConstructionService.Project> houses,
        // 永久升级项目与解锁要求
        Map<String, ConstructionService.Project> areas,
        // 每日签到奖励
        Reward daily,
        // 单颗苹果奖励
        Reward apple,
        // 苹果再次成熟所需秒数
        int appleSeconds,
        // 首次种菜到成熟的秒数
        int starterSeconds,
        // 海鸥礼物经验
        int gullXp,
        // 首次亲钓经验
        int catchXp,
        // 每级所需经验
        int xpPerLevel,
        // 钓鱼最低等级
        int fishingLevel,
        // 拜访好友最低等级
        int sailingLevel,
        // 小人形象解锁等级
        int humanLevel,
        // 初始鱼缸容量
        int tankCapacity,
        // 鱼缸扩容后的容量
        int aquariumCapacity,
        int voyageStops,
        int bayTrips,
        int styleLimit,
        Map<String, KitchenService.Recipe> recipes
) {
    static final IslandRules CURRENT = new IslandRules(
            ShopService.PRICES, FishingService.FISH, ConstructionService.HOUSES, ConstructionService.AREAS,
            new Reward(IslandService.DAILY_COINS, IslandService.DAILY_XP),
            new Reward(FarmingService.APPLE_COINS, FarmingService.APPLE_XP),
            FarmingService.APPLE_SECONDS, FarmingService.STARTER_SECONDS, GullService.GULL_XP, FishingService.CATCH_XP, IslandEntity.XP_PER_LEVEL,
            FishingService.FISHING_LEVEL, HarborService.SAILING_LEVEL, TravelAvatar.HUMAN_LEVEL,
            FishingService.TANK_CAPACITY, FishingService.AQUARIUM_CAPACITY,
            VoyageService.STOPS, VoyageService.BAY_TRIPS, CatStyles.LIMIT, KitchenService.RECIPES
    );

    public record Reward(
            // 到账金币
            int coins,
            // 到账经验
            int xp
    ) {
    }
}
