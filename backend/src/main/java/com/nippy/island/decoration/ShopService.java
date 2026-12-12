package com.nippy.island.decoration;

import com.nippy.island.home.model.IslandEntity;

import java.util.Map;
import java.util.Set;

import static com.nippy.island.common.Rules.require;

// 商品价格、归属和使用状态统一由商店校验。
public final class ShopService {

    // 只有穿戴过的物品才会进入小猫的私人记忆
    private static final Set<String> OUTFITS = Set.of("crown", "garland", "scepter", "cape", "skirt");

    public static final Map<String, Integer> PRICES = Map.of(
            // 帐篷
            "tent", 60,
            // 气球
            "balloons", 80,
            // 风车
            "windmill", 120,
            // 小船
            "boat", 150,
            // 国王高背椅
            "throne", 120,
            // 小猫皇冠
            "crown", 60,
            // 小猫红斗篷
            "cape", 40,
            // 国王权杖
            "scepter", 90,
            // 桑巴草裙
            "skirt", 60,
            // 热带花环
            "garland", 45
    );

    private ShopService() {
    }

    public static void buy(IslandEntity island, String item) {
        //1、按服务端价格校验购买条件
        Integer price = PRICES.get(item);
        require(price != null, "请选择商店里的装饰");
        require(!island.getOwned().contains(item), "已经拥有这件装饰了");
        require(island.getCoins() >= price, "金币不够，收获鲜花可以获得金币");

        //2、扣款和归属变更随存档一并提交
        island.setCoins(island.getCoins() - price);
        island.getOwned().add(item);
        equip(island, item);
    }

    public static void toggle(IslandEntity island, String item) {
        require(island.getOwned().contains(item), "请先购买这件物品");

        //1、可移动的摆件和布置面板共用收纳、放回和撤销规则
        if (LayoutService.isDecoration(item)) {
            if (island.getPlaced().contains(item)) {
                LayoutService.stow(island, item);
            } else {
                LayoutService.restore(island, item);
            }

            return;
        }

        //2、帆船和服饰只切换展示状态，不覆盖布局撤销记录
        if (!island.getPlaced().remove(item)) {
            equip(island, item);
        }
    }

    // 购买和重新穿戴共用同一个头饰位，换下的头饰留在背包中
    private static void equip(IslandEntity island, String item) {
        if (OUTFITS.contains(item)) {
            island.getLife().setRememberedOutfit(item);
        }
        if ("crown".equals(item)) {
            island.getPlaced().remove("garland");
        } else if ("garland".equals(item)) {
            island.getPlaced().remove("crown");
        }
        LayoutService.placePurchase(island, item);
    }
}
