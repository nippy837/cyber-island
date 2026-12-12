package com.nippy.island.wallet;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@TableName("cyber_island_wallet")
public class WalletEntity {

    // 小岛标识
    @TableId(type = IdType.INPUT)
    private String islandId;

    // 金币余额
    private Integer coins;

    // 钻石余额
    private Integer diamonds;
}
