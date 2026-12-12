package com.nippy.island.todo;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.nippy.island.common.Timeline;
import org.apache.ibatis.annotations.Mapper;

import java.time.LocalDate;
import java.util.List;

@Mapper
public interface CompletionMapper extends BaseMapper<CompletionEntity> {

    // 日历只需日期去重，使用小岛和日期的联合索引
    default List<LocalDate> dates(String islandId, LocalDate first, LocalDate today) {
        LambdaQueryWrapper<CompletionEntity> query = Wrappers.lambdaQuery();
        query.select(CompletionEntity::getCompletedOn);
        query.eq(CompletionEntity::getIslandId, islandId);
        query.between(CompletionEntity::getCompletedOn, first, today);
        query.groupBy(CompletionEntity::getCompletedOn);
        query.orderByDesc(CompletionEntity::getCompletedOn);

        return selectList(query).stream().map(CompletionEntity::getCompletedOn).toList();
    }

    default List<CompletionEntity> page(String islandId, LocalDate date, Long beforeId) {
        LambdaQueryWrapper<CompletionEntity> query = Wrappers.lambdaQuery();
        query.eq(CompletionEntity::getIslandId, islandId);
        query.eq(CompletionEntity::getCompletedOn, date);
        query.lt(beforeId != null, CompletionEntity::getId, beforeId);
        query.orderByDesc(CompletionEntity::getId);

        return selectList(Timeline.window(), query);
    }
}
