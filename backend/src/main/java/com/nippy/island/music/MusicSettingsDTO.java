package com.nippy.island.music;

public record MusicSettingsDTO(
        // 是否开启背景音乐
        Boolean enabled,
        // 音量百分比，取值 0 到 100
        Integer volume,
        // 操作时正在展示的曲目版本
        String version
) {
}
