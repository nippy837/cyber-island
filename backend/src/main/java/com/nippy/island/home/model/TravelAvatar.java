package com.nippy.island.home.model;

import static com.nippy.island.common.Rules.require;

// 自选的出行形象。切回小猫时保留上次搭配，猫咪穿戴从背包读取。
public record TravelAvatar(
        // cat 为小猫，human 为自选小人
        String type,
        // 肤色编号
        Integer skin,
        // 发型编号
        Integer hair,
        // 服装颜色编号
        Integer color
) {
    public static final TravelAvatar CAT = new TravelAvatar("cat", 0, 0, 0);
    public static final int HUMAN_LEVEL = 5;

    public static void choose(IslandEntity island, TravelAvatar avatar) {
        //1、只允许选择已解锁的形象，等级以当前存档为准
        require(avatar != null && ("cat".equals(avatar.type()) || "human".equals(avatar.type())), "请选择出行形象");
        require("cat".equals(avatar.type()) || island.level() >= HUMAN_LEVEL, "达到 " + HUMAN_LEVEL + " 级后才能使用小人形象");

        //2、只保存画面支持的搭配编号
        require(avatar.skin() != null && avatar.skin() >= 0 && avatar.skin() < 4, "请选择一种肤色");
        require(avatar.hair() != null && avatar.hair() >= 0 && avatar.hair() < 3, "请选择一种发型");
        require(avatar.color() != null && avatar.color() >= 0 && avatar.color() < 6, "请选择一种衣服颜色");
        island.getLife().setAvatar(avatar);
    }

    // 出行时只公开实际使用的形象
    public TravelAvatar visible(int level) {
        return "human".equals(type) && level >= HUMAN_LEVEL ? this : CAT;
    }
}
