package com.nippy.island.diary;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@TableName("cyber_island_diary")
public class DiaryEntity {

    // 记录主键
    @TableId(type = IdType.AUTO)
    private Long id;

    // 小岛标识
    private String islandId;

    // 事件发生毫秒时间戳
    private Long occurredAt;

    // 日记分类
    private DiaryEntry.Kind kind;

    // 正文
    private String content;
}
