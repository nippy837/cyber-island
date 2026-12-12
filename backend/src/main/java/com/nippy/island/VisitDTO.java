package com.nippy.island;

public record VisitDTO(
        // 对方分享的登岛码
        String code,
        // 出航前自己的存档版本
        Long revision
) {
}
