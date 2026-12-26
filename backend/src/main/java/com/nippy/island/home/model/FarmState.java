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
    private int produce;
    private String wateredOn = "";
    private boolean guide;

    public void unlock(LifeState life) {
        int count = Math.min(3, life.getHouseLevel()) + (life.getAreas().contains("garden") ? 1 : 0);
        while (beds.size() < count) {
            beds.add(null);
        }
    }
}
