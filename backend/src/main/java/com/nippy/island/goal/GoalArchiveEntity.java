package com.nippy.island.goal;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Getter
@Setter
@TableName("cyber_island_goal_archive")
public class GoalArchiveEntity {

    // 纪念树编号
    @TableId(type = IdType.AUTO)
    private Long id;

    // 归属小岛
    private String islandId;

    // 岛内唯一的纪念编号
    private String goalKey;

    // 纪念树名称
    private String title;

    // 树木来源
    private String category;

    // 生长天数
    private Integer days;

    // 种下日期
    private LocalDate plantedOn;

    // 长成日期
    private LocalDate completedOn;
}
