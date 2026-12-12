package com.nippy.island;

public record IslandFriend(
        // 上次成功登岛时使用的码，失效后不会自动替换
        String code,
        // 上次访问时的岛名
        String name
) {
}
