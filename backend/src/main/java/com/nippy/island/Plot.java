package com.nippy.island;

public record Plot(
        // 种子编号
        String kind,
        // 成熟时间，Unix 毫秒时间戳
        long readyAt
) {
}
