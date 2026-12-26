package com.nippy.island.kitchen;

import com.nippy.island.home.model.FarmState;
import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.KitchenState;
import com.nippy.island.home.model.LifeState;

import java.util.Map;
import java.util.UUID;

import static com.nippy.island.common.Rules.require;

// 一个工位，库存和任务永远由同一份带版本的服务端存档决定。动画不触发发奖。
public final class KitchenService {
    private static final String SOUP = "carrotSoup";
    public record Recipe(String name, Map<String, Integer> ingredients, int seconds, int bond, String method) {}
    public static final Map<String, Recipe> RECIPES = Map.of(
            SOUP, new Recipe("暖心胡萝卜汤", Map.of("carrot", 1), 32, 3, "炖煮"));

    private KitchenService() {}

    public static void cook(FarmState farm, String key, long now) {
        KitchenState kitchen = farm.getKitchen();
        Recipe recipe = RECIPES.get(key);
        require(recipe != null, "请从食谱里选一道料理");
        require(kitchen.getJob() == null, "灶上还有一锅汤");
        Map<String, Integer> pantry = kitchen.getIngredients();
        recipe.ingredients().forEach((id, count) -> require(pantry.getOrDefault(id, 0) >= count, "食材还不够，先去菜园吧"));
        recipe.ingredients().forEach((id, count) -> pantry.put(id, pantry.get(id) - count));
        kitchen.setJob(new KitchenState.Job(UUID.randomUUID().toString(), key, now, now + recipe.seconds() * 1000L));
    }

    // 存档读取或操作时按真实截止时间结算。移除任务、产出和首次记录一起提交。
    public static boolean finish(IslandEntity island, long now) {
        FarmState farm = island.getFarm();
        KitchenState kitchen = farm.getKitchen();
        KitchenState.Job job = kitchen.getJob();
        if (job == null || now < job.readyAt()) return false;

        kitchen.getDishes().merge(job.recipe(), 1, Math::addExact);
        kitchen.setJob(null);
        kitchen.setMade(Math.incrementExact(kitchen.getMade()));
        if (kitchen.getFirstAt() == null) {
            kitchen.setFirstAt(job.readyAt());
            kitchen.setBestQuality("normal");
            island.getLife().addMemory(job.readyAt(), "第一次和小猫一起做好了" + RECIPES.get(job.recipe()).name() + "。");
        }
        farm.setGuide(false);
        return true;
    }

    private static void take(KitchenState kitchen, String key) {
        require(RECIPES.containsKey(key), "请选择一道料理");
        int count = kitchen.getDishes().getOrDefault(key, 0);
        require(count > 0, "这一碗已经吃完了");
        kitchen.getDishes().put(key, count - 1);
    }

    public static void serve(KitchenState kitchen, String key) {
        require(!kitchen.isTable(), "桌上已经有汤了");
        take(kitchen, key);
        kitchen.setTable(true);
    }

    public static void store(KitchenState kitchen, String key) {
        require(SOUP.equals(key) && kitchen.isTable(), "桌上没有这碗汤");
        kitchen.setTable(false);
        kitchen.getDishes().merge(key, 1, Math::addExact);
    }

    public static void eat(IslandEntity island, String source) {
        KitchenState kitchen = island.getFarm().getKitchen();
        boolean atTable = "table".equals(source);
        String key = atTable ? SOUP : source;
        if (atTable) {
            require(kitchen.isTable(), "桌上没有汤了");
            kitchen.setTable(false);
        } else {
            take(kitchen, key);
        }
        LifeState life = island.getLife();
        life.setBond(Math.addExact(life.getBond(), RECIPES.get(key).bond()));
        life.setCatHint(life.getCatName() + "捧着小碗喝完了汤，眯着眼睛揉了揉肚子。");
    }

    // 保留二阶小屋原来的即时饮用、亲密度和新手流程，同一份菜不能再用于餐车。
    public static void vegetableSoup(IslandEntity island) {
        LifeState life = island.getLife();
        require(life.getHouseLevel() >= 2, "先把小屋升到二阶");
        KitchenState kitchen = island.getFarm().getKitchen();
        String key = kitchen.firstVegetable();
        require(key != null, "先去菜园收一份菜吧");
        kitchen.getIngredients().computeIfPresent(key, (id, n) -> n - 1);
        life.setBond(life.getBond() + 2);
        life.setCatHint(life.getCatName() + "把汤喝得干干净净，又蹭了蹭你的手。");
        island.getFarm().setGuide(false);
    }
}
