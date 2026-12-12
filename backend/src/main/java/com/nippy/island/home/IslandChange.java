package com.nippy.island.home;

import com.nippy.island.home.model.IslandEntity;

import java.util.List;
import java.util.Map;

// 保存用于增量响应的少量操作前状态，避免复制整份存档
record IslandChange(
        // 常规操作，生活操作时为空
        IslandActionDTO.Type action,
        // 是否需要返回最新的生活状态
        boolean includeLife,
        // 原岛名
        String name,
        // 原经验
        int xp,
        // 原金币
        int coins,
        // 原海鸥到达时间
        long gullAt,
        // 原收藏数量
        Map<String, Integer> collection,
        // 原持有物
        List<String> owned,
        // 原摆放状态
        List<String> placed
) {
    static IslandChange before(IslandEntity island, IslandActionDTO.Type action, boolean includeLife) {
        return new IslandChange(action, includeLife, island.getName(), island.getXp(), island.getCoins(),
                island.getGullReadyAt(), Map.copyOf(island.getCollection()), List.copyOf(island.getOwned()),
                List.copyOf(island.getPlaced()));
    }
}
