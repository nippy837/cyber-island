package com.nippy.island.web;

import com.nippy.island.account.IslandOwner;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.server.ResponseStatusException;

import java.util.Locale;
import java.util.regex.Pattern;

final class SessionSupport {

    private static final Pattern GUEST_ID = Pattern.compile(
            "[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}");

    // 旧游客凭据仅用于检查可转入的存档版本和注册转入
    private static final String GUEST_HEADER = "X-Island-Id";

    // 防止已切换账号的旧页面提交操作，不作为登录凭据使用
    static final String CONTEXT_HEADER = "X-Island-Context";
    private static final String GUEST_CONTEXT = "guest";
    static final String OWNER_KEY = "islandOwner";

    private SessionSupport() {
    }

    static Object attribute(HttpSession session, String key) {
        try {
            return session == null ? null : session.getAttribute(key);
        } catch (IllegalStateException expired) {
            // 同浏览器另一窗口在本次请求等待期间已完成登录或退出。
            throw new ResponseStatusException(HttpStatus.CONFLICT, "登录状态已变化，已重新载入小岛");
        }
    }

    static IslandOwner currentOwner(HttpServletRequest request) {
        IslandOwner owner = (IslandOwner) attribute(request.getSession(false), OWNER_KEY);
        RequestLogFilter.account(owner);

        return owner;
    }

    static IslandOwner requireOwner(HttpServletRequest request) {
        IslandOwner owner = currentOwner(request);

        if (owner == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "请先登录自己的小岛");
        }

        verifyContext(owner.context(), request.getHeader(CONTEXT_HEADER));

        return owner;
    }

    static IslandOwner checkContext(HttpServletRequest request, String context) {
        IslandOwner owner = currentOwner(request);
        verifyContext(owner == null ? GUEST_CONTEXT : owner.context(), context);

        return owner;
    }

    static void verifyContext(String expected, String actual) {
        if (!expected.equals(actual)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "登录状态已变化，已重新载入小岛");
        }
    }

    static String guestId(HttpServletRequest request) {
        String value = request.getHeader(GUEST_HEADER);
        String id = value == null ? "" : value.toLowerCase(Locale.ROOT);

        return GUEST_ID.matcher(id).matches() ? id : null;
    }

    static <T> ResponseEntity<T> view(IslandOwner owner, T result) {
        ResponseEntity.BodyBuilder response = ResponseEntity.ok().cacheControl(CacheControl.noStore());

        if (owner == null) {
            return response.header(CONTEXT_HEADER, GUEST_CONTEXT).body(result);
        }

        return response.header("X-Island-Account", owner.username())
                .header(CONTEXT_HEADER, owner.context())
                .body(result);
    }
}
