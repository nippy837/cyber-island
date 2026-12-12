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

    // 原目标编号
    private String goalKey;

    // 达成时的私密标题
    private String title;

    // 活动分类
    private String category;

    // 累计打卡天数
    private Integer days;

    // 种下日期
    private LocalDate plantedOn;

    // 达成日期
    private LocalDate completedOn;
}
