package com.nippy.island.exploration;

import com.nippy.island.fishing.FishingService;
import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.LifeState;
import com.nippy.island.home.model.VoyageState.Run;
import com.nippy.island.home.model.VoyageState;

import java.util.List;
import java.util.concurrent.ThreadLocalRandom;

import static com.nippy.island.common.Rules.invalid;
import static com.nippy.island.common.Rules.require;

// 一次请求只做一个选择。服务端发牌、锁定鱼种和奖励，刷新、掉线或重试都无法重抽。
public final class VoyageService {
    public static final int STOPS = 4;
    public static final int BAY_TRIPS = 2;
    private static final String BAY = "tide";

    private VoyageService() {
    }

    public static void start(IslandEntity island, String route, String today, long now) {
        VoyageState state = island.getVoyage();
        require(state.getRun() == null, "还有一趟航程，先把收获带回家吧");
        if (!BAY.equals(route)) {
            ExplorationService.checkAccess(island, route);
            if (!today.equals(island.getLife().getExploredOn().get(route))) {
                ExplorationService.explore(island, route, today, now);
            }
        }

        // 按出发日占用一次额度。跨日结算仍能保留收获，不挤占次日的航次。
        if (!today.equals(state.getSailedOn())) {
            state.setSailedOn(today);
            state.getTrips().clear();
        }
        Run run = new Run();
        run.setRoute(route);
        int limit = BAY.equals(route) ? BAY_TRIPS : 1;
        run.setPractice(state.getTrips().getOrDefault(route, 0) >= limit);
        if (!run.isPractice()) state.getTrips().merge(route, 1, Integer::sum);
        twoOf(run, "gear", "satchel", "lantern", "sail");
        state.setRun(run);
    }

    public static void choose(IslandEntity island, String choice) {
        Run run = island.getVoyage().getRun();
        require(run != null, "请先选一条航线");
        require(run.getChoices().contains(choice), "航程已更新，请重新选择");
        run.setMessage(null);
        switch (run.getPhase()) {
            case "gear" -> {
                run.setGear(choice);
                if ("sail".equals(choice)) run.setEnergy(run.getEnergy() + 3);
                if ("satchel".equals(choice)) run.setFood(run.getFood() + 3);
                paths(run);
            }
            case "path" -> travel(island, run, choice);
            case "fish" -> befriend(run, choice);
            case "wreck" -> salvage(run, choice);
            case "relic" -> {
                run.setRelic(choice);
                if ("tea".equals(choice)) {
                    run.setEnergy(run.getEnergy() + 2);
                    run.setFood(run.getFood() + 2);
                }
                paths(run);
            }
            default -> throw invalid("靠岸后再开始下一趟航行吧");
        }
    }

    private static void twoOf(Run run, String phase, String a, String b, String c) {
        switch (ThreadLocalRandom.current().nextInt(3)) {
            case 0 -> run.offer(phase, a, b);
            case 1 -> run.offer(phase, a, c);
            default -> run.offer(phase, b, c);
        }
    }

    private static void paths(Run run) {
        if (run.getStep() >= STOPS || run.getEnergy() == 0) {
            run.offer("dock");
            return;
        }
        // 首站必遇鱼群。之后每站都能选择靠近鱼群或搜寻物资。
        if (run.getStep() == 0) {
            run.offer("path", "shoal", "deep");
        } else {
            ThreadLocalRandom random = ThreadLocalRandom.current();
            boolean dive = run.getEnergy() >= 2 && random.nextBoolean();
            boolean rest = run.getStep() < STOPS - 1 && (run.getFood() == 0 || random.nextBoolean());
            run.offer("path", dive ? "deep" : "shoal", rest ? "cove" : "wreck");
        }
    }

    private static void advance(Run run) {
        run.setFish(null);
        run.setTrust(0);
        run.setNeed(0);
        if (run.getStep() == 2 && run.getRelic() == null) {
            twoOf(run, "relic", "tea", "whistle", "anchor");
        } else {
            paths(run);
        }
    }

    private static void travel(IslandEntity island, Run run, String path) {
        run.setStep(run.getStep() + 1);
        if ("cove".equals(path)) {
            run.setEnergy(run.getEnergy() + 1);
            run.setFood(run.getFood() + 2);
            run.setMessage("在海草间歇脚 · 体力 +1 · 鱼食 +2");
            advance(run);
            return;
        }
        boolean deep = "deep".equals(path);
        int cost = deep ? 2 : 1;
        require(run.getEnergy() >= cost, "体力不足");
        run.setEnergy(run.getEnergy() - cost);
        if ("wreck".equals(path)) {
            run.offer("wreck", "safe", "dive");
            return;
        }

        String fish = encounter(run, deep);
        int familiar = island.getVoyage().getBonds().getOrDefault(fish, 0) >= 30 ? 1 : 0;
        run.setFish(fish);
        run.setNeed("koi".equals(fish) ? 6 : deep ? 5 : 3);
        run.setTrust(familiar + ("whistle".equals(run.getRelic()) ? 1 : 0));
        run.offer("fish", "feed", "wait", "invite", "pass");
    }

