package com.nippy.island.goal;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.nippy.island.common.Timeline;
import org.apache.ibatis.annotations.Mapper;

import java.util.List;

@Mapper
public interface GoalArchiveMapper extends BaseMapper<GoalArchiveEntity> {

    // 场景点击按单棵树查，纪念册按编号倒序分页，两者都只能在本岛内读取
    default List<GoalArchiveEntity> page(String islandId, Long id, Long beforeId) {
        LambdaQueryWrapper<GoalArchiveEntity> query = Wrappers.lambdaQuery();
        query.eq(GoalArchiveEntity::getIslandId, islandId);
        query.eq(id != null, GoalArchiveEntity::getId, id);
        query.lt(beforeId != null, GoalArchiveEntity::getId, beforeId);
        query.orderByDesc(GoalArchiveEntity::getId);

        return selectList(Timeline.window(), query);
    }

    default boolean owns(String islandId, long id) {
        LambdaQueryWrapper<GoalArchiveEntity> query = Wrappers.lambdaQuery();
        query.eq(GoalArchiveEntity::getIslandId, islandId);
        query.eq(GoalArchiveEntity::getId, id);

        return exists(query);
    }
}
