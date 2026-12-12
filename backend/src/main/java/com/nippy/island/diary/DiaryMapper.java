package com.nippy.island.diary;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.nippy.island.common.Timeline;
import org.apache.ibatis.annotations.Mapper;

import java.util.List;

@Mapper
public interface DiaryMapper extends BaseMapper<DiaryEntity> {

    // 同一毫秒可产生多条记录，两个条件都必须在当前岛的范围内
    default List<DiaryEntity> page(String islandId, DiaryEntry.Kind kind, Long beforeAt, Long beforeId) {
        LambdaQueryWrapper<DiaryEntity> query = Wrappers.lambdaQuery();
        query.eq(DiaryEntity::getIslandId, islandId);
        query.eq(kind != null, DiaryEntity::getKind, kind);
        if (beforeAt != null) {
            query.and(time -> time.lt(DiaryEntity::getOccurredAt, beforeAt)
                    .or(same -> same.eq(DiaryEntity::getOccurredAt, beforeAt).lt(DiaryEntity::getId, beforeId)));
        }
        query.orderByDesc(DiaryEntity::getOccurredAt).orderByDesc(DiaryEntity::getId);

        return selectList(Timeline.window(), query);
    }
}
