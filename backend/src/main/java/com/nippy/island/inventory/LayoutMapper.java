package com.nippy.island.inventory;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface LayoutMapper extends BaseMapper<LayoutEntity> {

    default LayoutEntity find(String islandId, boolean publicOnly) {
        LambdaQueryWrapper<LayoutEntity> query = Wrappers.lambdaQuery();
        query.eq(LayoutEntity::getIslandId, islandId);
        if (publicOnly) {
            query.select(LayoutEntity::getPositions, LayoutEntity::getHidden);
        }

        return selectOne(query);
    }
}
