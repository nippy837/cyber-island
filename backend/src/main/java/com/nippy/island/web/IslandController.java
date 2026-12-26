package com.nippy.island.web;

import com.nippy.island.account.IslandOwner;
import com.nippy.island.home.IslandActionDTO;
import com.nippy.island.home.IslandPatchVO;
import com.nippy.island.home.IslandService;
import com.nippy.island.home.IslandVO;
import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.life.LifeDTO;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.ZoneId;
import java.time.ZonedDateTime;

@RestController
@RequestMapping("/api/island")
@RequiredArgsConstructor
public class IslandController {

    private final IslandService islandService;

    // 已登录时始终读取服务端会话绑定的小岛
    @GetMapping
    public ResponseEntity<IslandVO> get(HttpServletRequest request) {
        IslandOwner owner = SessionSupport.currentOwner(request);

        if (owner == null) {
            IslandEntity trial = TrialController.current(request.getSession(false));
            if (trial != null) {
                return SessionSupport.view(null, islandService.trialView(trial, ZonedDateTime.now(ZoneId.of("Asia/Shanghai"))));
            }
            return SessionSupport.view(null, islandService.preview(SessionSupport.guestId(request)));
        }

        IslandVO island = islandService.getIsland(owner.islandId());
        RequestLogFilter.revision(island.revision());

        return SessionSupport.view(owner, island);
    }

    // 岛主生活、装饰、钓鱼和探索操作共用小岛版本
    @PostMapping("/life")
    public ResponseEntity<IslandPatchVO> life(HttpServletRequest request, @RequestBody LifeDTO input) {
        RequestLogFilter.action(input.type(), input.revision());
        IslandOwner owner = SessionSupport.requireOwner(request);
        IslandPatchVO result = islandService.life(owner.islandId(), input);
        RequestLogFilter.revision(result.getRevision());

        return SessionSupport.view(owner, result);
    }

    @PostMapping("/action")
    public ResponseEntity<IslandPatchVO> apply(HttpServletRequest request, @RequestBody IslandActionDTO action) {
        //1、失败时保留请求版本，避免记录操作对象和私密内容
        RequestLogFilter.action(action.type(), action.revision());
        IslandOwner owner = SessionSupport.requireOwner(request);

        //2、成功后以实际提交的版本为准，便于关联资产流水
        IslandPatchVO result = islandService.apply(owner.islandId(), action);
        RequestLogFilter.revision(result.getRevision());

        return SessionSupport.view(owner, result);
    }
}
