package com.nippy.island.home.model;

import com.fasterxml.jackson.annotation.JsonInclude;

public record Plot(
        // 种子编号
        String kind,
        // 成熟时间，Unix 毫秒时间戳
        long readyAt,
        // 首次速熟时覆盖展示周期。其余地块沿用种子目录，原花圃和旧照片的 JSON 保持不变。
        @JsonInclude(JsonInclude.Include.NON_NULL) Integer starterSeconds
) {
}
