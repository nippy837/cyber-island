package com.nippy.island.common;

import java.util.regex.Pattern;

import static com.nippy.island.common.Rules.require;

// 统一用户命名的字数与单行校验，按 Unicode 码点统计字符。
public final class TextRules {

    private static final Pattern INVALID_TEXT = Pattern.compile("[\\p{Cc}\\p{Zl}\\p{Zp}]");

    private TextRules() {
    }

    // value 为去掉两端空格后的名称，limit 为允许的最大字数，label 为界面上显示的字段名
    public static void requireTitle(String value, int limit, String label) {
        require(value != null && !value.isBlank() && value.codePointCount(0, value.length()) <= limit,
                label + "请填写 1 到 " + limit + " 个字");
        require(!INVALID_TEXT.matcher(value).find(), label + "不能包含换行或控制字符");
    }
}
