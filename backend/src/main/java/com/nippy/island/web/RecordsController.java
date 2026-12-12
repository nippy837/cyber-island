package com.nippy.island.web;

import com.nippy.island.account.IslandOwner;
import com.nippy.island.common.Timeline;
import com.nippy.island.diary.DiaryEntry;
import com.nippy.island.diary.DiaryService;
import com.nippy.island.goal.GoalArchiveService;
import com.nippy.island.wallet.WalletService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/island")
@RequiredArgsConstructor
public class RecordsController {

    private final DiaryService diaryService;
    private final GoalArchiveService goalArchiveService;
    private final WalletService walletService;

    // 记录查询只接受当前会话身份，不允许指定其他岛主
    @GetMapping("/diary")
    public ResponseEntity<Timeline<DiaryService.EntryVO>> diary(HttpServletRequest request,
            @RequestParam(required = false) DiaryEntry.Kind kind,
            @RequestParam(required = false) Long beforeAt,
            @RequestParam(required = false) Long beforeId) {
        IslandOwner owner = SessionSupport.requireOwner(request);

        return SessionSupport.view(owner, diaryService.page(owner.islandId(), kind, beforeAt, beforeId));
    }

    @GetMapping("/goal-archive")
    public ResponseEntity<Timeline<GoalArchiveService.TreeVO>> trees(HttpServletRequest request,
            @RequestParam(required = false) Long id, @RequestParam(required = false) Long beforeId) {
        IslandOwner owner = SessionSupport.requireOwner(request);

        return SessionSupport.view(owner, goalArchiveService.page(owner.islandId(), id, beforeId));
    }

    @GetMapping("/wallet")
    public ResponseEntity<Timeline<WalletService.ReceiptVO>> wallet(HttpServletRequest request,
            @RequestParam(required = false) Long beforeAt,
            @RequestParam(required = false) Long beforeId) {
        IslandOwner owner = SessionSupport.requireOwner(request);

        return SessionSupport.view(owner, walletService.page(owner.islandId(), beforeAt, beforeId));
    }
}
