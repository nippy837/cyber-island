package com.nippy.island.home.model;

import java.util.Set;

import static com.nippy.island.common.Rules.require;

// 只接收服装以外的白名单参数。历史五字段造型缺少的细节使用同一套默认比例。
public record CatLook(String coat, String pattern, String ears, String tail, String eyes,
                      String body, String fur, Integer length, Integer fluff, Integer roundness,
                      String face, String eyeShape, String blush, String neck) {

    public static final CatLook ORIGINAL = new CatLook("apricot", "tabby", "classic", "classic", "brown",
            "cream", "velvet", 55, 52, 55, "round", "oval", "lines", "sage");

    private static final Set<String> COATS = Set.of("apricot", "oat", "honey", "ash", "ginger", "cream",
            "snow", "smoke", "cocoa", "midnight", "peach", "lilac");
    private static final Set<String> PATTERNS = Set.of("tabby", "solid", "tuxedo", "calico", "cow", "point");
    private static final Set<String> EARS = Set.of("classic", "fold", "tuft", "round");
    private static final Set<String> TAILS = Set.of("classic", "fluffy", "bob", "curl");
    private static final Set<String> EYES = Set.of("brown", "ink", "amber", "jade", "blue", "violet");
    private static final Set<String> BODIES = Set.of("cream", "cloud", "mochi");
    private static final Set<String> FURS = Set.of("short", "fluffy", "velvet");
    private static final Set<String> FACES = Set.of("round", "bun", "wide");
    private static final Set<String> EYE_SHAPES = Set.of("bead", "oval", "bright");
    private static final Set<String> BLUSH = Set.of("soft", "lines", "none");
    private static final Set<String> SCARVES = Set.of("sage", "rose", "sky", "none");

    public CatLook {
        if (body == null) body = "cream";
        if (fur == null) fur = "velvet";
        if (length == null) length = 55;
        if (fluff == null) fluff = 52;
        if (roundness == null) roundness = 55;
        if (face == null) face = "round";
        if (eyeShape == null) eyeShape = "oval";
        if (blush == null) blush = "lines";
        if (neck == null) neck = "sage";
    }

    public static CatLook checked(CatLook look) {
        require(look != null, "请选择小猫的样子");
        require(look.coat != null && COATS.contains(look.coat), "请选择一种毛色");
        require(look.pattern != null && PATTERNS.contains(look.pattern), "请选择一种花纹");
        require(look.ears != null && EARS.contains(look.ears), "请选择一种耳形");
        require(look.tail != null && TAILS.contains(look.tail), "请选择一种尾形");
        require(look.eyes != null && EYES.contains(look.eyes), "请选择一种眼睛颜色");
        require(BODIES.contains(look.body) && FURS.contains(look.fur), "请选择体型和毛发");
        require(FACES.contains(look.face) && EYE_SHAPES.contains(look.eyeShape)
                && BLUSH.contains(look.blush) && SCARVES.contains(look.neck), "请重新选择五官或颈巾");
        require(inRange(look.length) && inRange(look.fluff) && inRange(look.roundness), "微调数值应在 0 至 100 之间");
        return look;
    }

    private static boolean inRange(int value) {
        return value >= 0 && value <= 100;
    }
}
