package com.nippy.island.social;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import org.apache.ibatis.annotations.Mapper;

import java.util.List;

@Mapper
public interface FriendMapper extends BaseMapper<FriendEntity> {

    // 只读取当前账号参与的好友关系和申请
    default List<FriendEntity> listByUsername(String username) {
        LambdaQueryWrapper<FriendEntity> rows = Wrappers.lambdaQuery();
        rows.eq(FriendEntity::getSender, username);
        rows.or().eq(FriendEntity::getRecipient, username);

        return selectList(rows);
    }

    // 只允许接收人同意未处理的申请
    default int accept(String key, String username) {
        LambdaUpdateWrapper<FriendEntity> rows = Wrappers.lambdaUpdate();
        rows.eq(FriendEntity::getPairKey, key);
        rows.eq(FriendEntity::getRecipient, username);
        rows.eq(FriendEntity::isAccepted, false);
        rows.set(FriendEntity::isAccepted, true);

        return update(null, rows);
    }

    // 区分取消、忽略和解除好友，避免并发时误删已经同意的申请
    default int remove(String key, String username, FriendDTO.Type type) {
        LambdaQueryWrapper<FriendEntity> rows = Wrappers.lambdaQuery();
        rows.eq(FriendEntity::getPairKey, key);
        rows.eq(FriendEntity::isAccepted, type == FriendDTO.Type.REMOVE);
        rows.eq(type == FriendDTO.Type.CANCEL, FriendEntity::getSender, username);
        rows.eq(type == FriendDTO.Type.DECLINE, FriendEntity::getRecipient, username);

        return delete(rows);
    }
}
