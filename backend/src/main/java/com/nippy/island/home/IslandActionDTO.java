package com.nippy.island.home;

public record IslandActionDTO(
        // 操作类型
        Type type,
        // 岛名、种子编号、地块下标、装饰编号、苹果下标
        String value,
        // 指定播种的地块下标，不指定时使用第一个空位
        Integer plot,
        // 操作前看到的存档版本
        Long revision
) {

    public enum Type {
        // 修改岛名
        RENAME,
        // 领取当日奖励
        CHECK_IN,
        // 在指定空位或首个空位播种
        PLANT,
        // 收获指定花圃或菜地
        HARVEST,
        // 购买并摆放装饰
        BUY,
        // 切换装饰的摆放状态
        TOGGLE,
        // 收获指定位置的成熟苹果
        PICK_APPLE,
        // 领取海鸥带来的物品
        PICK_GULL
    }
}
