package com.nippy.island.diagnostics;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

@Getter
@Setter
@TableName("cyber_island_log")
public class IslandLogEntity {

    // 同一事件重试沿用原编号
    @TableId(type = IdType.ASSIGN_ID)
    private Long id;

    // 日志产生时间，北京时间
    private LocalDateTime loggedAt;

    // 请求或应用运行事件
    private String eventKind;

    // 日志级别
    private String logLevel;

    // 产生日志的组件
    private String loggerName;

    // 过滤敏感信息的事件摘要
    private String message;

    // 请求追踪号
    private String requestId;

    // 已认证岛屿的脱敏标识
    private String accountKey;

    // 请求方法
    private String httpMethod;

    // 服务端匹配的路由模板
    private String route;

    // 操作枚举名
    private String actionType;

    // 当前操作涉及的存档版本
    private Long revision;

    // HTTP 响应状态
    private Integer httpStatus;

    // 请求处理耗时，毫秒
    private Long elapsedMs;

    // 固定错误码
    private String errorCode;

    // 异常类型
    private String errorType;

    // 去掉异常消息的调用位置
    private String stackTrace;
}
