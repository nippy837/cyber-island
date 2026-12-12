package com.nippy.island.album;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.nippy.island.common.Timeline;
import org.apache.ibatis.annotations.Mapper;

import java.time.LocalDate;
import java.util.List;

@Mapper
public interface PhotoMapper extends BaseMapper<PhotoEntity> {

    // 日内槽位只增不删，数据库唯一键处理多端同时拍摄
    default long countToday(String islandId, LocalDate date, boolean manual) {
        LambdaQueryWrapper<PhotoEntity> rows = Wrappers.lambdaQuery();
        rows.eq(PhotoEntity::getIslandId, islandId);
        rows.eq(PhotoEntity::getTakenOn, date);
        rows.between(manual, PhotoEntity::getSlot, 1, AlbumService.DAILY_LIMIT);
        rows.eq(!manual, PhotoEntity::getSlot, 0);

        return selectCount(rows);
    }

    // 特殊回忆按岛只记录一次
    default boolean containsMemory(String islandId, int slot) {
        LambdaQueryWrapper<PhotoEntity> rows = Wrappers.lambdaQuery();
        rows.eq(PhotoEntity::getIslandId, islandId);
        rows.eq(PhotoEntity::getSlot, slot);

        return exists(rows);
    }

    // 仅允许按当前账号和时间游标读取照片
    default List<PhotoEntity> page(String islandId, Long beforeAt, Long beforeId) {
        LambdaQueryWrapper<PhotoEntity> rows = Wrappers.lambdaQuery();
        rows.eq(PhotoEntity::getIslandId, islandId);
        if (beforeAt != null) {
            rows.and(time -> time.lt(PhotoEntity::getTakenAt, beforeAt)
                    .or(same -> same.eq(PhotoEntity::getTakenAt, beforeAt).lt(PhotoEntity::getId, beforeId)));
        }
        rows.orderByDesc(PhotoEntity::getTakenAt).orderByDesc(PhotoEntity::getId);

        return selectList(Timeline.window(), rows);
    }
}
