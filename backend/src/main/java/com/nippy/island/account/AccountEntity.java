package com.nippy.island.account;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@TableName("cyber_island_account")
public class AccountEntity {

    // 统一转为小写的唯一账号
    @TableId(type = IdType.INPUT)
    private String username;

    // 含独立随机盐的密码摘要，不向浏览器返回
    private String passwordHash;

    // 仅在服务端使用的存档标识
    private String islandId;
}
