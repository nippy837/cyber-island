package com.nippy.island.home;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import com.nippy.island.exploration.ExplorationService;
import com.nippy.island.farming.FarmingService;
import com.nippy.island.home.model.CatLook;
import com.nippy.island.home.model.CatStyles;
import com.nippy.island.home.model.FarmState;
import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.LifeState;
import com.nippy.island.home.model.Plot;
import com.nippy.island.home.model.VoyageState;
import com.nippy.island.social.VisitTrace;

import java.util.List;
import java.util.Map;

public record IslandVO(
        // 岛名
        String name,
        // 金币余额
        int coins,
        // 累计经验值
        int xp,
        // 小岛当前等级
        int level,
        // 海鸥携带的物品编号
        String gullItem,
        // 海鸥下次可领取的毫秒时间戳
        long gullReadyAt,
        // 海鸥收藏物品数量
        Map<String, Integer> collection,
        // 伙伴、探索进度和当前可见的布置
        Life life,
        // 登岛第几天
        long day,
        // 保存成功后的版本
        long revision,
        // 今日是否已领取奖励
        boolean claimed,
        // 累计收获次数
        int harvests,
        // 三个花圃，未播种的位置为 null
        List<Plot> plots,
        FarmState farm,
        // 每块地本茬已被领取的金币
        Map<Integer, Integer> stolen,
        // 已购买的装饰编号
        List<String> owned,
        // 已摆放的装饰编号
        List<String> placed,
        // 每颗苹果的成熟时间，Unix 毫秒时间戳
        List<Long> appleReadyAt,
        // 北京时间今天的日期
        String today,
        // 播种和收获共用的生长期与奖励，按种子编号索引
        Map<String, FarmingService.Seed> seeds,
        // 出航条件和奖励，按海域编号索引
        Map<String, ExplorationService.Route> routes,
        // 展示和结算共用的物价、奖励和解锁条件
        IslandRules rules,
        // 今日或昨日到访者留在本人岛上的痕迹
        List<VisitTrace> traces,
        // 已开始的游客试玩，可随注册一起保存
        boolean trial,
        String feedback,
        // 服务端当前时间，Unix 毫秒时间戳
        long serverTime
) {

    public record Life(
            // 当前生活进度，排除历史、撤销快照和本次待写事件
            @JsonUnwrapped LifeState progress,
            // 当前布置
            Map<String, String> layout,
            // 当前收起的物品
            List<String> hidden,
            // 是否可撤销
            boolean canUndo,
            CatLook catLook,
            List<CatStyles.Style> catStyles,
            VoyageState voyage
    ) {
        public static Life of(IslandEntity island) {
            LifeState state = island.getLife();
            return new Life(state, state.getLayout(), state.getHidden(), state.getPreviousLayout() != null,
                    island.getCatLook(), island.getCatStyles().getFavorites(), island.getVoyage());
        }
    }
}
