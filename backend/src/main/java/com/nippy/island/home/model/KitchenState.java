package com.nippy.island.home.model;

import lombok.Getter;
import lombok.Setter;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

// 随 farm 参与同一次乐观锁写入。仅记录数量，不引用鱼篓、观赏鱼或收藏品。
@Getter
@Setter
public class KitchenState {
    // 小屋杂蔬汤先用旧菜，最后用正式菜谱所需的胡萝卜。
    private static final List<String> VEGETABLES = List.of("vegetable", "tomato", "pumpkin", "carrot");

    private Map<String, Integer> ingredients = new HashMap<>();
    private Map<String, Integer> dishes = new HashMap<>();
    private Job job;
    // 餐桌上的一碗已经离开库存。以后有第二道料理时改为按菜谱编号存放。
    private boolean table;
    private int made;
    private Long firstAt;
    private String bestQuality;

    public record Job(String id, String recipe, long startedAt, long readyAt) {}

    public int vegetables() {
        return VEGETABLES.stream().mapToInt(key -> ingredients.getOrDefault(key, 0)).sum();
    }

    public String firstVegetable() {
        return VEGETABLES.stream().filter(key -> ingredients.getOrDefault(key, 0) > 0).findFirst().orElse(null);
    }

    public void collect(String key) {
        ingredients.merge(key, 1, Math::addExact);
    }
}
