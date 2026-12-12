package com.nippy.island.home.model;

public record Plot(
        // 种子编号
        String kind,
        // 成熟时间，Unix 毫秒时间戳
        long readyAt
) {
}
