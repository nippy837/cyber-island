package com.nippy.island.web;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nippy.island.account.AccountDTO;
import com.nippy.island.account.AccountService;
import com.nippy.island.account.IslandOwner;
import com.nippy.island.account.LoginLimiter;
import com.nippy.island.home.IslandService;
import com.nippy.island.home.IslandVO;
import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.social.HarborService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/island")
@RequiredArgsConstructor
public class AccountController {

    private final ObjectMapper mapper;
    private final IslandService islandService;
    private final AccountService accountService;
    private final LoginLimiter loginLimiter;
    private final HarborService harborService;

    // 注册时自动保留当前试玩，旧游客存档仍由用户选择是否转入。
    @PostMapping("/register")
    public ResponseEntity<IslandVO> register(HttpServletRequest request, @RequestHeader(SessionSupport.CONTEXT_HEADER) String context,
                                             @RequestBody AccountDTO input) {
        return authenticate(request, context, input, true);
    }

    // 登录已有账号时不合并游客进度
    @PostMapping("/login")
    public ResponseEntity<IslandVO> login(HttpServletRequest request, @RequestHeader(SessionSupport.CONTEXT_HEADER) String context,
                                          @RequestBody AccountDTO input) {
        return authenticate(request, context, input, false);
    }

    // 注销当前会话，只返回固定预览
    @PostMapping("/logout")
    public ResponseEntity<IslandVO> logout(HttpServletRequest request, @RequestHeader(SessionSupport.CONTEXT_HEADER) String context) {
        IslandOwner owner = SessionSupport.checkContext(request, context);

        if (owner != null) {
            harborService.depart(owner);
            request.getSession(false).invalidate();
        }

        return SessionSupport.view(null, islandService.preview(SessionSupport.guestId(request)));
    }

    private ResponseEntity<IslandVO> authenticate(HttpServletRequest request, String context, AccountDTO input,
                                                   boolean register) {
        HttpSession session = request.getSession(false);
        // 与试玩操作共用会话锁，直到签发新会话。无会话时仅锁本次请求，不为登录尝试创建会话。
        synchronized (session == null ? request : session) {
            if (SessionSupport.checkContext(request, context) != null) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "请先退出当前账号");
            }
            IslandEntity trial = TrialController.current(session);
            if (trial != null) {
                TrialController.checkRevision(trial, input.getRevision());
            }
            if (register && (input.isKeepTrial() != (trial != null) || trial != null && input.isImportGuest())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "试玩进度已变化，请重新确认后注册");
            }

            loginLimiter.check(request.getRemoteAddr());
            if (!register) {
                return startSession(request, accountService.login(input));
            }
            String guestId = input.isImportGuest() ? SessionSupport.guestId(request) : null;
            IslandEntity snapshot = trial == null ? null : TrialController.copy(mapper, trial);
            IslandOwner owner = accountService.register(input, guestId, snapshot);
            if (trial != null) session.removeAttribute(TrialController.KEY);
            return startSession(request, owner);
        }
    }

    private ResponseEntity<IslandVO> startSession(HttpServletRequest request, IslandOwner owner) {
        //1、先确认存档可读取，再签发新会话
        IslandVO island = islandService.getIsland(owner.islandId());
        HttpSession previous = request.getSession(false);

        if (previous != null) {
            previous.invalidate();
        }

        //2、会话中只保存必要的账号信息
        request.getSession(true).setAttribute(SessionSupport.OWNER_KEY, owner);
        RequestLogFilter.account(owner);
        RequestLogFilter.revision(island.revision());

        return SessionSupport.view(owner, island);
    }
}
