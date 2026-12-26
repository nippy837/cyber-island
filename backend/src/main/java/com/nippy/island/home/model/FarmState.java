package com.nippy.island.home.model;

import lombok.Getter;
import lombok.Setter;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

// 菜地按解锁顺序追加，外观切换、布局收纳都不会移除已种的作物。
@Getter
@Setter
public class FarmState {

    private List<Plot> beds = new ArrayList<>(Collections.singletonList(null));
    private int harvests;
    // 只用于读旧存档。未知品种只归类一次，新数据以明细为准。
    private int produce;
    private KitchenState kitchen;
    private String wateredOn = "";
    private boolean guide;

    public KitchenState getKitchen() {
        if (kitchen == null) {
            kitchen = new KitchenState();
            if (produce > 0) kitchen.getIngredients().put("vegetable", produce);
        }
        return kitchen;
    }

    public int getProduce() {
        return getKitchen().vegetables();
    }

    public void unlock(LifeState life) {
        int count = Math.min(3, life.getHouseLevel()) + (life.getAreas().contains("garden") ? 1 : 0);
        while (beds.size() < count) {
            beds.add(null);
        }
    }
}
