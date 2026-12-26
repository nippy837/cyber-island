package com.nippy.island.account;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class AccountDTO {

    // 账号，3 至 24 位英文字母、数字或下划线
    private String username;

    // 密码，仅用于本次注册或登录
    private String password;

    // 仅注册时生效，是否带走本机游客岛
    private boolean importGuest;

    // 仅可从当前服务端会话领取一次
    private boolean keepTrial;

    // 迁移时校验用户刚看到的游客存档版本
    private Long revision;
}
