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
import java.util.Collections;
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

    // 每棵树 6 颗苹果，0 表示初始已成熟
    @TableField(typeHandler = JacksonTypeHandler.class)
    private List<Long> appleReadyAt = new ArrayList<>(Collections.nCopies(12, 0L));

    // 待办按新增时间倒序保存
    @TableField(typeHandler = JacksonTypeHandler.class)
    private List<Todo> todos = new ArrayList<>();

    // 历史与待办分离，删除待办不影响已完成的打卡
    @TableField(typeHandler = JacksonTypeHandler.class)
    private List<Completion> history = new ArrayList<>();

    // 首次操作日期
    private LocalDate createdOn;

    // 上次领取签到奖励的日期
    private LocalDate claimedOn;

    // 未保存时为 0，每次保存递增
    private long revision;

    public record Todo(
            // 待办唯一编号
            String id,
            // 待办标题
            String title,
            // 基础奖励金币数
            int reward,
            // 每日重复或仅一次
            boolean daily,
            // 最近完成的北京时间日期，未完成时为空
            String completedOn
    ) {
        public boolean done(String today) {
            return completedOn != null && (!daily || today.equals(completedOn));
        }
    }

    public record Completion(
            // 完成时的北京时间日期
            String date,
            // 完成时的标题快照
            String title,
            // 实发金币，包含连续奖励
            int reward,
            // 当日首次连续打卡的额外奖励
            int bonus,
            // 当天的连续打卡天数，清理历史后仍保留完整天数
            int streak
    ) {
    }
}
