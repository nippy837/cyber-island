package com.nippy.island.music;

import com.nippy.island.common.Rules;

import java.io.BufferedInputStream;
import java.io.DataInputStream;
import java.io.EOFException;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Locale;

final class MusicValidator {

    private static final String INVALID_AUDIO = "音乐文件不完整或格式不支持，请选择 MP3 或 PCM WAV";
    private static final int[] MPEG_1_RATES = {0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320};
    private static final int[] MPEG_2_RATES = {0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160};
    private static final int[] SAMPLE_RATES = {44100, 48000, 32000};

    private MusicValidator() {
    }

    static String displayName(String originalName) {
        Rules.require(originalName != null, INVALID_AUDIO);

        int start = Math.max(originalName.lastIndexOf('/'), originalName.lastIndexOf('\\')) + 1;
        String name = originalName.substring(start).replaceAll("[\\p{Cc}\\p{Cf}]", "").strip();
        String lower = name.toLowerCase(Locale.ROOT);

        Rules.require(name.length() > 4 && (lower.endsWith(".mp3") || lower.endsWith(".wav")), INVALID_AUDIO);
        Rules.require(name.length() <= 160, "文件名太长，请缩短后重试");

        return name;
    }

    static void validate(Path file, String name, long size) throws IOException {
        //1、按实际文件结构逐块检查，不信任浏览器声明的类型
        try (DataInputStream input = new DataInputStream(new BufferedInputStream(Files.newInputStream(file)))) {
            if (isWave(name)) {
                validateWave(input, size);
            } else {
                validateMp3(input, size);
            }
        } catch (EOFException ex) {
            throw Rules.invalid(INVALID_AUDIO);
        }
    }

    static boolean isWave(String name) {
        return name.toLowerCase(Locale.ROOT).endsWith(".wav");
    }

    private static void validateWave(DataInputStream input, long size) throws IOException {
        //1、RIFF 与 WAVE 标识，尺寸字段按小端读取
        check(input.readInt() == 0x52494646 && Integer.reverseBytes(input.readInt()) == size - 8);
        check(input.readInt() == 0x57415645);

        //2、校验格式和数据块边界，跳过带偶数字节填充的其他块
        long remaining = size - 12;
        int alignment = 0;
        boolean hasData = false;

        while (remaining > 0) {
            int type = input.readInt();
            int length = Integer.reverseBytes(input.readInt());
            int padding = length & 1;

            check(length >= 0 && length <= remaining - 8);
            remaining -= 8 + length + padding;

            if (type == 0x666D7420) {
                // fmt 块
                check(length >= 16 && alignment == 0);
                alignment = readPcmFormat(input);
                length -= 16;
            } else if (type == 0x64617461) {
                // data 块必须包含完整采样
                check(!hasData && alignment > 0 && length > 0 && length % alignment == 0);
                hasData = true;
            }

            input.skipNBytes(length + padding);
        }

        check(remaining == 0 && hasData);
    }

    private static int readPcmFormat(DataInputStream input) throws IOException {
        int format = Short.reverseBytes(input.readShort());
        int channels = Short.reverseBytes(input.readShort());
        int rate = Integer.reverseBytes(input.readInt());
        int byteRate = Integer.reverseBytes(input.readInt());
        int alignment = Short.reverseBytes(input.readShort());
        int bits = Short.reverseBytes(input.readShort());

        check(format == 1 && (channels == 1 || channels == 2));
        check(rate >= 8000 && rate <= 192000 && bits >= 8 && bits <= 32 && bits % 8 == 0);
        check(alignment == channels * bits / 8 && byteRate == alignment * rate);

        return alignment;
    }

    private static void validateMp3(DataInputStream input, long size) throws IOException {
        //1、按标签长度跳过开头的 ID3v2 元数据
        long remaining = size;
        int header = input.readInt();
        if ((header >>> 8) == 0x494433) {
            int version = header & 0xFF;
            check(version >= 2 && version <= 4);
            input.readUnsignedByte();
            int flags = input.readUnsignedByte();
            int length = 0;
            for (int i = 0; i < 4; i++) {
                int part = input.readUnsignedByte();
                check(part < 128);
                length = (length << 7) | part;
            }

            int footer = version == 4 && (flags & 0x10) != 0 ? 10 : 0;
            check(length + footer <= remaining - 10);
            input.skipNBytes(length + footer);
            remaining -= 10 + length + footer;
            header = input.readInt();
        }

        //2、按每帧码率检查完整 Layer III 帧，允许可变码率与末尾的 ID3v1 标签
        int firstFormat = header & 0x00180C00;
        int frames = 0;
        while (remaining > 0) {
            if (remaining == 128 && (header >>> 8) == 0x544147) {
                break;
            }

            check((header & 0x00180C00) == firstFormat);
            int length = frameSize(header);
            check(length <= remaining);
            input.skipNBytes(length - 4);
            remaining -= length;
            frames++;

            if (remaining > 0) {
                header = input.readInt();
            }
        }

        check(frames >= 3);
    }

    private static int frameSize(int header) {
        int version = (header >>> 19) & 3;
        int layer = (header >>> 17) & 3;
        int bitrate = (header >>> 12) & 15;
        int sample = (header >>> 10) & 3;
        int padding = (header >>> 9) & 1;

        check((header >>> 21) == 0x7FF && version != 1 && layer == 1);
        check(bitrate > 0 && bitrate < 15 && sample < 3);

        if (version == 3) {
            return 144000 * MPEG_1_RATES[bitrate] / SAMPLE_RATES[sample] + padding;
        }

        int rate = SAMPLE_RATES[sample] / (version == 2 ? 2 : 4);
        return 72000 * MPEG_2_RATES[bitrate] / rate + padding;
    }

    private static void check(boolean valid) {
        Rules.require(valid, INVALID_AUDIO);
    }
}
