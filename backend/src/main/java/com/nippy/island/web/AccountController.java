package com.nippy.island.web;

import com.nippy.island.account.AccountDTO;
import com.nippy.island.account.AccountService;
import com.nippy.island.account.IslandOwner;
import com.nippy.island.account.LoginLimiter;
import com.nippy.island.home.IslandService;
import com.nippy.island.home.IslandVO;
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

    private final IslandService islandService;
    private final AccountService accountService;
    private final LoginLimiter loginLimiter;
    private final HarborService harborService;

    // 注册时由用户选择是否保留游客进度
    @PostMapping("/register")
    public ResponseEntity<IslandVO> register(HttpServletRequest request, @RequestHeader(SessionSupport.CONTEXT_HEADER) String context,
                                             @RequestBody AccountDTO input) {
        prepareLogin(request, context);
        IslandOwner owner = accountService.register(input, input.isImportGuest() ? SessionSupport.guestId(request) : null);

        return startSession(request, owner);
    }

    // 登录已有账号时不合并游客进度
    @PostMapping("/login")
    public ResponseEntity<IslandVO> login(HttpServletRequest request, @RequestHeader(SessionSupport.CONTEXT_HEADER) String context,
                                          @RequestBody AccountDTO input) {
        prepareLogin(request, context);
        IslandOwner owner = accountService.login(input);

        return startSession(request, owner);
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

    private void prepareLogin(HttpServletRequest request, String context) {
        if (SessionSupport.checkContext(request, context) != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "请先退出当前账号");
        }

        loginLimiter.check(request.getRemoteAddr());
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
