package com.nippy.island;

import java.util.List;

public record FriendListVO(
        // 当前岛主的好友与申请
        List<IslandFriend> friends
) {
}
