package com.nippy.island.kitchen;

import static com.nippy.island.common.Rules.require;
import static com.nippy.island.kitchen.KitchenService.RECIPES;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.KitchenState;

import java.util.*;
import java.util.concurrent.ThreadLocalRandom;

/** 餐厅随小岛存档一起提交。接单即预留成品或蔬菜，收银只发生在 pay 离开时。 一次请求最多让各桌各走一个阶段。长时间未上线不追补客流，也不循环结算。 */
public final class Restaurant {
    public Shift shift;
    public Map<String, Friend> friends = new HashMap<>();
    public Report report;

    public static class Shift {
        public String id = UUID.randomUUID().toString();
        public long startedAt, endsAt, pausedAt, nextAt, goldUntil, lastAt;
        public int hearts, cursor;
        public boolean closing;
        public List<String> menu = new ArrayList<>();
        public List<Guest> guests = new ArrayList<>();
        public Report tally = new Report();
    }

    public static class Friend {
        public int visits, bond, spent, flowers, satisfaction, streak;
        public long lastAt;
        public String lastRecipe, favorite;
        public Map<String, Integer> tastes = new HashMap<>();
    }

    public static class Report {
        public int guests, income, tips, flowers, satisfaction, score;
        public Map<String, Integer> sold = new HashMap<>(), bond = new HashMap<>();
    }

    public static class Guest {
        public String id, phase, recipe, line;
        public int table, seat = 2, budget, mood, hunger, paid, courses, satisfaction;
        // since / until 仅表示当前动作，orderedAt 跨阶段保留，供耐心计算使用。
        public long since, until, orderedAt;
        public boolean ready, flower;
        public Set<String> helped = new HashSet<>();

        @JsonInclude(JsonInclude.Include.NON_DEFAULT)
        public long waitCredit;

        @JsonInclude(JsonInclude.Include.NON_EMPTY)
        public List<KitchenWork.Garnish> garnish = List.of();

        void enter(String stage, long time, long duration) {
            phase = stage;
            since = time;
            until = time + duration;
        }
    }

    private record Persona(
            String id,
            int low,
            int high,
            int richLow,
            int richHigh,
            int[] taste,
            int more,
            String hello) {}

    private static final List<Persona> CAST =
            List.of(
                    new Persona(
                            "rabbit", 8, 25, 30, 55, new int[] {60, 25, 15}, 9, "你好呀，听说这里的汤很好喝。"),
                    new Persona(
                            "bear", 15, 45, 45, 90, new int[] {20, 25, 55}, 55, "今天特别饿，想吃好多好多！"),
                    new Persona("penguin", 10, 35, 35, 65, new int[] {25, 50, 25}, 17, "想尝点不一样的！"));
    private static final List<String> FLAVORS = List.of("carrotSoup", "tomatoSoup", "pumpkinSoup");

    private static int roll(int n) {
        return ThreadLocalRandom.current().nextInt(n);
    }

    private static int price(String recipe) {
        return RECIPES.get(recipe).price();
    }

    private static String ingredient(String recipe) {
        return RECIPES.get(recipe).ingredients().keySet().iterator().next();
    }

    private static boolean available(KitchenState k, String recipe) {
        return k.getDishes().getOrDefault(recipe, 0) > 0
                || k.getIngredients().getOrDefault(ingredient(recipe), 0) > 0;
    }

    private static Persona persona(Guest g) {
        return CAST.stream().filter(p -> p.id.equals(g.id)).findFirst().orElseThrow();
    }

    private Friend memory(Guest g) {
        return friends.computeIfAbsent(g.id, x -> new Friend());
    }

