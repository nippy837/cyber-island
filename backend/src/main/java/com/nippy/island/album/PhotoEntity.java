package com.nippy.island.album;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import com.baomidou.mybatisplus.extension.handlers.JacksonTypeHandler;
import com.nippy.island.home.model.CatLook;
import com.nippy.island.home.model.Plot;
import com.nippy.island.social.VisitVO;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.util.List;

@Getter
@Setter
@TableName(value = "cyber_island_album", autoResultMap = true)
public class PhotoEntity {

    // 照片主键
    @TableId(type = IdType.AUTO)
    private Long id;

    // 归属岛屿
    private String islandId;

    // 北京时间拍摄日
    private LocalDate takenOn;

    // 日内编号，0 为当日首次回家
    private Integer slot;

    // 拍摄时间戳，毫秒
    private Long takenAt;

    // 只存重绘一帧所需的可见状态
    @TableField(typeHandler = JacksonTypeHandler.class)
    private VisitVO.Destination scene;

    @TableField(typeHandler = JacksonTypeHandler.class)
    private List<Plot> beds;

    @TableField(typeHandler = JacksonTypeHandler.class)
    private CatLook catLook;
}
