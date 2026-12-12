package com.nippy.island;

import java.util.List;

public record IslandVO(
        // 岛名
        String name,
        // 金币余额
        int coins,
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
        // 服务端当前时间，Unix 毫秒时间戳
        long serverTime
) {
}