    public void handle(IslandEntity island, String action, String value, long now) {
        KitchenState k = island.getFarm().getKitchen();
        if (action.equals("OPEN")) {
            require(shift == null && k.getJob() == null, "先忙完手上的事吧");
            // 已保存的航程能在其他设备直接继续，须等返航后再让小猫接手餐厅。
            require(island.getVoyage().getRun() == null, "先去「出海探险」继续上次航程，返航后再开店吧");
            List<String> menu = Arrays.stream(value.split(",")).distinct().toList();
            require(!menu.isEmpty() && menu.stream().allMatch(RECIPES::containsKey), "选一道今天供应的汤吧");
            require(menu.stream().anyMatch(r -> available(k, r)), "先去菜园收点食材吧");
            require(
                    !island.getLife().getHidden().containsAll(List.of("foodTable0", "foodTable1")),
                    "先摆一张露天餐桌吧");
            shift = new Shift();
            // 首场由奶糖登岛。之后按累计来访人次轮换，短场也能让每位顾客有机会加菜。
            shift.cursor =
                    (int) (friends.values().stream().mapToLong(f -> f.visits).sum() % CAST.size());
            shift.menu = menu;
            shift.lastAt = shift.startedAt = now;
            shift.nextAt = now + 9500;
            shift.endsAt = now + 210000;
            return;
        }
        require(shift != null, "餐车已经打烊");
        if (shift.pausedAt > 0) {
            require(action.equals("RESUME_SHIFT") || action.equals("CLOSE"), "餐车正在休息");
            postpone(k, now - shift.pausedAt);
            shift.pausedAt = 0;
        } else require(!action.equals("RESUME_SHIFT"), "餐车已经营业");
        if (action.equals("CLOSE")) shift.closing = true;
        // 断线只恢复原有工作，不能用重登或反复暂停补刷客流。
        if (now - shift.lastAt > 15000) shift.nextAt = Math.max(now + 3000, shift.nextAt);
        shift.lastAt = now;
        advance(island, now);
        if (shift == null) return;
        if (action.equals("PAUSE")) shift.pausedAt = now;
        if (action.equals("HELP")) acknowledge(value);
    }

    private void postpone(KitchenState k, long elapsed) {
        Shift s = shift;
        s.endsAt += elapsed;
        s.startedAt += elapsed;
        s.lastAt += elapsed;
        s.nextAt += elapsed;
        if (s.goldUntil > 0) s.goldUntil += elapsed;
        for (Guest g : s.guests) {
            g.since += elapsed;
            g.until += elapsed;
            if (g.orderedAt > 0) g.orderedAt += elapsed;
        }
        var j = k.getJob();
        if (j != null) {
            if (j.work() != null) j.work().at += elapsed;
            k.setJob(new KitchenState.Job(j.id(), j.recipe(), j.startedAt() + elapsed,
                    j.readyAt() + elapsed, j.work()));
        }
    }

    private void arrive(int table, long now) {
        Shift s = shift;
        for (int i = 0; i < CAST.size(); i++) {
            Persona p = CAST.get(s.cursor++ % CAST.size());
            if (s.guests.stream().anyMatch(g -> g.id.equals(p.id))) continue;
            Guest g = new Guest();
            g.id = p.id;
            g.table = table;
            int n = roll(100);
            g.mood = n < 20 ? 0 : n < 75 ? 1 : n < 95 ? 2 : 3;
            g.budget =
                    g.mood < 2
                            ? p.low + roll(p.high - p.low + 1)
                            : p.richLow + roll(p.richHigh - p.richLow + 1);
            g.hunger = 1 + roll(3);
            Friend f = memory(g);
            f.visits++;
            f.lastAt = now;
            g.line = f.visits >= 3 ? "又见面啦！今天有什么好喝的？" : g.mood == 0 ? "今天想简单吃一点。" : p.hello;
            g.enter("arrive", now, 8100);
            s.guests.add(g);
            s.nextAt = now + 14400;
            break;
        }
    }

    private boolean order(KitchenState k, Guest g, long now) {
        var f = memory(g);
        var p = persona(g);
        String choice = null;
        double total = 0;
        for (String r : shift.menu) {
            if (!available(k, r) || price(r) > g.budget - g.paid) continue;
            double w = p.taste[FLAVORS.indexOf(r)];
            if (r.equals(f.lastRecipe))
                w *= (f.streak >= 2 ? 0.19 : 0.55) * (f.satisfaction > 90 ? 1.25 : 1);
            if (g.mood == 0) w *= 8.0 / price(r);
            if (g.mood >= 2) w *= Math.sqrt(price(r) / 8.0);
            if (k.getDishes().getOrDefault(r, 0) > 0) w *= 1.28;
            if (g.hunger == 3 && r.equals("pumpkinSoup")) w *= 1.4;
            if (f.bond > 3 && r.equals(f.favorite)) w *= 1.12;
            if (p.id.equals("penguin") && !f.tastes.containsKey(r)) w *= 1.5;
            total += w;
            if (ThreadLocalRandom.current().nextDouble(total) < w) choice = r;
        }
        if (choice == null) return false;
        g.recipe = choice;
        g.ready = k.getDishes().getOrDefault(choice, 0) > 0;
        var supply = g.ready ? k.getDishes() : k.getIngredients();
        supply.compute(g.ready ? choice : ingredient(choice), (id, n) -> Math.subtractExact(n, 1));
        g.orderedAt = now;
        g.helped.removeIf(KitchenWork::physical);
        g.garnish = g.ready ? k.takeGarnish(choice) : List.of();
        // 新客在另一锅的接管时窗内入座，只抵扣剩下的等待。
        var cooking = k.getJob();
        g.waitCredit = cooking != null && cooking.work() != null
                ? Math.max(0, cooking.work().at - now) : 0;
        g.line = "想喝" + RECIPES.get(choice).name() + "～";
        g.enter("waiting", now, 240000);
        return true;
    }

