package com.nippy.island.diagnostics;

import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;

import static com.nippy.island.diagnostics.IslandLogAppender.OVERFLOW;
import static com.nippy.island.diagnostics.IslandLogAppender.PENDING;
import static com.nippy.island.diagnostics.IslandLogAppender.WRITER;

@Slf4j
@Component
@RequiredArgsConstructor
public class IslandLogWriter {

    private static final int BATCH_SIZE = 64;
    private static final int MAX_RETRY_SECONDS = 15;
    private static final int STOP_TIMEOUT_MS = 3000;

    private final IslandLogMapper mapper;
    private final TransactionTemplate transactions;
    private volatile boolean closing;
    private Thread worker;

    // 连接池由应用正常初始化，准备完成后再消费已缓存的启动事件
    @EventListener(ApplicationReadyEvent.class)
    public void start() {
        worker = Thread.ofPlatform().name(WRITER).daemon().start(this::write);
    }

    private void write() {
        List<IslandLogEntity> batch = new ArrayList<>(BATCH_SIZE);
        int waitSeconds = 1;
        while (!closing || !PENDING.isEmpty() || !batch.isEmpty()) {
            try {
                //1、单线程顺序处理，最多占用一个连接。失败时保留原批次
                if (batch.isEmpty()) {
                    IslandLogEntity first = PENDING.poll(200, TimeUnit.MILLISECONDS);
                    if (first == null) {
                        continue;
                    }
                    batch.add(first);
                    PENDING.drainTo(batch, BATCH_SIZE - 1);
                }

                //2、独立于业务事务，游戏操作回滚后仍能定位到当次请求
                transactions.executeWithoutResult(status -> batch.forEach(this::insert));
                batch.clear();
                waitSeconds = 1;
                long skipped = OVERFLOW.getAndSet(0);
                if (skipped > 0) {
                    log.warn("日志写入已恢复，缓冲区满时仅发送到控制台的事件数={}", skipped);
                }
            } catch (InterruptedException exception) {
                Thread.currentThread().interrupt();
                break;
            } catch (RuntimeException exception) {
                //3、数据库异常只向控制台报告类型，退避后重试
                log.warn("小岛日志入库失败，类型={}，{} 秒后重试", exception.getClass().getSimpleName(), waitSeconds);
                if (closing || !pause(waitSeconds)) {
                    break;
                }
                waitSeconds = Math.min(MAX_RETRY_SECONDS, waitSeconds * 2);
            }
        }
        if (!batch.isEmpty() || !PENDING.isEmpty()) {
            log.warn("关闭时仍有 {} 条日志仅保留在控制台", batch.size() + PENDING.size());
        }
    }

    private void insert(IslandLogEntity row) {
        try {
            mapper.insert(row);
        } catch (DuplicateKeyException ignored) {
            // 上次提交成功但连接中断时，重试原主键不会重复写入
        }
    }

    private boolean pause(int seconds) {
        try {
            TimeUnit.SECONDS.sleep(seconds);
            return true;
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            return false;
        }
    }

    @PreDestroy
    public void stop() throws InterruptedException {
        if (worker == null) {
            return;
        }
        closing = true;
        worker.join(STOP_TIMEOUT_MS);
        if (worker.isAlive()) {
            worker.interrupt();
        }
    }
}
