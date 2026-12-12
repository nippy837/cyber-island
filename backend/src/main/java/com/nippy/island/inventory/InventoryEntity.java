package com.nippy.island.inventory;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@TableName("cyber_island_inventory")
public class InventoryEntity {

    // 记录主键
    @TableId(type = IdType.AUTO)
    private Long id;

    // 小岛标识
    private String islandId;

    // 物品编号
    private String itemCode;

    // 持有数量
    private Integer quantity;

    // 是否已摆放或穿戴
    private Boolean placed;
}
