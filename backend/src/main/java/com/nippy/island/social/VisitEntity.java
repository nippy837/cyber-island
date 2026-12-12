package com.nippy.island.social;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Getter
@Setter
@TableName("cyber_island_visit")
public class VisitEntity {

    // 记录主键
    @TableId(type = IdType.AUTO)
    private Long id;

    // 小岛标识
    private String islandId;

    // 访客昵称
    private String visitor;

    // 互动类型
    private String activity;

    // 北京时间日期
    private LocalDate visitedOn;
}
