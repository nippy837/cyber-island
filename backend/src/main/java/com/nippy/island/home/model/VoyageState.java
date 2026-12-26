package com.nippy.island.home.model;

import lombok.Getter;
import lombok.Setter;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

// 只保存这一趟的分岔与临时收获。永久鱼群仍以 LifeState 的鱼篓、鱼缸为准。
@Getter
@Setter
public class VoyageState {
    private String placement = "window";
    private Map<String, Integer> bonds = new HashMap<>();
    private String fedOn;
    private Set<String> fed = new HashSet<>();
    private String sailedOn;
    private Map<String, Integer> trips = new HashMap<>();
    private Run run;

    @Getter
    @Setter
    public static class Run {
        private String route;
        private boolean practice;
        private int step;
        private int energy = 5;
        private int food = 3;
        private String gear;
        private String relic;
        private String phase;
        private List<String> choices = List.of();
        private String fish;
        private int trust;
        private int need;
        private int coins;
        private int wood;
        private int shells;
        private List<String> cargo = new ArrayList<>();
        private String message;

        public void offer(String phase, String... cards) {
            this.phase = phase;
            choices = List.of(cards);
        }
    }
}
