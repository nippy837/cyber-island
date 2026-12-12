package com.nippy.island.web;

import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MissingRequestHeaderException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice
@Slf4j
public class ApiErrors {

    public record ErrorVO(
            // 可以直接展示给岛主的错误提示
            String message
    ) {
    }

    @ExceptionHandler(DuplicateKeyException.class)
    public ResponseEntity<ErrorVO> conflict() {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(new ErrorVO("小岛有新变化，请刷新后重试"));
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ErrorVO> businessError(ResponseStatusException ex) {
        return ResponseEntity.status(ex.getStatusCode()).body(new ErrorVO(ex.getReason()));
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MissingRequestHeaderException.class,
            MissingServletRequestParameterException.class, MethodArgumentTypeMismatchException.class})
    public ResponseEntity<ErrorVO> invalidRequest() {
        return ResponseEntity.badRequest().body(new ErrorVO("请求内容有误，请刷新小岛后重试"));
    }

    @ExceptionHandler(DataAccessException.class)
    public ResponseEntity<ErrorVO> storageError(DataAccessException ex) {
        log.error("小岛存档读写失败，异常类型={}", ex.getMostSpecificCause().getClass().getSimpleName());

        return ResponseEntity.internalServerError().body(new ErrorVO("暂时无法访问存档，请稍后重试"));
    }
}
