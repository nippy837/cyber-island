package com.nippy.island.social;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@TableName("cyber_island_friend")
public class FriendEntity {

    // 双方共用一条记录，反向申请使用相同的主键
    @TableId(type = IdType.INPUT)
    private String pairKey;

    // 发起申请的昵称
    private String sender;

    // 接收申请的昵称
    private String recipient;

    // 对方已同意，两人都可以在好友列表看到彼此
    private boolean accepted;

    // 昵称只含英数和下划线，冒号可无歧义地分隔双方
    public static String key(String first, String second) {
        return first.compareTo(second) < 0 ? first + ":" + second : second + ":" + first;
    }
}
