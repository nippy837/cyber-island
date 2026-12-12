package com.nippy.island.social;

public record VisitDTO(
        // 好友的唯一昵称
        String username,
        // 出航前自己的存档版本
        Long revision
) {
}
