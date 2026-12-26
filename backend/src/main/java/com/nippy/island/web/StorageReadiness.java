package com.nippy.island.web;

import com.nippy.island.album.PhotoMapper;
import com.nippy.island.home.IslandMapper;
import com.nippy.island.goal.GoalArchiveMapper;
import com.nippy.island.social.VisitMapper;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.ZoneId;

// 启动时验证游客首页不会触达的新增存储。空标识不属于任何真实账号。
@Component
@RequiredArgsConstructor
public class StorageReadiness {

    private final IslandMapper islands;
    private final PhotoMapper photos;
    private final GoalArchiveMapper trees;
    private final VisitMapper visits;

    @PostConstruct
    public void verify() {
        //1、缺表、缺列或缺查询权限时中止启动，让发布流程恢复旧版本
        islands.findDestination("");
        photos.page("", null, null);
        trees.page("", null, null);
        visits.recent("", LocalDate.now(ZoneId.of("Asia/Shanghai")));
    }
}
