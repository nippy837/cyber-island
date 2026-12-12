package com.nippy.island;

public record IslandActionDTO(
        // 操作类型
        Type type,
        // 岛名、种子编号、花圃下标或装饰编号，签到时可省略
        String value,
        // 操作前看到的存档版本
        Long revision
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
        TOGGLE
    }
}
