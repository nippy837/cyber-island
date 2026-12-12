package com.nippy.island.social;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.nippy.island.common.Timeline;
import org.apache.ibatis.annotations.Mapper;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.stream.Collectors;

@Mapper
public interface VisitMapper extends BaseMapper<VisitEntity> {

    //1、取岛主最近两天最新一页到访记录，不修改版本号，也不查询日记正文
    default List<VisitTrace> recent(String islandId, LocalDate today) {
        LambdaQueryWrapper<VisitEntity> query = Wrappers.lambdaQuery();
        query.eq(VisitEntity::getIslandId, islandId);
        query.between(VisitEntity::getVisitedOn, today.minusDays(1), today);
        query.orderByDesc(VisitEntity::getId);

        //2、同一位置只留下最新一位好友的痕迹，完整互动仍可在日记查看
        return List.copyOf(selectList(Timeline.window(), query).stream()
                .collect(Collectors.toMap(VisitEntity::getActivity,
                        row -> new VisitTrace(row.getActivity(), row.getVisitor(), row.getVisitedOn()),
                        (latest, previous) -> latest, LinkedHashMap::new))
                .values());
    }
}
