package com.nippy.island.social;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.nippy.island.home.IslandVO;
import com.nippy.island.home.model.CatLook;
import com.nippy.island.home.model.LifeState;
import com.nippy.island.home.model.Plot;

import java.util.List;
import java.util.Map;

public record VisitVO(
        // 出航时本人的个人存档
        IslandVO home,
        // 对方允许展示的只读场景
        Destination destination
) {

    public record Destination(
            // 本次拜访的好友昵称
            String username,
            // 岛名
            String name,
            // 岛龄天数
            long day,
            // 花圃状态
            List<Plot> plots,
            // 当前可见的装饰
            List<String> placed,
            // 苹果成熟时间
            List<Long> appleReadyAt,
            // 服务端当前毫秒时间戳
            long serverTime,
            // 对方小岛的等级
            int level,
            // 去除日记与个人背包的公开生活场景
            LifeState.Scene life,
            @JsonInclude(JsonInclude.Include.NON_NULL) List<Plot> beds,
            @JsonInclude(JsonInclude.Include.NON_EMPTY) Map<Integer, Integer> stolen,
            // 好友和相册只需要可见状态，不接触食材、任务编号、制作进度或库存。
            @JsonInclude(JsonInclude.Include.NON_DEFAULT) boolean cooking,
            @JsonInclude(JsonInclude.Include.NON_DEFAULT) boolean table
    ) {
        public Destination withDetails(List<Plot> visible, CatLook look) {
            return new Destination(username, name, day, plots, placed, appleReadyAt, serverTime, level, life.withLook(look), visible, null, cooking, table);
        }
    }
}
