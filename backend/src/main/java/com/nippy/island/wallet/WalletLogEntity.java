package com.nippy.island.wallet;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@TableName("cyber_island_wallet_log")
public class WalletLogEntity {

    // 记录主键
    @TableId(type = IdType.AUTO)
    private Long id;

    // 小岛标识
    private String islandId;

    // 入账毫秒时间戳
    private Long occurredAt;

    // 结算版本
    private Long revision;

    // 操作说明
    private String reason;

    // 金币增减量
    private Integer coins;

    // 钻石增减量
    private Integer diamonds;

    // 结算后金币
    private Integer balance;

    // 结算后钻石
    private Integer diamondBalance;
}
