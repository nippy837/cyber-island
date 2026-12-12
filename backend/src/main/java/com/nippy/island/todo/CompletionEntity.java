package com.nippy.island.todo;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Getter
@Setter
@TableName("cyber_island_todo_record")
public class CompletionEntity {

    // 记录主键
    @TableId(type = IdType.AUTO)
    private Long id;

    // 小岛标识
    private String islandId;

    // 待办编号
    private String taskKey;

    // 北京时间打卡日期
    private LocalDate completedOn;

    // 当时的待办标题
    private String title;

    // 实发金币
    private Integer reward;

    // 连续打卡奖励
    private Integer bonus;

    // 完成时连续天数
    private Integer streak;
}
