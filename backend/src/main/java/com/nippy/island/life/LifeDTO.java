package com.nippy.island.life;

import com.nippy.island.home.model.CatLook;
import com.nippy.island.home.model.TravelAvatar;
import com.nippy.island.kitchen.WorkGesture;

public record LifeDTO(
        // 本次生活操作，服务端只处理明确支持的指令
        Type type,
        // 操作对象，如鱼种或装饰布局
        String value,
        // 设置出行形象时提交的搭配，不接受穿戴清单
        TravelAvatar avatar,
        // 修改和收藏接收外观选择，切换只认岛主自己的收藏编号
        CatLook catLook,
        // 操作前看到的小岛版本
        Long revision,
        // 仅 WORK 读取，每次手势最多提交一组精简采样
        WorkGesture work
) {
    public LifeDTO(Type type, String value, TravelAvatar avatar, CatLook catLook, Long revision) {
        this(type, value, avatar, catLook, revision, null);
    }

    public enum Type {
        // 切换小猫和自选小人
        AVATAR, CAT_LOOK,
        // 收藏、换上和删除整套小猫造型
        CAT_PIN, CAT_APPLY, CAT_UNPIN,
        // 给猫咪取名
        NAME_CAT,
        // 抚摸猫咪
        PET,
        // 用面包屑喂猫
        FEED,
        // 小屋厨房、花房和可跳过的新手引导
        SOUP, IRRIGATE, GUIDE,
        // 餐车制作、摆桌、收回和享用
        COOK, SERVE, STORE, EAT, OPEN, PAUSE, RESUME_SHIFT, CLOSE, TICK, HELP, WORK,
        // 观察生物或拾取物品
        COLLECT,
        // 雪天堆雪人
        SNOWMAN,
        // 流星、晴夜阁楼或已升级的观星镜
        WISH,
        // 在码头抛竿
        CAST,
        // 收竿并结算渔获
        REEL,
        // 卖出一条鱼
        SELL,
        // 放生一条鱼
        RELEASE,
        // 从鱼篓放入鱼缸
        TANK,
        // 从鱼缸放回鱼篓
        UNTANK,
        // 投喂与摆放
        FISH_FEED, TANK_PLACE,
        // 开始一趟航程、选择一张牌、带着当前收获返航
        VOYAGE, CHOOSE, LAND,
        // 升级小屋
        UPGRADE,
        // 切换已解锁的外观
        HOUSE,
        // 解锁菜园、鱼缸、观星镜或航线的永久升级
        BUILD,
        // 当日首次前往指定海域
        EXPLORE,
        // 收藏航线纪念物
        SOUVENIR,
        // 保存物品坐标和朝向，收起的物品同时放回
        LAYOUT,
        // 收起一件物品，保留位置和成长进度
        STOW,
        // 放回一件物品，优先沿用原位置
        RESTORE,
        // 单个物品回到初始位置，地面苹果挂回原树
        RESET_ITEM,
        // 恢复小岛初始布局，保留购买和穿戴状态
        RESET_LAYOUT,
        // 撤销上次布局调整
        UNDO_LAYOUT
    }
}
