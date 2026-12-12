package com.nippy.island.music;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nippy.island.common.Rules;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.IntStream;

@Service
@Slf4j
public class MusicService {

    private static final long MAX_BYTES = 12L * 1024 * 1024;
    private static final String CURRENT = "current.json";

    // 单实例按小岛分组加锁，避免并发替换或删除时读到错误的音频
    private final Object[] locks = IntStream.range(0, 32).mapToObj(i -> new Object()).toArray();
    private final ObjectMapper mapper;
    private final Path root;

    public MusicService(ObjectMapper mapper, @Value("${MUSIC_DIR:./data/music}") String directory) {
        this.mapper = mapper;
        this.root = Path.of(directory).toAbsolutePath().normalize();
    }

    public record AudioStream(
            // 已打开的私有音频流，交给响应层关闭
            InputStream input,
            // 已校验的音频格式
            String contentType,
            // 音频字节数
            long size
    ) {
    }

    public MusicVO current(String islandId) throws IOException {
        synchronized (lock(islandId)) {
            return read(directory(islandId));
        }
    }

    public MusicVO upload(String islandId, MultipartFile file, String version) throws IOException {
        //1、限制文件大小，原文件名只用于展示
        Rules.require(file != null && !file.isEmpty(), "请选择一首音乐");
        Rules.require(file.getSize() <= MAX_BYTES, "音乐不能超过 12 MB");
        String name = MusicValidator.displayName(file.getOriginalFilename());

        synchronized (lock(islandId)) {
            Path directory = directory(islandId);
            MusicVO current = read(directory);
            verify(current, version == null || version.isBlank() ? null : version);

            //2、新歌写入独立文件，校验成功后再原子切换曲目
            Files.createDirectories(directory);
            MusicVO next = new MusicVO(name, file.getSize(), true, current.volume(), UUID.randomUUID().toString());
            Path candidate = audio(directory, next);
            try {
                file.transferTo(candidate);
                Rules.require(Files.size(candidate) == next.size(), "上传未完成，请重试");
                MusicValidator.validate(candidate, name, next.size());
                save(directory, next);
            } catch (IOException | RuntimeException ex) {
                cleanup(candidate);
                throw ex;
            }

            //3、切换成功后清理旧歌，不影响已经打开的播放流
            if (current.version() != null) {
                cleanup(audio(directory, current));
            }

            return next;
        }
    }

    public MusicVO update(String islandId, MusicSettingsDTO settings) throws IOException {
        Rules.require(settings.enabled() != null, "请选择是否开启音乐");
        Rules.require(settings.volume() != null && settings.volume() >= 0 && settings.volume() <= 100,
                "音量应在 0 到 100 之间");

        synchronized (lock(islandId)) {
            Path directory = directory(islandId);
            MusicVO current = existing(directory, settings.version());
            MusicVO next = new MusicVO(current.name(), current.size(), settings.enabled(), settings.volume(),
                    current.version());
            save(directory, next);

            return next;
        }
    }

    public MusicVO delete(String islandId, String version) throws IOException {
        synchronized (lock(islandId)) {
            Path directory = directory(islandId);
            MusicVO current = existing(directory, version);
            Files.delete(directory.resolve(CURRENT));
            cleanup(audio(directory, current));

            return MusicVO.EMPTY;
        }
    }

    public AudioStream open(String islandId, String version) throws IOException {
        synchronized (lock(islandId)) {
            Path directory = directory(islandId);
            MusicVO current = existing(directory, version);
            String type = MusicValidator.isWave(current.name()) ? "audio/wav" : "audio/mpeg";

            return new AudioStream(Files.newInputStream(audio(directory, current), LinkOption.NOFOLLOW_LINKS),
                    type, current.size());
        }
    }

    private Object lock(String islandId) {
        return locks[Math.floorMod(islandId.hashCode(), locks.length)];
    }

    private Path directory(String islandId) {
        // 仅允许会话中的小岛标识，包含注册时转入的游客小岛
        Rules.require(islandId.matches("[a-zA-Z0-9_-]{1,64}"), "无法识别当前小岛");

        return root.resolve(islandId);
    }

    private Path audio(Path directory, MusicVO track) {
        return directory.resolve(UUID.fromString(track.version()) + ".audio");
    }

    private MusicVO existing(Path directory, String version) throws IOException {
        MusicVO current = read(directory);
        verify(current, version);
        Rules.require(current.version() != null, "请先上传音乐");

        return current;
    }

    private void verify(MusicVO current, String version) {
        if (!Objects.equals(current.version(), version)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "音乐已变化，请重新打开音乐设置");
        }
    }

    private MusicVO read(Path directory) throws IOException {
        Path file = directory.resolve(CURRENT);

        return Files.notExists(file) ? MusicVO.EMPTY : mapper.readValue(file.toFile(), MusicVO.class);
    }

    private void save(Path directory, MusicVO track) throws IOException {
        Path temporary = Files.createTempFile(directory, "settings-", ".tmp");
        try {
            mapper.writeValue(temporary.toFile(), track);
            Files.move(temporary, directory.resolve(CURRENT), StandardCopyOption.ATOMIC_MOVE,
                    StandardCopyOption.REPLACE_EXISTING);
        } finally {
            cleanup(temporary);
        }
    }

    private void cleanup(Path file) {
        try {
            Files.deleteIfExists(file);
        } catch (IOException ex) {
            log.warn("清理背景音乐文件失败，异常类型={}", ex.getClass().getSimpleName());
        }
    }
}
