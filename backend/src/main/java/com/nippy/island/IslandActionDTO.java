package com.nippy.island;

public record IslandActionDTO(
        // 操作类型
        Type type,
        // 岛名、种子编号、花圃下标、装饰编号、苹果下标、待办标题、待办编号或好友登岛码
        String value,
        // 操作前看到的存档版本
        Long revision,
        // 新增待办时是否每日重复，默认仅一次
        Boolean daily,
        // 新增待办时的金币奖励，默认 10 枚
        Integer reward
) {

    public enum Type {
        // 修改岛名
        RENAME,
        // 领取当日奖励
        CHECK_IN,
        // 在首个空位播种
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
        // 完成待办并领取金币
        COMPLETE_TODO,
        // 移除待办，保留已完成的记录
        DELETE_TODO,
        // 领取海鸥带来的物品
        PICK_GULL,
        // 重置自己的登岛码，旧码立即失效
        RESET_INVITE,
        // 从最近访问列表移除一座岛
        REMOVE_FRIEND
    }
}
