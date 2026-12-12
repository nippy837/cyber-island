package com.nippy.island.wallet;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.nippy.island.common.Timeline;
import org.apache.ibatis.annotations.Mapper;

import java.util.List;

@Mapper
public interface WalletLogMapper extends BaseMapper<WalletLogEntity> {

    // 同一毫秒可产生多条记录，两个条件都必须在当前岛的范围内
    default List<WalletLogEntity> page(String islandId, Long beforeAt, Long beforeId) {
        LambdaQueryWrapper<WalletLogEntity> query = Wrappers.lambdaQuery();
        query.eq(WalletLogEntity::getIslandId, islandId);
        if (beforeAt != null) {
            query.and(time -> time.lt(WalletLogEntity::getOccurredAt, beforeAt)
                    .or(same -> same.eq(WalletLogEntity::getOccurredAt, beforeAt).lt(WalletLogEntity::getId, beforeId)));
        }
        query.orderByDesc(WalletLogEntity::getOccurredAt).orderByDesc(WalletLogEntity::getId);

        return selectList(Timeline.window(), query);
    }
}
