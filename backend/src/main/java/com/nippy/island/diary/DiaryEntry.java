package com.nippy.island.diary;

public record DiaryEntry(
        // 发生时刻，毫秒
        long at,
        // 用户可见内容
        String text,
        // 分类
        Kind kind
) {
    public enum Kind {
        // 重要回忆
        MEMORY,
        // 好友到访和互动
        SOCIAL,
        // 日常变化
        DAILY
    }
}
