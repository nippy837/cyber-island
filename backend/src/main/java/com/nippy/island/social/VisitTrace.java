package com.nippy.island.social;

import java.time.LocalDate;

// 仅岛主可见的到访痕迹，信件正文仍只存在私人日记
public record VisitTrace(
        // 到访或互动类型
        String type,
        // 好友昵称
        String visitor,
        // 北京时间日期
        LocalDate date
) {
}
