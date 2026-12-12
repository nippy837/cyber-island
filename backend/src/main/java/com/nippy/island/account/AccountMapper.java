package com.nippy.island.account;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import org.apache.ibatis.annotations.Mapper;

import java.util.List;

@Mapper
public interface AccountMapper extends BaseMapper<AccountEntity> {

    // 使用规范化后的账号查找登录信息
    default AccountEntity findByUsername(String username) {
        LambdaQueryWrapper<AccountEntity> query = Wrappers.lambdaQuery();
        query.eq(AccountEntity::getUsername, username);

        return selectOne(query);
    }

    // 按完整昵称精确查找岛主，不读取密码摘要
    default AccountEntity findProfile(String username) {
        LambdaQueryWrapper<AccountEntity> rows = Wrappers.lambdaQuery();
        rows.select(AccountEntity::getUsername, AccountEntity::getIslandId);
        rows.eq(AccountEntity::getUsername, username);

        return selectOne(rows);
    }

    // 批量读取已确认好友的昵称与小岛标识
    default List<AccountEntity> listProfiles(List<String> usernames) {
        LambdaQueryWrapper<AccountEntity> rows = Wrappers.lambdaQuery();
        rows.select(AccountEntity::getUsername, AccountEntity::getIslandId);
        rows.in(AccountEntity::getUsername, usernames);

        return selectList(rows);
    }
}
