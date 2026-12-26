package com.nippy.island.home;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.nippy.island.home.model.IslandEntity;
import org.apache.ibatis.annotations.Mapper;

import java.util.List;

@Mapper
public interface IslandMapper extends BaseMapper<IslandEntity> {

    // 按服务端会话确认的账号岛标识查询
    default IslandEntity findByIslandId(String islandId) {
        LambdaQueryWrapper<IslandEntity> query = Wrappers.lambdaQuery();
        query.eq(IslandEntity::getIslandId, islandId);

        return selectOne(query);
    }

    // 轻量查询版本，供在线同步使用
    default long findRevision(String islandId) {
        LambdaQueryWrapper<IslandEntity> query = Wrappers.lambdaQuery();
        query.select(IslandEntity::getRevision);
        query.eq(IslandEntity::getIslandId, islandId);

        IslandEntity island = selectOne(query);

        return island == null ? 0L : island.getRevision();
    }

    // 首次在线或版本变化时读取出行形象与出航条件
    default IslandEntity findSailingStatus(String islandId) {
        LambdaQueryWrapper<IslandEntity> query = Wrappers.lambdaQuery();
        query.select(IslandEntity::getIslandId, IslandEntity::getRevision, IslandEntity::getXp,
                IslandEntity::getLife, IslandEntity::getCatLook, IslandEntity::getFarm);
        query.eq(IslandEntity::getIslandId, islandId);

        return selectOne(query);
    }

    // 首次读取账号岛时生成海鸥礼物，并发请求保留先写入的结果
    default void initializeGull(String islandId, long revision, String item) {
        LambdaUpdateWrapper<IslandEntity> change = Wrappers.lambdaUpdate();
        change.eq(IslandEntity::getIslandId, islandId);
        change.eq(IslandEntity::getRevision, revision);
        change.isNull(IslandEntity::getGullItem);
        change.set(IslandEntity::getGullItem, item);

        update(null, change);
    }

    // 好友列表批量查询最新岛名和等级，避免按好友逐条取存档
    default List<IslandEntity> listProfiles(List<String> islandIds) {
        LambdaQueryWrapper<IslandEntity> rows = Wrappers.lambdaQuery();
        rows.select(IslandEntity::getIslandId, IslandEntity::getName, IslandEntity::getXp);
        rows.in(IslandEntity::getIslandId, islandIds);

        return selectList(rows);
    }

    // 通过好友校验后只查场景所需字段
    default IslandEntity findDestination(String islandId) {
        LambdaQueryWrapper<IslandEntity> query = Wrappers.lambdaQuery();
        query.select(IslandEntity::getIslandId, IslandEntity::getName, IslandEntity::getCreatedOn, IslandEntity::getRevision,
                IslandEntity::getPlots, IslandEntity::getFarm, IslandEntity::getCropShares,
                IslandEntity::getAppleReadyAt, IslandEntity::getXp,
                IslandEntity::getLife, IslandEntity::getCatLook);
        query.eq(IslandEntity::getIslandId, islandId);

        return selectOne(query);
    }

    // 游客令牌和账号岛标识分离，认领时无需修改独立表的关联键
    default IslandEntity guest(String guestKey) {
        LambdaQueryWrapper<IslandEntity> query = Wrappers.lambdaQuery();
        query.select(IslandEntity::getIslandId, IslandEntity::getRevision);
        query.eq(IslandEntity::getGuestKey, guestKey);

        return selectOne(query);
    }

    default int claim(String guestKey, long revision) {
        LambdaUpdateWrapper<IslandEntity> change = Wrappers.lambdaUpdate();
        change.eq(IslandEntity::getGuestKey, guestKey);
        change.eq(IslandEntity::getRevision, revision);
        change.set(IslandEntity::getGuestKey, null);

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
