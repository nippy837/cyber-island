package com.nippy.island;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.Map;

@Component
public class LoginLimiter {

    // 单实例按来源限制每分钟注册与登录的总次数
    private static final int ATTEMPTS_PER_MINUTE = 15;

    private final Map<String, Integer> attempts = new HashMap<>();
    private long minute;

    public synchronized void check(String address) {
        //1、仅保留当前分钟的计数
        long current = System.currentTimeMillis() / 60_000L;
        if (current != minute) {
            attempts.clear();
            minute = current;
        }

        //2、在执行密码计算前拦截过于频繁的请求
        if (attempts.merge(address, 1, Integer::sum) > ATTEMPTS_PER_MINUTE) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "操作太频繁，请一分钟后再试");
        }
    }
}
