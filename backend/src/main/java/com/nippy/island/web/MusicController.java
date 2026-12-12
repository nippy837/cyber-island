package com.nippy.island.web;

import com.nippy.island.account.IslandOwner;
import com.nippy.island.common.Rules;
import com.nippy.island.music.MusicService;
import com.nippy.island.music.MusicSettingsDTO;
import com.nippy.island.music.MusicVO;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.multipart.MultipartHttpServletRequest;

import java.io.IOException;
import java.io.InputStream;

@RestController
@RequestMapping("/api/island/music")
@RequiredArgsConstructor
@Slf4j
public class MusicController {

    private final MusicService musicService;

    @GetMapping
    public ResponseEntity<MusicVO> current(HttpServletRequest request) throws IOException {
        IslandOwner owner = SessionSupport.requireOwner(request);

        return SessionSupport.view(owner, musicService.current(owner.islandId()));
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<MusicVO> upload(MultipartHttpServletRequest request) throws IOException {
        //1、先校验登录账号和页面上下文，再解析文件
        IslandOwner owner = SessionSupport.requireOwner(request);
        Rules.require(request.getMultiFileMap().size() == 1 && request.getFiles("file").size() == 1,
                "每次请选择一首音乐");

        //2、返回实际启用的曲目信息
        MusicVO track = musicService.upload(owner.islandId(), request.getFile("file"), request.getParameter("version"));

        return SessionSupport.view(owner, track);
    }

    @PostMapping
    public ResponseEntity<MusicVO> update(HttpServletRequest request, @RequestBody MusicSettingsDTO settings)
            throws IOException {
        IslandOwner owner = SessionSupport.requireOwner(request);

        return SessionSupport.view(owner, musicService.update(owner.islandId(), settings));
    }

    @DeleteMapping
    public ResponseEntity<MusicVO> delete(HttpServletRequest request, @RequestParam("version") String version)
            throws IOException {
        IslandOwner owner = SessionSupport.requireOwner(request);

        return SessionSupport.view(owner, musicService.delete(owner.islandId(), version));
    }

    @GetMapping("/content")
    public void content(HttpServletRequest request, HttpServletResponse response,
                        @RequestParam("version") String version) throws IOException {
        IslandOwner owner = SessionSupport.requireOwner(request);
        MusicService.AudioStream stream = musicService.open(owner.islandId(), version);

        try (InputStream input = stream.input()) {
            response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
            response.setHeader(SessionSupport.CONTEXT_HEADER, owner.context());
            response.setHeader("X-Content-Type-Options", "nosniff");
            response.setContentType(stream.contentType());
            response.setContentLengthLong(stream.size());
            input.transferTo(response.getOutputStream());
        }
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<ApiErrors.ErrorVO> tooLarge() {
        return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE).body(new ApiErrors.ErrorVO("音乐不能超过 12 MB"));
    }

    @ExceptionHandler(MultipartException.class)
    public ResponseEntity<ApiErrors.ErrorVO> invalidUpload() {
        return ResponseEntity.badRequest().body(new ApiErrors.ErrorVO("无法读取文件，请重新选择音乐"));
    }

    @ExceptionHandler(IOException.class)
    public ResponseEntity<ApiErrors.ErrorVO> storageError(IOException ex) {
        log.error("读写背景音乐失败，异常类型={}", ex.getClass().getSimpleName());

        return ResponseEntity.internalServerError().body(new ApiErrors.ErrorVO("暂时无法访问音乐，请稍后再试"));
    }
}
