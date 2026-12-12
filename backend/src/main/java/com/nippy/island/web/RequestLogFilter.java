package com.nippy.island.web;

import com.nippy.island.account.IslandOwner;
import com.nippy.island.diagnostics.SafeTrace;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.slf4j.MDC;
import org.slf4j.event.Level;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.DispatcherServlet;
import org.springframework.web.servlet.HandlerMapping;

import java.io.IOException;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

@Slf4j
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class RequestLogFilter extends OncePerRequestFilter {

    private static final String PENDING = RequestLogFilter.class.getName() + ".pending";
    private static final Set<String> METHODS = Set.of("GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS");

    // 异步请求在最终分派时结算，跨线程只传递脱敏后的诊断字段
    private record Pending(
            // 本次请求首次进入时的单调时钟读数
            long started,
            // 首次分派记录的诊断字段
            Map<String, String> context
    ) {
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getServletPath();
        if (path.isEmpty()) {
            path = request.getRequestURI().substring(request.getContextPath().length());
        }

        return !path.equals("/api") && !path.startsWith("/api/");
    }

    @Override
    protected boolean shouldNotFilterAsyncDispatch() {
        return false;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        Map<String, String> previous = MDC.getCopyOfContextMap();
        Pending pending = (Pending) request.getAttribute(PENDING);
        long started = pending == null ? System.nanoTime() : pending.started();
        Throwable failure = null;

        try {
            //1、由服务端生成编号，不信任客户端传入的跟踪头、路径和查询串
            if (pending == null) {
                MDC.clear();
                MDC.put("requestId", UUID.randomUUID().toString());
                MDC.put("method", METHODS.contains(request.getMethod()) ? request.getMethod() : "OTHER");
                response.setHeader("X-Request-Id", MDC.get("requestId"));
            } else {
                MDC.setContextMap(pending.context());
            }
            chain.doFilter(request, response);
        } catch (IOException | ServletException | RuntimeException | Error ex) {
            failure = ex;
            throw ex;
        } finally {
            //2、正常返回、业务拒绝和未处理异常共用一条请求日志
            try {
                if (failure == null && isAsyncStarted(request)) {
                    request.setAttribute(PENDING, new Pending(started, MDC.getCopyOfContextMap()));
                } else {
                    finish(request, response.getStatus(), started, failure);
                }
            } finally {
                //3、容器线程会复用，避免把上一位岛主的信息带到下一次请求
                if (previous == null) {
                    MDC.clear();
                } else {
                    MDC.setContextMap(previous);
                }
            }
        }
    }

    static void account(IslandOwner owner) {
        if (owner != null) {
            MDC.put("account", SafeTrace.account(owner.islandId()));
        }
    }

    // 仅记录反序列化成功的操作枚举和非负版本，不读取请求正文
    static void action(Enum<?> operation, Long revision) {
        if (operation != null) {
            MDC.put("action", operation.name());
        }
        revision(revision);
    }

    static void revision(Long value) {
        if (value != null && value >= 0) {
            MDC.put("revision", value.toString());
        }
    }

    private void finish(HttpServletRequest request, int status, long started, Throwable failure) {
        Object pattern = request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE);
        String route = pattern instanceof String path && path.startsWith("/api/") ? path : "/api/unknown";
        if (failure != null) {
            status = HttpStatus.INTERNAL_SERVER_ERROR.value();
        } else if (request.getAttribute(DispatcherServlet.EXCEPTION_ATTRIBUTE) instanceof Throwable handled) {
            failure = handled;
        }

        long elapsed = TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - started);
        MDC.put("route", route);
        MDC.put("status", Integer.toString(status));
        MDC.put("elapsedMs", Long.toString(elapsed));
        if (status >= 400) {
            // 登录冲突时可能仍有旧会话，不能把失败的尝试归到旧账号
            if ("/api/island/login".equals(route) || "/api/island/register".equals(route)) {
                MDC.remove("account");
            }
            HttpStatus reason = HttpStatus.resolve(status);
            MDC.put("errorCode", reason == null ? "HTTP_ERROR" : reason.name());
        }
        if (failure != null) {
            MDC.put("errorType", failure.getClass().getSimpleName());
            MDC.put("trace", SafeTrace.of(failure));
        }

        Level level = status >= 500 ? Level.ERROR : status >= 400 ? Level.WARN : Level.INFO;
        log.atLevel(level).log("小岛请求完成，requestId={}，method={}，route={}，status={}，"
                        + "action={}，revision={}，elapsedMs={}，errorType={}",
                MDC.get("requestId"), MDC.get("method"), route, status, MDC.get("action"), MDC.get("revision"),
                elapsed, MDC.get("errorType"));
    }
}
