package com.nippy.island.todo;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Getter
@Setter
@TableName("cyber_island_todo")
public class TodoEntity {

    // 记录主键
    @TableId(type = IdType.AUTO)
    private Long id;

    // 小岛标识
    private String islandId;

    // 对外待办编号
    private String taskKey;

    // 待办标题
    private String title;

    // 基础金币
    private Integer reward;

    // 是否每天重复
    private Boolean daily;

    // 活动分类
    private String category;

    // 最近完成日期
    private LocalDate completedOn;
}
