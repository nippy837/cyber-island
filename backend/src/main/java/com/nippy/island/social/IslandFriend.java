package com.nippy.island.social;

public record IslandFriend(
        // 好友或申请人的唯一昵称
        String username,
        // 以当前岛主为视角的好友状态
        Status status,
        // 成为好友后才可见的岛名
        String name,
        // 成为好友后才可见的等级
        Integer level
) {

    public enum Status {
        // 收到的申请
        INCOMING,
        // 双方已确认
        FRIEND,
        // 发出的申请
        OUTGOING
    }
}
