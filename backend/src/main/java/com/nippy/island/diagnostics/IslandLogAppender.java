package com.nippy.island.diagnostics;

import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.classic.spi.IThrowableProxy;
import ch.qos.logback.classic.spi.ThrowableProxy;
import ch.qos.logback.core.UnsynchronizedAppenderBase;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Map;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.atomic.AtomicLong;

// 在 Spring 容器准备完成前即可收集启动日志，业务线程只复制安全字段
public class IslandLogAppender extends UnsynchronizedAppenderBase<ILoggingEvent> {

    private static final ZoneId ZONE = ZoneId.of("Asia/Shanghai");
    private static final String REQUEST_LOGGER = "com.nippy.island.web.RequestLogFilter";
    private static final int CAPACITY = 4096;

    static final String WRITER = "island-log-writer";
    static final ArrayBlockingQueue<IslandLogEntity> PENDING = new ArrayBlockingQueue<>(CAPACITY);
    static final AtomicLong OVERFLOW = new AtomicLong();

    @Override
    protected void append(ILoggingEvent event) {
        //1、忽略写表本身触发的框架日志。写入器自己的退避告警只入队，不会同步访问数据库
        if (WRITER.equals(Thread.currentThread().getName())
                && !IslandLogWriter.class.getName().equals(event.getLoggerName())) {
            return;
        }

        //2、不把原始事件、参数、请求对象或异常引用放入队列
        IslandLogEntity row = snapshot(event);
        if (!PENDING.offer(row) && OVERFLOW.incrementAndGet() == 1) {
            System.err.println("小岛日志缓冲已满，超出容量的事件暂时只保留在控制台");
        }
    }

    private static IslandLogEntity snapshot(ILoggingEvent event) {
        IslandLogEntity row = new IslandLogEntity();
        boolean request = REQUEST_LOGGER.equals(event.getLoggerName());
        row.setLoggedAt(LocalDateTime.ofInstant(event.getInstant(), ZONE));
        row.setEventKind(request ? "REQUEST" : "APP");
        row.setLogLevel(event.getLevel().toString());
        row.setLoggerName(limit(event.getLoggerName(), 180));
        row.setMessage(request ? "小岛请求完成" : summary(event));

        //3、只读取过滤器写入的白名单字段，不序列化完整 MDC
        Map<String, String> context = event.getMDCPropertyMap();
        row.setRequestId(context.get("requestId"));
        row.setAccountKey(context.get("account"));
        row.setHttpMethod(context.get("method"));
        row.setRoute(context.get("route"));
        row.setActionType(context.get("action"));
        row.setErrorCode(context.get("errorCode"));
        row.setErrorType(limit(context.get("errorType"), 160));
        row.setStackTrace(context.get("trace"));
        if (context.containsKey("status")) {
            row.setHttpStatus(Integer.valueOf(context.get("status")));
            row.setElapsedMs(Long.valueOf(context.get("elapsedMs")));
        }
        if (context.containsKey("revision")) {
            row.setRevision(Long.valueOf(context.get("revision")));
        }

        IThrowableProxy failure = event.getThrowableProxy();
        if (failure != null) {
            row.setErrorType(limit(failure.getClassName(), 160));
            if (failure instanceof ThrowableProxy proxy) {
                row.setStackTrace(SafeTrace.of(proxy.getThrowable()));
            }
        }

        return row;
    }

    // 应用日志只渲染已知安全的类型参数。框架动态消息可能包含 URL、SQL 和请求正文
    private static String summary(ILoggingEvent event) {
        String template = event.getMessage();
        if (template == null) {
            return "运行事件";
        }
        if (IslandLogWriter.class.getName().equals(event.getLoggerName())
                || template.equals("今日相册留念暂未完成，类型={}") || template.equals("清理背景音乐文件失败，异常类型={}")
                || template.equals("小岛存档读写失败，异常类型={}") || template.equals("读写背景音乐失败，异常类型={}")) {
            return limit(event.getFormattedMessage(), 512);
        }
        if (template.startsWith("Starting IslandApplication ")) {
            return "启动小岛应用";
        }
        if (template.startsWith("Started IslandApplication in ")) {
            return "小岛应用已启动";
        }
        if (template.startsWith("No active profile set")) {
            return "使用默认运行配置";
        }
        if (event.getLoggerName().startsWith("com.zaxxer.hikari.")) {
            if (template.endsWith(" - Starting...")) {
                return "连接池正在启动";
            }
            if (template.endsWith(" - Start completed.")) {
                return "连接池启动完成";
            }
            if (template.contains(" - Added connection ")) {
                return "连接池新增连接";
            }
            return "连接池运行事件，已隐藏连接详情";
        }
        if (template.startsWith("Tomcat initialized with port") || template.startsWith("Tomcat started on port")
                || template.startsWith("Starting service [Tomcat]")
                || template.startsWith("Starting Servlet engine") || template.startsWith("Initializing Spring ")
                || template.startsWith("Root WebApplicationContext: initialization completed")
                || template.startsWith("Initializing Servlet ") || template.startsWith("Completed initialization in ")
                || template.startsWith("Adding welcome page")
                || template.startsWith("Register ApplicationContext")) {
            return limit(template.split("[\\r\\n]", 2)[0], 512);
        }

        return "组件运行事件，已隐藏动态内容";
    }

    private static String limit(String value, int maximum) {
        return value == null || value.length() <= maximum ? value : value.substring(0, maximum);
    }
}
