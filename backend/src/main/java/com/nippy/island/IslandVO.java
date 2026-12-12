package com.nippy.island;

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
        // 仅在本人登录后返回的登岛码
        String inviteCode,
        // 最近访问的好友
        List<IslandFriend> friends,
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
        List<Todo> todos,
        // 最近 90 天的完成记录
        List<Completion> history,
        // 北京时间今天的日期
        String today,
        // 今天已打卡时截至今天，否则截至昨天
        int streak,
        // 服务端当前时间，Unix 毫秒时间戳
        long serverTime
) {

    public record Todo(
            // 待办编号
            String id,
            // 待办标题
            String title,
            // 基础奖励金币数
            int reward,
            // 是否每日重复
            boolean daily,
            // 当前是否已完成
            boolean done
    ) {
    }

    public record Completion(
            // 完成日期
            String date,
            // 待办标题
            String title,
            // 实发金币总数
            int reward,
            // 其中的连续奖励
            int bonus
    ) {
    }
}
