package com.nippy.island;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface IslandMapper extends BaseMapper<IslandEntity> {

    // 按服务端会话确认的账号岛标识查询
    default IslandEntity findByIslandId(String islandId) {
        LambdaQueryWrapper<IslandEntity> query = Wrappers.lambdaQuery();
        query.eq(IslandEntity::getIslandId, islandId);

        return selectOne(query);
    }

    // 游客预览只查旧存档版本，以便注册时核对，其他字段一律不读取
    default long findGuestRevision(String guestId) {
        LambdaQueryWrapper<IslandEntity> query = Wrappers.lambdaQuery();
        query.select(IslandEntity::getRevision);
        query.eq(IslandEntity::getIslandId, guestId);

        IslandEntity guest = selectOne(query);

        return guest == null ? 0L : guest.getRevision();
    }

    // 仅首次读取账号岛时赋值，并发登录时保留先写入的码和物品
    default void initializeSailing(String islandId, long revision, String code, String item) {
        LambdaUpdateWrapper<IslandEntity> change = Wrappers.lambdaUpdate();
        change.eq(IslandEntity::getIslandId, islandId);
        change.eq(IslandEntity::getRevision, revision);
        change.isNull(IslandEntity::getInviteCode);
        change.set(IslandEntity::getInviteCode, code);
        change.set(IslandEntity::getGullItem, item);

        update(null, change);
    }

    // 访问好友时只查场景所需字段，每次出航都重新核验登岛码
    default IslandEntity findDestination(String code) {
        LambdaQueryWrapper<IslandEntity> query = Wrappers.lambdaQuery();
        query.select(IslandEntity::getName, IslandEntity::getCreatedOn, IslandEntity::getPlots,
                IslandEntity::getPlaced, IslandEntity::getAppleReadyAt, IslandEntity::getXp);
        query.eq(IslandEntity::getInviteCode, code);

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
