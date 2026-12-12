package com.nippy.island;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface IslandMapper extends BaseMapper<IslandEntity> {

    // 按服务端确认的存档标识查询，首次操作前没有存档
    default IslandEntity findByIslandId(String islandId) {
        LambdaQueryWrapper<IslandEntity> query = Wrappers.lambdaQuery();
        query.eq(IslandEntity::getIslandId, islandId);

        return selectOne(query);
    }

    // 只迁移版本一致的游客岛，原游客凭据随后无法访问账号岛
    default int moveGuest(String guestId, long revision, String islandId) {
        LambdaUpdateWrapper<IslandEntity> change = Wrappers.lambdaUpdate();
        change.eq(IslandEntity::getIslandId, guestId);
        change.eq(IslandEntity::getRevision, revision);
        change.set(IslandEntity::getIslandId, islandId);

        return update(null, change);
    }

    // 仅覆盖操作前的版本，返回 0 表示其他请求已抢先保存
    default int updateIfUnchanged(IslandEntity island, long revision) {
        LambdaUpdateWrapper<IslandEntity> condition = Wrappers.lambdaUpdate();
        condition.eq(IslandEntity::getIslandId, island.getIslandId());
        condition.eq(IslandEntity::getRevision, revision);

        return update(island, condition);
    }
}
