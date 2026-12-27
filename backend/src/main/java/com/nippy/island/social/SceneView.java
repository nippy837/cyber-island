package com.nippy.island.social;

import com.nippy.island.decoration.LayoutService;
import com.nippy.island.farming.FarmingService;
import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.LifeState;
import com.nippy.island.nature.IslandNature;
import com.nippy.island.nature.SeaWeather;

import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;

// 好友只能获得白名单内的场景数据
public final class SceneView {

    private SceneView() {
    }

    public static VisitVO.Destination of(String username, IslandEntity target, ZonedDateTime now) {
        long day = ChronoUnit.DAYS.between(target.getCreatedOn(), now.toLocalDate()) + 1;
        long timestamp = now.toInstant().toEpochMilli();
        SeaWeather.Period period = SeaWeather.at(timestamp);
        LifeState life = target.getLife();
        target.getFarm().unlock(life);
        // 拍下长成的瞬间。好友到访时只推算画面，不替岛主结算离线进度
        int treeTarget = life.isTreeMatured() || life.getArchivedGoals() == 0 ? IslandNature.TREE_DAYS : 0;
        int treeDays = (int) Math.min(day, treeTarget);
        LifeState.Scene scene = new LifeState.Scene(life.getCatName(), life.getPersonality(), life.getBond(),
                life.getHouse(), life.getAreas(), life.getTank(), IslandNature.visible(target, period, timestamp),
                period.wonder(timestamp), treeDays, treeTarget,
                LayoutService.visibleLayout(life, target.getPlaced()), life.getHidden(), life.getTrophies(), target.getCatLook());

        var kitchen = target.getFarm().getKitchen();
        return new VisitVO.Destination(username, target.getName(), day, target.getPlots(), target.getPlaced(),
                target.getAppleReadyAt(), timestamp, target.level(), scene, target.getFarm().getBeds(),
                username == null ? null : FarmingService.stolen(target),
                kitchen.getRestaurant().shift != null || (kitchen.getJob() != null && timestamp < kitchen.getJob().readyAt()),
                kitchen.isTable());
    }
}
