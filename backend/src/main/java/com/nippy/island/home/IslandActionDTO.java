package com.nippy.island.home;

public record IslandActionDTO(
        // 操作类型
        Type type,
        // 岛名、种子编号、花圃下标、装饰编号、苹果下标、待办标题、待办编号
        String value,
        // 指定播种的花圃下标，不指定时使用第一个空位
        Integer plot,
        // 操作前看到的存档版本
        Long revision,
        // 新增待办时是否每日重复，默认仅一次
        Boolean daily,
        // 新增待办时的基础奖励，默认 10 枚，完成时另加 5 枚
        Integer reward,
        // 新增待办所属的生活分类
        String category,
        // 每日待办可选同步种树，计划坚持天数
        Integer goalDays
) {

    public enum Type {
        // 修改岛名
        RENAME,
        // 领取当日奖励
        CHECK_IN,
        // 在指定空位或首个空位播种
        PLANT,
        // 收获指定花圃
        HARVEST,
        // 购买并摆放装饰
        BUY,
        // 切换装饰的摆放状态
        TOGGLE,
        // 收获指定位置的成熟苹果
        PICK_APPLE,
        // 新增待办
        ADD_TODO,
        // 把已有每日待办种成目标树
        LINK_GOAL,
        // 完成待办并领取金币
        COMPLETE_TODO,
        // 移除待办，保留已完成的记录
        DELETE_TODO,
        // 领取海鸥带来的物品
        PICK_GULL
    }
}
