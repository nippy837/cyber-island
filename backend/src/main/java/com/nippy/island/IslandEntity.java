package com.nippy.island;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import com.baomidou.mybatisplus.extension.handlers.JacksonTypeHandler;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

@Getter
@Setter
@TableName(value = "cyber_island", autoResultMap = true)
public class IslandEntity {

    // 游客使用 UUID，账号使用服务端分配的独立标识
    @TableId(type = IdType.INPUT)
    private String islandId;

    // 岛名
    private String name = "小满岛";

    // 金币余额
    private int coins = 120;

    // 累计收获次数
    private int harvests;

    // 花圃顺序与页面一致，null 表示空位
    @TableField(typeHandler = JacksonTypeHandler.class)
    private List<Plot> plots = Arrays.asList(null, null, null);

    // 已购买的装饰编号
    @TableField(typeHandler = JacksonTypeHandler.class)
    private List<String> owned = new ArrayList<>();

    // 当前摆放的装饰编号
    @TableField(typeHandler = JacksonTypeHandler.class)
    private List<String> placed = new ArrayList<>();

    // 首次操作日期
    private LocalDate createdOn;

    // 上次领取签到奖励的日期
    private LocalDate claimedOn;

    // 未保存时为 0，每次保存递增
    private long revision;
}
