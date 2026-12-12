package com.nippy.island.todo;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import org.apache.ibatis.annotations.Mapper;

import java.util.List;

@Mapper
public interface TodoMapper extends BaseMapper<TodoEntity> {

    default List<TodoEntity> listByIsland(String islandId) {
        LambdaQueryWrapper<TodoEntity> query = Wrappers.lambdaQuery();
        query.eq(TodoEntity::getIslandId, islandId);
        query.orderByDesc(TodoEntity::getId);

        return selectList(query);
    }

    default TodoEntity find(String islandId, String key) {
        LambdaQueryWrapper<TodoEntity> query = Wrappers.lambdaQuery();
        query.eq(TodoEntity::getIslandId, islandId);
        query.eq(TodoEntity::getTaskKey, key);

        return selectOne(query);
    }
}
