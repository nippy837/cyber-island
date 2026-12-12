package com.nippy.island.music;

public record MusicVO(
        // 清理后的展示文件名，无曲目时为空
        String name,
        // 音频字节数
        long size,
        // 是否开启背景音乐
        boolean enabled,
        // 音量百分比
        int volume,
        // 每次更换曲目后生成的新版本
        String version
) {
    static final MusicVO EMPTY = new MusicVO(null, 0, false, 35, null);
}
