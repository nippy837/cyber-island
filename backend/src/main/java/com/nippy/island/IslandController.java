package com.nippy.island;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessException;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MissingRequestHeaderException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.Locale;
import java.util.regex.Pattern;

@Slf4j
@RestController
@RequestMapping("/api/island")
@RequiredArgsConstructor
public class IslandController {

    private static final Pattern GUEST_ID = Pattern.compile(
            "[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}");

    // 旧游客凭据仅用于检查可转入的存档版本和注册转入
    private static final String GUEST_HEADER = "X-Island-Id";

    // 防止已切换账号的旧页面提交操作，不作为登录凭据使用
    private static final String CONTEXT_HEADER = "X-Island-Context";
    private static final String GUEST_CONTEXT = "guest";
    private static final String OWNER_KEY = "islandOwner";

    private final IslandService islandService;
    private final AccountService accountService;
    private final FriendService friendService;
    private final LoginLimiter loginLimiter;
    private final HarborService harborService;

    public record ErrorVO(
            // 可以直接展示给岛主的错误提示
            String message
    ) {
    }

    // 已登录时始终读取服务端会话绑定的小岛
    @GetMapping
    public ResponseEntity<IslandVO> get(HttpServletRequest request) {
        IslandOwner owner = currentOwner(request);

        if (owner == null) {
            return view(null, islandService.preview(guestId(request)));
        }

        return view(owner, islandService.getIsland(owner.islandId()));
    }

    // 注册时由用户选择是否保留游客进度
    @PostMapping("/register")
    public ResponseEntity<IslandVO> register(HttpServletRequest request, @RequestHeader(CONTEXT_HEADER) String context,
                                             @RequestBody AccountDTO input) {
        prepareLogin(request, context);
        IslandOwner owner = accountService.register(input, input.isImportGuest() ? guestId(request) : null);

        return startSession(request, owner);
    }

    // 登录已有账号时不合并游客进度
    @PostMapping("/login")
    public ResponseEntity<IslandVO> login(HttpServletRequest request, @RequestHeader(CONTEXT_HEADER) String context,
                                          @RequestBody AccountDTO input) {
        prepareLogin(request, context);
        IslandOwner owner = accountService.login(input);

        return startSession(request, owner);
    }

    // 注销当前会话，只返回固定预览
    @PostMapping("/logout")
    public ResponseEntity<IslandVO> logout(HttpServletRequest request, @RequestHeader(CONTEXT_HEADER) String context) {
        IslandOwner owner = checkContext(request, context);

        if (owner != null) {
            harborService.depart(owner);
            request.getSession(false).invalidate();
        }

        return view(null, islandService.preview(guestId(request)));
    }

    // 打开好友列表时读取最新申请和已确认好友
    @GetMapping("/friends")
    public ResponseEntity<FriendListVO> friends(HttpServletRequest request) {
        IslandOwner owner = requireOwner(request);

        return view(owner, friendService.list(owner.username()));
    }

    // 无需帆船即可管理好友，不允许游客和旧会话操作
    @PostMapping("/friends")
    public ResponseEntity<FriendListVO> updateFriends(HttpServletRequest request, @RequestBody FriendDTO input) {
        IslandOwner owner = requireOwner(request);

        if (input.type() == FriendDTO.Type.ADD) {
            loginLimiter.check("friend:" + owner.islandId());
        }

        return view(owner, friendService.apply(owner.username(), input));
    }

    // 每次出发都核验出航条件和当前好友关系
    @PostMapping("/visit")
    public ResponseEntity<VisitVO> visit(HttpServletRequest request, @RequestBody VisitDTO input) {
        IslandOwner owner = requireOwner(request);
        VisitVO result = harborService.arrive(owner, input);
        harborService.dock(owner, result.destination().username());

        return view(owner, result);
    }

    // 互动只接受好友昵称和明确的动作，不接受对方存档
    @PostMapping("/interact")
    public ResponseEntity<VisitVO> interact(HttpServletRequest request, @RequestBody HarborService.Interaction input) {
        IslandOwner owner = requireOwner(request);
        VisitVO result = harborService.interact(owner, input);
        log.info("好友互动完成，type={}，revision={}", input.type(), result.home().revision());

        return view(owner, result);
    }

