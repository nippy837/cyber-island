package com.nippy.island.common;

import com.baomidou.mybatisplus.extension.plugins.pagination.Page;

import java.util.List;
import java.util.function.Function;

import static com.nippy.island.common.Rules.require;

// 使用发生时间与主键的复合游标，离线事件按实际发生时间展示
public record Timeline<T>(
        // 当前页的公开记录
        List<T> entries,
        // 是否可继续往前翻
        boolean hasMore
) {
    private static final int PAGE_SIZE = 20;

    public static void validate(Long beforeAt, Long beforeId) {
        require(beforeAt == null && beforeId == null
                || beforeAt != null && beforeAt >= 0 && beforeId != null && beforeId > 0, "翻页位置有误，请重新打开");
    }

    // 多读一条判断下一页，不额外执行总数统计
    public static <E> Page<E> window() {
        return new Page<>(1, PAGE_SIZE + 1, false);
    }

    public static <E, T> Timeline<T> from(List<E> rows, Function<E, T> convert) {
        return new Timeline<>(rows.stream().limit(PAGE_SIZE).map(convert).toList(), rows.size() > PAGE_SIZE);
    }
}
