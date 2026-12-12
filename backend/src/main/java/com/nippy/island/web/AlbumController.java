package com.nippy.island.web;

import com.nippy.island.account.IslandOwner;
import com.nippy.island.album.AlbumService;
import com.nippy.island.common.Timeline;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/island/album")
@RequiredArgsConstructor
public class AlbumController {

    private final AlbumService albumService;

    // 相册由当前会话确定归属
    @GetMapping
    public ResponseEntity<Timeline<AlbumService.Photo>> page(HttpServletRequest request,
            @RequestParam(required = false) Long beforeAt, @RequestParam(required = false) Long beforeId) {
        IslandOwner owner = SessionSupport.requireOwner(request);
        return SessionSupport.view(owner, albumService.page(owner.islandId(), beforeAt, beforeId));
    }

    // 手动留念不修改主岛版本
    @PostMapping
    public ResponseEntity<AlbumService.Photo> capture(HttpServletRequest request) {
        IslandOwner owner = SessionSupport.requireOwner(request);
        return SessionSupport.view(owner, albumService.capture(owner.islandId()));
    }
}
