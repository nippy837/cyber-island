package com.nippy.island.social;

public record FriendDTO(
        // 本次好友操作
        Type type,
        // 对方的唯一昵称，复用注册账号
        String username
) {

    public enum Type {
        // 申请添加好友
        ADD,
        // 同意收到的申请
        ACCEPT,
        // 忽略收到的申请
        DECLINE,
        // 取消发出的申请
        CANCEL,
        // 双方解除好友关系
        REMOVE
    }
}
