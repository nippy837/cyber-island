package com.nippy.island.inventory;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import org.apache.ibatis.annotations.Mapper;

import java.util.List;

@Mapper
public interface InventoryMapper extends BaseMapper<InventoryEntity> {

    default List<InventoryEntity> items(String islandId, boolean placedOnly) {
        LambdaQueryWrapper<InventoryEntity> query = Wrappers.lambdaQuery();
        query.eq(InventoryEntity::getIslandId, islandId);
        query.eq(placedOnly, InventoryEntity::getPlaced, true);
        if (placedOnly) {
            query.select(InventoryEntity::getItemCode);
        }
        query.orderByAsc(InventoryEntity::getId);

        return selectList(query);
    }
}