    private void settle(IslandEntity island, Guest g, long now) {
        Shift s = shift;
        Report r = s.tally;
        Friend f = memory(g);
        Persona p = persona(g);
        int base = price(g.recipe);
        int taste = p.taste[FLAVORS.indexOf(g.recipe)];
        long wait =
                now - g.orderedAt - g.waitCredit - 19600 - (g.ready ? 0 : RECIPES.get(g.recipe).seconds() * 1000L);
        // 单工位要兼顾另一桌的上菜和收银，短暂排队不扣满意度。
        long patience = g.helped.contains("water") ? 36_000 : 22_000;
        int penalty = (int) Math.max(0, Math.min(22, (wait - patience) / 5_000));
        int completed = (int) g.helped.stream().filter(KitchenWork::physical).count();
        int score =
                Math.min(
                        100,
                        74
                                + taste / 4
                                - penalty
                                + Math.min(12, completed * 4)
                                + (s.hearts >= 3 ? 4 : 0));
        int rate =
                score >= 96
                        ? 20 + roll(12)
                        : score >= 87 ? 12 + roll(9) : score >= 73 ? 5 + roll(6) : 0;
        if (s.hearts >= 4) rate = Math.min(35, rate + 3);
        int tip = Math.min(g.budget - g.paid - base, (base * rate + 50) / 100);
        g.paid += base + tip;
        g.courses++;
        g.satisfaction = score;
        island.setCoins(Math.addExact(island.getCoins(), base + tip));
        if (g.courses == 1) r.guests++;
        r.sold.merge(g.recipe, 1, Integer::sum);
        r.income += base;
        r.tips += tip;
        r.score += score;
        r.satisfaction =
                Math.round((float) r.score / r.sold.values().stream().mapToInt(i -> i).sum());
        int bond = score >= 90 ? 3 : score >= 72 ? 2 : 1;
        f.bond += bond;
        f.spent += base + tip;
        f.satisfaction = score;
        r.bond.merge(g.id, bond, Integer::sum);
        f.streak = g.recipe.equals(f.lastRecipe) ? f.streak + 1 : 1;
        f.lastRecipe = g.recipe;
        f.tastes.merge(g.recipe, score, Integer::sum);
        f.favorite = Collections.max(f.tastes.entrySet(), Map.Entry.comparingByValue()).getKey();
        if (!g.flower && score >= 84 && roll(100) < (g.id.equals("rabbit") ? 32 : 10)) {
            g.flower = true;
            r.flowers++;
            f.flowers++;
        }
        boolean more =
                !s.closing
                        && g.courses < 2
                        && score >= 72
                        && roll(100) < p.more + (g.hunger - 2) * 10 + g.mood * 3;
        if (more && order(island.getFarm().getKitchen(), g, now)) return;
        g.enter("clean", now, 4100);
        g.line = g.flower ? "送你一朵小花！" : "好暖呀，谢谢你！";
    }

