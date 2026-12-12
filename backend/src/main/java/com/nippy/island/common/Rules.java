package com.nippy.island.common;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public final class Rules {

    private Rules() {
    }

    public static void require(boolean valid, String message) {
        if (!valid) {
            throw invalid(message);
        }
    }

    public static ResponseStatusException invalid(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    public static ResponseStatusException conflict() {
        return new ResponseStatusException(HttpStatus.CONFLICT, "小岛有新变化，请刷新后重试");
    }
}
