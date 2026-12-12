package com.nippy.island.diagnostics;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.sql.SQLException;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.stream.Collectors;

public final class SafeTrace {

    private static final int MAX_CAUSES = 5;
    private static final int MAX_FRAMES = 8;
    private static final int MAX_LENGTH = 3000;

    private SafeTrace() {
    }

    // 使用随机岛屿编号的摘要关联同一账号，不记录昵称、存档凭据或会话
    public static String account(String islandId) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] bytes = digest.digest(islandId.getBytes(StandardCharsets.UTF_8));

            return HexFormat.of().formatHex(bytes, 0, 12);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(exception);
        }
    }

    // 只取类、方法和行号，异常消息可能含 SQL、请求参数或私人正文
    public static String of(Throwable failure) {
        StringBuilder result = new StringBuilder();
        for (int index = 0; index < MAX_CAUSES && failure != null; index++) {
            if (index > 0) {
                result.append("\nCaused by ");
            }
            result.append(failure.getClass().getName());
            if (failure instanceof SQLException sql) {
                result.append(" vendorCode=").append(sql.getErrorCode());
            }

            StackTraceElement[] frames = failure.getStackTrace();
            result.append(Arrays.stream(frames)
                    .filter(frame -> frame.getClassName().startsWith("com.nippy.island."))
                    .limit(MAX_FRAMES)
                    .map(SafeTrace::location)
                    .collect(Collectors.joining()));
            if (frames.length > 0 && !frames[0].getClassName().startsWith("com.nippy.island.")) {
                result.append(location(frames[0]));
            }
            failure = failure.getCause();
        }

        return result.substring(0, Math.min(result.length(), MAX_LENGTH));
    }

    private static String location(StackTraceElement frame) {
        return "\n  " + frame.getClassName() + "." + frame.getMethodName() + ":" + frame.getLineNumber();
    }
}
