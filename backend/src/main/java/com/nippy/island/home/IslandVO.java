package com.nippy.island.home;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import com.nippy.island.exploration.ExplorationService;
import com.nippy.island.farming.FarmingService;
import com.nippy.island.home.model.LifeState;
import com.nippy.island.home.model.Plot;
import com.nippy.island.social.VisitTrace;
import com.nippy.island.todo.TodoVO;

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
        // 已购买的装饰编号
        List<String> owned,
        // 已摆放的装饰编号
        List<String> placed,
        // 每颗苹果的成熟时间，Unix 毫秒时间戳
        List<Long> appleReadyAt,
        // 包含当前完成状态的待办
        List<TodoVO> todos,
        // 当天是否已经打卡
        boolean completedToday,
        // 北京时间今天的日期
        String today,
        // 今天已打卡时截至今天，否则截至昨天
        int streak,
        // 播种和收获共用的花期与奖励，按种子编号索引
        Map<String, FarmingService.Flower> seeds,
        // 出航条件和奖励，按海域编号索引
        Map<String, ExplorationService.Route> routes,
        // 展示和结算共用的物价、奖励和解锁条件
        IslandRules rules,
        // 今日或昨日到访者留在本人岛上的痕迹
        List<VisitTrace> traces,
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
            boolean canUndo
    ) {
        public static Life of(LifeState state) {
            return new Life(state, state.getLayout(), state.getHidden(), state.getPreviousLayout() != null);
        }
    }
}
