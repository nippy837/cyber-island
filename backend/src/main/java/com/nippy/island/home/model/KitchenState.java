package com.nippy.island.home.model;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.nippy.island.kitchen.KitchenWork;
import com.nippy.island.kitchen.KitchenWork.Garnish;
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
    private static final List<String> VEGETABLES =
            List.of("vegetable", "tomato", "pumpkin", "carrot");

    private Map<String, Integer> ingredients = new HashMap<>();
    private Map<String, Integer> dishes = new HashMap<>();
    private Job job;
    private com.nippy.island.kitchen.Restaurant restaurant =
            new com.nippy.island.kitchen.Restaurant();
    private Map<String, Integer> prepared = new HashMap<>();
    private Map<String, Long> firstMade = new HashMap<>();
    // 旧版仅有 table=true 的存档默认指向胡萝卜汤。
    private String lastRecipe = "carrotSoup";
    private String tableRecipe = "carrotSoup";
    private boolean table;
    private int made;
    private Long firstAt;
    private String bestQuality;

    // 限量保留最近一碗自做菜和桌上的点缀。装饰不参与计价或计数。
    @JsonInclude(JsonInclude.Include.NON_EMPTY)
    private List<Garnish> lastGarnish = List.of();

    @JsonInclude(JsonInclude.Include.NON_NULL)
    private String lastGarnishRecipe;

    @JsonInclude(JsonInclude.Include.NON_EMPTY)
    private List<Garnish> tableGarnish = List.of();

    public record Job(String id, String recipe, long startedAt, long readyAt,
                      @JsonInclude(JsonInclude.Include.NON_NULL) KitchenWork work) {
        public Job(String id, String recipe, long startedAt, long readyAt) {
            this(id, recipe, startedAt, readyAt, null);
        }
    }

    public List<Garnish> takeGarnish(String recipe) {
        if (!recipe.equals(lastGarnishRecipe)) return List.of();
        List<Garnish> result = lastGarnish;
        lastGarnish = List.of();
        lastGarnishRecipe = null;
        return result;
    }

    public int vegetables() {
        return VEGETABLES.stream().mapToInt(key -> ingredients.getOrDefault(key, 0)).sum();
    }

    public String firstVegetable() {
        return VEGETABLES.stream()
                .filter(key -> ingredients.getOrDefault(key, 0) > 0)
                .findFirst()
                .orElse(null);
    }

    public void collect(String key) {
        ingredients.merge(key, 1, Math::addExact);
    }
}
