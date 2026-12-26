package com.nippy.island.home.model;

import com.nippy.island.decoration.ShopService;
import lombok.Getter;
import lombok.Setter;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static com.nippy.island.common.Rules.invalid;
import static com.nippy.island.common.Rules.require;

@Getter
@Setter
public class CatStyles {
    public static final int LIMIT = 6;
    private List<Style> favorites = new ArrayList<>();

    public record Style(String id, CatLook look, List<String> outfit) {
    }

    // 收藏保留试穿中的长相。服饰从本人已穿戴的库存采集，不接收客户端传入的物品列表。
    public void save(IslandEntity island, CatLook look) {
        CatLook.checked(look);
        List<String> outfit = ShopService.outfit(island.getPlaced()).stream().sorted().toList();
        require(favorites.stream().noneMatch(style -> style.look().equals(look) && style.outfit().equals(outfit)),
                "已经收藏这套搭配了");
        require(favorites.size() < LIMIT, "收藏已满，先移除一套旧搭配吧");
        favorites.add(new Style(UUID.randomUUID().toString(), look, outfit));
    }

    public void remove(String id) {
        require(favorites.removeIf(style -> style.id().equals(id)), "这套搭配已经移除");
    }

    public void apply(IslandEntity island, String id) {
        Style style = favorites.stream().filter(item -> item.id().equals(id)).findFirst()
                .orElseThrow(() -> invalid("这套搭配已经移除"));
        require(island.getOwned().containsAll(style.outfit()), "搭配里的衣物不在背包里");
        island.setCatLook(CatLook.checked(style.look()));
        island.getPlaced().removeAll(ShopService.outfit(island.getPlaced()));
        for (String item : style.outfit()) ShopService.toggle(island, item);
    }
}
