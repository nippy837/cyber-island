package com.nippy.island.web;

import com.nippy.island.account.IslandOwner;
import com.nippy.island.home.IslandActionDTO;
import com.nippy.island.home.IslandPatchVO;
import com.nippy.island.home.IslandService;
import com.nippy.island.home.IslandVO;
import com.nippy.island.life.LifeDTO;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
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
            return SessionSupport.view(null, islandService.preview(SessionSupport.guestId(request)));
        }

        return SessionSupport.view(owner, islandService.getIsland(owner.islandId()));
    }

    // 岛主生活、装饰、钓鱼和探索操作共用小岛版本
    @PostMapping("/life")
    public ResponseEntity<IslandPatchVO> life(HttpServletRequest request, @RequestBody LifeDTO input) {
        IslandOwner owner = SessionSupport.requireOwner(request);
        long start = System.nanoTime();
        IslandPatchVO result = islandService.life(owner.islandId(), input);
        long costMillis = (System.nanoTime() - start) / 1_000_000L;
        log.info("岛上生活操作完成，type={}，revision={}，costMillis={}", input.type(), result.getRevision(), costMillis);

        return SessionSupport.view(owner, result);
    }

    @PostMapping("/action")
    public ResponseEntity<IslandPatchVO> apply(HttpServletRequest request, @RequestBody IslandActionDTO action) {
        //1、只允许登录用户操作自己的小岛
        IslandOwner owner = SessionSupport.requireOwner(request);
        long start = System.nanoTime();

        //2、日志不记录账号、密码、会话或存档凭据
        IslandPatchVO result = islandService.apply(owner.islandId(), action);
        long costMillis = (System.nanoTime() - start) / 1_000_000L;
        log.info("小岛操作完成，type={}，revision={}，costMillis={}", action.type(), result.getRevision(), costMillis);

        return SessionSupport.view(owner, result);
    }
}
