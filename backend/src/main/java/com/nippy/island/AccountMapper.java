package com.nippy.island;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface AccountMapper extends BaseMapper<AccountEntity> {

    // 使用规范化后的账号查找登录信息
    default AccountEntity findByUsername(String username) {
        LambdaQueryWrapper<AccountEntity> query = Wrappers.lambdaQuery();
        query.eq(AccountEntity::getUsername, username);

        return selectOne(query);
    }
}
