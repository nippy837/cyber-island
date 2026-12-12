package com.nippy.island.todo;

public record TodoVO(
        // 待办编号
        String id,
        // 待办标题
        String title,
        // 基础奖励金币数
        int reward,
        // 是否每日重复
        boolean daily,
        // 当前是否已完成
        boolean done,
        // 待办所属的生活分类
        String category
) {
}
