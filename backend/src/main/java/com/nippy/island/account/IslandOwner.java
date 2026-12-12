package com.nippy.island.account;

import java.util.UUID;

// 仅保存在服务端会话中，禁止作为接口响应返回
public record IslandOwner(
        // 账号名
        String username,
        // 账号所属的独立小岛
        String islandId,
        // 每次登录生成新值，用于拦截其他标签页的过期操作
        String context
) {
    IslandOwner(String username, String islandId) {
        this(username, islandId, UUID.randomUUID().toString());
    }
}
