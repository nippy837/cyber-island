package com.nippy.island;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessException;
import org.springframework.http.CacheControl;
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

import static org.springframework.http.HttpStatus.BAD_REQUEST;

@Slf4j
@RestController
@RequestMapping("/api/island")
@RequiredArgsConstructor
public class IslandController {

    // 浏览器生成的随机 UUID v4，作为存档凭据，不写入日志
    private static final Pattern ISLAND_ID = Pattern.compile(
            "[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}");

    private final IslandService islandService;

    public record ErrorVO(
            // 可以直接展示给岛主的错误提示
            String message
    ) {
    }

    // 按当前浏览器标识加载小岛，禁止共享缓存复用存档
    @GetMapping
    public ResponseEntity<IslandVO> get(@RequestHeader("X-Island-Id") String islandId) {
        IslandVO island = islandService.getIsland(validateId(islandId));

        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(island);
    }

    // 根据请求头中的标识和操作入参更新当前小岛
    @PostMapping("/action")
    public IslandVO apply(@RequestHeader("X-Island-Id") String islandId, @RequestBody IslandActionDTO action) {
        //1、校验存档凭据，岛名与凭据均不进入日志
        String id = validateId(islandId);
        long start = System.nanoTime();

        //2、只在操作成功后记录类型、存档版本和耗时
        IslandVO result = islandService.apply(id, action);
        long costMillis = (System.nanoTime() - start) / 1_000_000L;
        log.info("小岛操作完成，type={}，revision={}，costMillis={}", action.type(), result.revision(), costMillis);

        return result;
    }

    private String validateId(String islandId) {
        String id = islandId.toLowerCase(Locale.ROOT);

        if (!ISLAND_ID.matcher(id).matches()) {
            throw new ResponseStatusException(BAD_REQUEST, "小岛标识无效，请刷新页面");
        }

        return id;
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ErrorVO> businessError(ResponseStatusException ex) {
        return ResponseEntity.status(ex.getStatusCode()).body(new ErrorVO(ex.getReason()));
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MissingRequestHeaderException.class})
    public ResponseEntity<ErrorVO> invalidRequest() {
        return ResponseEntity.badRequest().body(new ErrorVO("请求内容有误，请刷新后重试"));
    }

    @ExceptionHandler(DataAccessException.class)
    public ResponseEntity<ErrorVO> storageError(DataAccessException ex) {
        log.error("小岛存档读写失败，异常类型={}", ex.getMostSpecificCause().getClass().getSimpleName());

        return ResponseEntity.internalServerError().body(new ErrorVO("暂时无法访问存档，请稍后重试"));
    }
}