    private static String encounter(Run run, boolean deep) {
        ThreadLocalRandom random = ThreadLocalRandom.current();
        if (deep && random.nextInt(100) < ("lantern".equals(run.getGear()) ? 23 : 6)) return "koi";
        List<String> pool = switch (run.getRoute()) {
            case "wild" -> deep ? List.of("lantern", "snowfish") : List.of("puffer", "bluefish");
            case "reef" -> deep ? List.of("jelly", "rainfish") : List.of("clown", "lantern");
            case "archipelago" -> deep ? List.of("snowfish", "rainfish", "jelly") : List.of("puffer", "clown");
            default -> deep ? List.of("clown", "puffer") : List.of("bluefish", "clown");
        };
        return pool.get(random.nextInt(pool.size()));
    }

    private static void befriend(Run run, String choice) {
        String name = FishingService.fishName(run.getFish());
        boolean ready = run.getTrust() >= run.getNeed();
        if ("pass".equals(choice) || "invite".equals(choice)) {
            if ("invite".equals(choice)) {
                require(ready, "让它再熟悉你一点吧");
                run.getCargo().add(run.getFish());
                run.setMessage(name + "愿意跟你回家了");
            } else {
                run.setShells(run.getShells() + 1);
                run.setMessage("目送它游远 · 贝壳 +1");
            }
            advance(run);
            return;
        }
        require(!ready, "它已经愿意跟你回家啦");
        int gain;
        if ("feed".equals(choice)) {
            require(run.getFood() > 0, "这趟的鱼食用完啦");
            run.setFood(run.getFood() - 1);
            gain = 2;
        } else {
            require(run.getEnergy() > 0, "体力不足");
            run.setEnergy(run.getEnergy() - 1);
            gain = 1;
        }
        run.setTrust(Math.min(run.getNeed(), run.getTrust() + gain));
    }

    private static void salvage(Run run, String choice) {
        if ("safe".equals(choice)) {
            run.setWood(run.getWood() + 1);
            run.setShells(run.getShells() + 2);
            run.setMessage("捡到木箱 · 木材 +1 · 贝壳 +2");
        } else if (ThreadLocalRandom.current().nextBoolean()) {
            run.setWood(run.getWood() + 2);
            run.setCoins(run.getCoins() + 12);
            run.setMessage("找到沉船宝箱 · 金币 +12 · 木材 +2");
        } else if ("anchor".equals(run.getRelic())) {
            run.setMessage("抛下船锚，守住了船上的物资");
        } else {
            // 仅影响本趟没结算的物资，不碰鱼群、岛上背包与之前的存款。
            run.setCoins(run.getCoins() / 2);
            run.setWood(run.getWood() / 2);
            run.setShells(run.getShells() / 2);
            run.setMessage("遇到暗流 · 船上物资减半，小鱼都安全");
        }
        advance(run);
    }

    public static void land(IslandEntity island, long now) {
        VoyageState state = island.getVoyage();
        Run run = state.getRun();
        require(run != null, "这趟航程已经结束");
        state.setRun(null);
        if (run.isPractice() || run.getStep() == 0) {
            island.setFeedback(run.isPractice() ? "自由潜水结束，欢迎回家" : "已返航");
            return;
        }

        LifeState life = island.getLife();
        int room = FishingService.capacity(life) - life.getTank().size();
        int placed = 0;
        for (String fish : run.getCargo()) {
            life.discover(fish);
            state.getBonds().merge(fish, 5, Math::max);
            if (placed < room) {
                life.getTank().add(fish);
                placed++;
            } else {
                life.getFish().merge(fish, 1, Integer::sum);
            }
        }
        life.setShells(life.getShells() + run.getShells());
        life.setWood(life.getWood() + run.getWood());
        island.setCoins(island.getCoins() + run.getCoins());
        int xp = run.getStep() * 2;
        island.setXp(island.getXp() + xp);
        String route = BAY.equals(run.getRoute()) ? "潮汐湾" : ExplorationService.ROUTES.get(run.getRoute()).name();
        String result = "经验 +" + xp;
        if (placed > 0) result += " · " + placed + " 条入缸";
        if (run.getCargo().size() > placed) result += " · " + (run.getCargo().size() - placed) + " 条入篓";
        if (run.getCoins() > 0) result += " · 金币 +" + run.getCoins();
        if (run.getWood() > 0) result += " · 木材 +" + run.getWood();
        if (run.getShells() > 0) result += " · 贝壳 +" + run.getShells();
        life.addEntry(now, "从" + route + "返航，" + result + "。");
        island.setFeedback(result);
    }
}
