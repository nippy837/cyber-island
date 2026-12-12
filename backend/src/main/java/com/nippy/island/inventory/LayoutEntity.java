package com.nippy.island.inventory;

import com.baomidou.mybatisplus.annotation.FieldStrategy;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import com.baomidou.mybatisplus.extension.handlers.JacksonTypeHandler;
import lombok.Getter;
import lombok.Setter;

import java.util.List;
import java.util.Map;

@Getter
@Setter
@TableName(value = "cyber_island_layout", autoResultMap = true)
public class LayoutEntity {

    // 小岛标识
    @TableId(type = IdType.INPUT)
    private String islandId;

    // 当前布置
    @TableField(typeHandler = JacksonTypeHandler.class)
    private Map<String, String> positions;

    // 已收纳物品
    @TableField(typeHandler = JacksonTypeHandler.class)
    private List<String> hidden;

    // 上一步布置
    @TableField(typeHandler = JacksonTypeHandler.class, updateStrategy = FieldStrategy.ALWAYS)
    private Map<String, String> previousLayout;

    // 上一步收纳清单
    @TableField(typeHandler = JacksonTypeHandler.class, updateStrategy = FieldStrategy.ALWAYS)
    private List<String> previousHidden;
}
