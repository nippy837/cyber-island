package com.nippy.island.home;

import com.nippy.island.construction.ConstructionService;
import com.nippy.island.decoration.ShopService;
import com.nippy.island.farming.FarmingService;
import com.nippy.island.fishing.FishingService;
import com.nippy.island.goal.GoalService;
import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.TravelAvatar;
import com.nippy.island.nature.GullService;
import com.nippy.island.social.HarborService;
import com.nippy.island.todo.TodoService;

import java.util.List;
import java.util.Map;

// 仅随全量岛屿响应下发，复用各领域的结算规则，不写入个人存档。
public record IslandRules(
        // 商品编号到售价
        Map<String, Integer> prices,
        // 鱼种编号到名称与售价
        Map<String, FishingService.Species> fish,
        // 房屋阶段到建造要求
        Map<Integer, ConstructionService.Project> houses,
        // 区域编号到扩建要求
        Map<String, ConstructionService.Project> areas,
        // 待办打卡奖励
        Todo todo,
        // 目标树基础奖励和周期
        GoalService.Rewards goal,
        // 每日签到奖励
        Reward daily,
        // 单颗苹果奖励
        Reward apple,
        // 苹果再次成熟所需秒数
        int appleSeconds,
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
        // 水下世界鱼缸容量
        int aquariumCapacity
) {
    static final IslandRules CURRENT = new IslandRules(
            ShopService.PRICES, FishingService.FISH, ConstructionService.HOUSES, ConstructionService.AREAS,
            new Todo(TodoService.REWARDS, TodoService.TODO_BONUS, TodoService.STREAK_BONUS, TodoService.TODO_XP),
            GoalService.REWARDS,
            new Reward(IslandService.DAILY_COINS, IslandService.DAILY_XP),
            new Reward(FarmingService.APPLE_COINS, FarmingService.APPLE_XP),
            FarmingService.APPLE_SECONDS, GullService.GULL_XP, FishingService.CATCH_XP, IslandEntity.XP_PER_LEVEL,
            FishingService.FISHING_LEVEL, HarborService.SAILING_LEVEL, TravelAvatar.HUMAN_LEVEL,
            FishingService.TANK_CAPACITY, FishingService.AQUARIUM_CAPACITY
    );

    public record Reward(
            // 到账金币
            int coins,
            // 到账经验
            int xp
    ) {
    }

    public record Todo(
            // 可选基础金币，首项为默认值
            List<Integer> choices,
            // 每项完成时增加的金币
            int bonus,
            // 连续打卡时每日首项增加的金币
            int streak,
            // 每项完成时的基础经验
            int xp
    ) {
    }
}