    // 仅同步同岛角色和公共景色
    @PostMapping("/harbor")
    public ResponseEntity<HarborService.Harbor> harbor(HttpServletRequest request, @RequestBody HarborService.Pulse input) {
        IslandOwner owner = requireOwner(request);
        return view(owner, harborService.sync(owner, input));
    }

    // 岛主生活、装饰、钓鱼和探索操作共用小岛版本
    @PostMapping("/life")
    public ResponseEntity<IslandVO> life(HttpServletRequest request, @RequestBody LifeDTO input) {
        IslandOwner owner = requireOwner(request);
        long start = System.nanoTime();
        IslandVO result = islandService.life(owner.islandId(), input);
        long costMillis = (System.nanoTime() - start) / 1_000_000L;
        log.info("岛上生活操作完成，type={}，revision={}，costMillis={}", input.type(), result.revision(), costMillis);

        return view(owner, result);
    }

    @PostMapping("/action")
    public ResponseEntity<IslandVO> apply(HttpServletRequest request, @RequestBody IslandActionDTO action) {
        //1、只允许登录用户操作自己的小岛
        IslandOwner owner = requireOwner(request);
        long start = System.nanoTime();

        //2、日志不记录账号、密码、会话或存档凭据
        IslandVO result = islandService.apply(owner.islandId(), action);
        long costMillis = (System.nanoTime() - start) / 1_000_000L;
        log.info("小岛操作完成，type={}，revision={}，costMillis={}", action.type(), result.revision(), costMillis);

        return view(owner, result);
    }

    private void prepareLogin(HttpServletRequest request, String context) {
        if (checkContext(request, context) != null) {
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
        request.getSession(true).setAttribute(OWNER_KEY, owner);

        return view(owner, island);
    }

    private IslandOwner currentOwner(HttpServletRequest request) {
        HttpSession session = request.getSession(false);

        return session == null ? null : (IslandOwner) session.getAttribute(OWNER_KEY);
    }

    private IslandOwner requireOwner(HttpServletRequest request) {
        IslandOwner owner = currentOwner(request);

        if (owner == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "请先登录自己的小岛");
        }

        verifyContext(owner.context(), request.getHeader(CONTEXT_HEADER));

        return owner;
    }

    private IslandOwner checkContext(HttpServletRequest request, String context) {
        IslandOwner owner = currentOwner(request);
        verifyContext(owner == null ? GUEST_CONTEXT : owner.context(), context);

        return owner;
    }

    private void verifyContext(String expected, String actual) {
        if (!expected.equals(actual)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "登录状态已变化，已重新载入小岛");
        }
    }

    private String guestId(HttpServletRequest request) {
        String value = request.getHeader(GUEST_HEADER);
        String id = value == null ? "" : value.toLowerCase(Locale.ROOT);

        return GUEST_ID.matcher(id).matches() ? id : null;
    }

    private <T> ResponseEntity<T> view(IslandOwner owner, T result) {
        ResponseEntity.BodyBuilder response = ResponseEntity.ok().cacheControl(CacheControl.noStore());

        if (owner == null) {
            return response.header(CONTEXT_HEADER, GUEST_CONTEXT).body(result);
        }

        return response.header("X-Island-Account", owner.username())
                .header(CONTEXT_HEADER, owner.context())
                .body(result);
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ErrorVO> businessError(ResponseStatusException ex) {
        return ResponseEntity.status(ex.getStatusCode()).body(new ErrorVO(ex.getReason()));
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MissingRequestHeaderException.class})
    public ResponseEntity<ErrorVO> invalidRequest() {
        return ResponseEntity.badRequest().body(new ErrorVO("请求内容有误，请刷新小岛后重试"));
    }

    @ExceptionHandler(DataAccessException.class)
    public ResponseEntity<ErrorVO> storageError(DataAccessException ex) {
        log.error("小岛存档读写失败，异常类型={}", ex.getMostSpecificCause().getClass().getSimpleName());

        return ResponseEntity.internalServerError().body(new ErrorVO("暂时无法访问存档，请稍后重试"));
    }
}
