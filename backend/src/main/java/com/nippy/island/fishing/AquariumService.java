package com.nippy.island.fishing;

import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.VoyageState;

import java.util.concurrent.ThreadLocalRandom;

import static com.nippy.island.common.Rules.require;

// 亲密按鱼种积累。放回鱼篓、转赠、换缸或养多条同种鱼都不会刷新当天的投喂次数。
public final class AquariumService {
    private AquariumService() {
    }

    public static void move(IslandEntity island, String place) {
        require("window".equals(place) || "shelf".equals(place), "请选择鱼缸位置");
        island.getVoyage().setPlacement(place);
    }

    public static void feed(IslandEntity island, String id, String today, long now) {
        String name = FishingService.fishName(id);
        require(island.getLife().getTank().contains(id), "请先把鱼放进鱼缸");
        VoyageState state = island.getVoyage();
        if (!today.equals(state.getFedOn())) {
            state.setFedOn(today);
            state.getFed().clear();
        }
        require(state.getFed().add(id), "它今天已经吃饱了，明天再来吧");

        int before = state.getBonds().getOrDefault(id, 0);
        int bond = Math.min(100, before + 10);
        state.getBonds().put(id, bond);
        String message = bond > before ? name + " · 亲密 +" + (bond - before) : name + "蹭了蹭你的手指";
        if (before < 100 && bond == 100) {
            island.getLife().addMemory(now, name + "已经认得你的脚步声了。");
        }

        // 第一次投喂必有回礼。熟悉后更容易找到礼物，物资仍走原有库存和钱包。
        ThreadLocalRandom random = ThreadLocalRandom.current();
        if (before < 10 || random.nextInt(100) < 25 + bond / 2) {
            String present = switch (random.nextInt(4)) {
                case 0 -> {
                    island.getLife().setShells(island.getLife().getShells() + 2);
                    yield "贝壳 +2";
                }
                case 1 -> {
                    island.getLife().setWood(island.getLife().getWood() + 1);
                    yield "木材 +1";
                }
                case 2 -> {
                    island.getCollection().merge("crumbs", 1, Integer::sum);
                    yield "面包屑 +1";
                }
                default -> {
                    int coins = random.nextInt(3, 7);
                    island.setCoins(island.getCoins() + coins);
                    yield "金币 +" + coins;
                }
            };
            message += " · " + present;
        }
        island.setFeedback(message);
    }
}