    private void advance(IslandEntity island, long now) {
        Shift s = shift;
        var k = island.getFarm().getKitchen();
        if (now >= s.endsAt) s.closing = true;
        for (Guest g : List.copyOf(s.guests)) {
            if (g.until > now) continue;
            switch (g.phase) {
                case "arrive" -> g.enter("menu", now, 2400);
                case "menu" -> g.enter("seat", now, 4700);
                case "seat" -> {
                    if (!order(k, g, now)) {
                        g.line = "下次再来尝尝吧！";
                        g.enter("leave", now, 9000);
                    }
                }
                case "cook" -> {
                    var job = k.getJob();
                    KitchenService.record(island, g.recipe, job.readyAt());
                    g.garnish = job.work() == null ? List.of() : List.copyOf(job.work().garnish);
                    k.setJob(null);
                    g.enter("deliver", now, 5400);
                }
                case "deliver" -> g.enter("eat", now, 13400);
                case "eat" -> {
                    if (s.guests.stream()
                            .anyMatch(
                                    o ->
                                            Set.of("cook", "deliver", "pay", "clean")
                                                    .contains(o.phase))) g.until = now + 2500;
                    else g.enter("pay", now, 5100);
                }
                case "pay" -> settle(island, g, now);
                case "clean" -> g.enter("leave", now, 12400);
                case "leave" -> s.guests.remove(g);
            }
        }
        boolean busy =
                s.guests.stream()
                        .anyMatch(g -> Set.of("cook", "deliver", "pay", "clean").contains(g.phase));
        if (!busy) {
            s.guests.stream()
                    .filter(g -> g.phase.equals("waiting"))
                    .min(Comparator.comparingLong(g -> g.orderedAt - (g.ready ? 12000 : 0)))
                    .ifPresent(
                            g -> {
                                double speed = s.goldUntil > now ? 0.85 : s.hearts >= 2 ? 0.94 : 1;
                                if (g.ready) g.enter("deliver", now, (long) (5400 * speed));
                                else {
                                    long ms =
                                            (long) (RECIPES.get(g.recipe).seconds() * 1000 * speed);
                                    g.enter("cook", now, ms);
                                    k.setJob(
                                            new KitchenState.Job(
                                                    UUID.randomUUID().toString(),
                                                    g.recipe,
                                                    now,
                                                    g.until));
                                }
                            });
        }
        long availableUnits =
                s.menu.stream()
                        .mapToLong(
                                r ->
                                        (long) k.getDishes().getOrDefault(r, 0)
                                                + k.getIngredients().getOrDefault(ingredient(r), 0))
                        .sum();
        long incoming =
                s.guests.stream()
                        .filter(g -> Set.of("arrive", "menu", "seat").contains(g.phase))
                        .count();
        if (!s.closing && now >= s.nextAt && s.guests.size() < 2 && availableUnits > incoming) {
            for (int i = 0; i < 2; i++) {
                int t = i;
                if (!island.getLife().getHidden().contains("foodTable" + i)
                        && s.guests.stream().noneMatch(g -> g.table == t)) {
                    arrive(i, now);
                    break;
                }
            }
        }
        if (s.guests.isEmpty() && (s.closing || s.menu.stream().noneMatch(r -> available(k, r)))) {
            report = s.tally;
            shift = null;
        }
    }

    // 老版本的点击仅保留招呼、道别和收款反馈。没有实际操作就不加默契或缩时。
    private void acknowledge(String value) {
        String[] pair = value.split(":", -1);
        if (pair.length != 2) return;
        var g = shift.guests.stream().filter(i -> i.id.equals(pair[0])).findFirst().orElse(null);
        if (g == null) return;
        boolean allowed = switch (pair[1]) {
            case "hello" -> Set.of("arrive", "menu", "seat").contains(g.phase);
            case "collect" -> g.phase.equals("pay");
            case "bye" -> g.phase.equals("leave") && g.paid > 0;
            default -> false;
        };
        if (allowed) g.helped.add(pair[1]);
    }

    void creditWait(long ms) {
        for (Guest guest : shift.guests) {
            if (guest.orderedAt > 0) guest.waitCredit = Math.max(0, guest.waitCredit + ms);
        }
    }

    void serve(WorkGesture input, WorkGesture.Trace trace, long now) {
        if (shift == null) return;
        for (Guest g : shift.guests) {
            // 同一位客人可能再次点餐，上一道菜的轨迹不能用在下一道。
            if (g.orderedAt <= 0 || !(shift.id + ":" + g.id + ":" + g.orderedAt).equals(input.id()))
                continue;
            if (now >= g.until || now < g.since || trace.ms() > now - g.orderedAt + 250) return;
            boolean valid = switch (input.kind()) {
                case "water" -> Set.of("waiting", "cook", "eat").contains(g.phase) && trace.pour();
                case "deliver" -> g.phase.equals("deliver") && trace.deliver();
                case "clean" -> g.phase.equals("clean") && trace.clean();
                default -> false;
            };
            if (valid) credit(g, input.kind(), now);
            return;
        }
    }

    boolean credit(Guest g, String kind, long now) {
        if (!g.helped.add(kind)) return false;
        if (shift.hearts < 5 && ++shift.hearts == 5) shift.goldUntil = now + 30000;
        if (kind.equals("deliver") || kind.equals("clean")) {
            // 同比缩放起点与终点，角色沿原路径从当前位置加速。
            g.since = now - (now - g.since) / 2;
            g.until = now + (g.until - now) / 2;
        }
        return true;
    }
}
