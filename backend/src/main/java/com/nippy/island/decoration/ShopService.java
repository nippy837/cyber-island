package com.nippy.island.decoration;

import com.nippy.island.home.model.IslandEntity;

import java.util.List;
import java.util.Map;

import static com.nippy.island.common.Rules.require;
import static java.util.Map.entry;

// 商品价格、归属和使用状态统一由商店校验。
public final class ShopService {

    private enum Slot { HEAD, SHOULDERS, PAW, WAIST }

    private static final Map<String, Slot> CLOTHES = Map.of(
            "crown", Slot.HEAD, "garland", Slot.HEAD, "hollyBow", Slot.HEAD,
            "cape", Slot.SHOULDERS, "snowCape", Slot.SHOULDERS,
            "scepter", Slot.PAW, "candyApple", Slot.PAW, "candyCane", Slot.PAW, "gingerbread", Slot.PAW,
            "skirt", Slot.WAIST
    );

    public static final Map<String, Integer> PRICES = Map.ofEntries(
            entry("tent", 60), entry("balloons", 80), entry("windmill", 120),
            entry("boat", 150), entry("throne", 120),
            entry("crown", 60), entry("cape", 40), entry("scepter", 90),
            entry("skirt", 60), entry("garland", 45),
            entry("hollyBow", 0), entry("snowCape", 0), entry("candyApple", 0),
            entry("candyCane", 0), entry("gingerbread", 0)
    );

    private static final List<String> GIFTS = List.of("hollyBow", "snowCape", "candyApple", "candyCane", "gingerbread");
    private static final List<String> FESTIVE = List.of("hollyBow", "snowCape", "candyApple");

    private ShopService() {
    }

    // 海港也使用同一份穿戴白名单，不能由来访者指定服装。
    public static List<String> outfit(List<String> placed) {
        return placed.stream().filter(CLOTHES::containsKey).toList();
    }

    public static void buy(IslandEntity island, String item) {
        // 套装只是一条快捷指令，背包仍按单件保存。重复换回套装不会增加物品数量。
        if ("christmasSet".equals(item)) {
            for (String gift : GIFTS) {
                if (!island.getOwned().contains(gift)) {
                    island.getOwned().add(gift);
                }
            }
            FESTIVE.forEach(id -> equip(island, id));
            return;
        }

        Integer price = PRICES.get(item);
        require(price != null, "请选择商店里的装饰");
        require(!island.getOwned().contains(item), "已经拥有这件装饰了");
        require(island.getCoins() >= price, "金币不够，去菜园或花圃收获吧");

        island.setCoins(island.getCoins() - price);
        island.getOwned().add(item);
        equip(island, item);
    }

    public static void toggle(IslandEntity island, String item) {
        require(island.getOwned().contains(item), "请先领取或购买这件物品");

        // 可移动的摆件和布置面板共用收纳、放回和撤销规则
        if (LayoutService.isDecoration(item)) {
            if (island.getPlaced().contains(item)) {
                LayoutService.stow(island, item);
            } else {
                LayoutService.restore(island, item);
            }
            return;
        }

        // 帆船和服饰只切换展示状态，不覆盖布局撤销记录
        if (!island.getPlaced().remove(item)) {
            equip(island, item);
        }
    }

    private static void equip(IslandEntity island, String item) {
        Slot slot = CLOTHES.get(item);
        if (slot != null) {
            island.getPlaced().removeIf(id -> CLOTHES.get(id) == slot);
            island.getLife().setRememberedOutfit(item);
        }
        LayoutService.placePurchase(island, item);
    }
}
