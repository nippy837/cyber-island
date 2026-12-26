package com.nippy.island.pet;

import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.LifeState;

import static com.nippy.island.common.Rules.require;
import static com.nippy.island.common.TextRules.requireTitle;

// 伙伴互动只依赖宠物状态与本次操作所需材料。
public final class PetService {

    // 每日增加亲密度的抚摸次数
    private static final int MAX_PETS_PER_DAY = 3;

    // 猫咪名字允许的最大字数
    private static final int MAX_NAME_LENGTH = 10;

    private PetService() {
    }

    public static void rename(LifeState life, String name, long now) {
        requireTitle(name, MAX_NAME_LENGTH, "猫名");
        life.setCatName(name);
        life.addMemory(now, "给小猫取了一个名字，叫「" + name + "」。");
    }

    public static void pet(LifeState life, String today, long now) {
        //1、每天前三次抚摸增加亲密度，之后也能继续互动
        if (!today.equals(life.getPetDate())) {
            life.setPetDate(today);
            life.setPetCount(0);
        }

        if (life.getPetCount() < MAX_PETS_PER_DAY) {
            life.setPetCount(life.getPetCount() + 1);
            life.setBond(life.getBond() + 1);
        }

        //2、性格和亲密度共同决定回应，每天仅第一次写入日记
        String name = life.getCatName();
        String action = switch (life.getPersonality()) {
            case "clingy" -> "跟着你绕了两圈，又把爪子搭在你手心。";
            case "foodie" -> "闻了闻你的手，像在找小零食。";
            case "shy" -> life.getBond() < 7 ? "小心地凑了过来。" : "终于肯在你膝上打盹了。";
            case "playful" -> "扑向你晃动的手指，轻轻拍了一下。";
            default -> life.getBond() < 7 ? "装作没听见，尾巴却翘了起来。" : "悄悄把脑袋靠在了你肩上。";
        };

        if (life.getBond() >= 20 && life.getPetCount() == 1) {
            action = "认出了你的脚步声，主动跑来蹭蹭你。";
        }

        life.setCatHint(name + action);

        if (life.getPetCount() == 1) {
            life.addEntry(now, life.getCatHint());
        }
    }

    // 额外的收成只用来陪伴小猫，不再兑换第二份金币或经验。
    public static void soup(IslandEntity island) {
        LifeState life = island.getLife();
        require(life.getHouseLevel() >= 2, "先把小屋升到二阶");
        int count = island.getFarm().getProduce();
        require(count > 0, "先去菜园收一份菜吧");
        island.getFarm().setProduce(count - 1);
        life.setBond(life.getBond() + 2);
        life.setCatHint(life.getCatName() + "把汤喝得干干净净，又蹭了蹭你的手。");
    }

    public static void feed(IslandEntity island, long now) {
        int crumbs = island.getCollection().getOrDefault("crumbs", 0);
        require(crumbs > 0, "没有面包屑了，留心海鸥带回的小礼物");

        island.getCollection().put("crumbs", crumbs - 1);
        LifeState life = island.getLife();
        life.setBond(life.getBond() + 3);
        life.setCatHint(life.getCatName() + "吃完面包屑，满足地打了个滚。");
        life.addEntry(now, life.getCatHint());
    }
}
