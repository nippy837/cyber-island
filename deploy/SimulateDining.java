/*
 * JDK 21，在仓库根目录执行
 * mvn -f backend/pom.xml compile dependency:build-classpath -Dmdep.outputFile=target/dining-classpath
 * java -Xmx256m -ea -cp "backend/target/classes:$(cat backend/target/dining-classpath)" deploy/SimulateDining.java 2000
 *
 * 直接调用 Restaurant.handle 和 KitchenWork.apply，虚拟时钟每次推进半秒，不连接数据库。
 * 每座岛连续经营十次，保留顾客记忆。每次开业前将各款库存补足至 20 份。
 * 参数为每组营业场数。使用服务端真实随机数，各次均值会有轻微差异。
 */
import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.KitchenState;
import com.nippy.island.kitchen.KitchenService;
import com.nippy.island.kitchen.KitchenWork;
import com.nippy.island.kitchen.Restaurant.Guest;
import com.nippy.island.kitchen.Restaurant.Shift;
import com.nippy.island.kitchen.WorkGesture;

import java.util.*;

public class SimulateDining {
    static final List<String> MENU = List.of("carrotSoup", "tomatoSoup", "pumpkinSoup");
    static final Map<String, int[]> LIMITS =
            Map.of(
                    "rabbit",
                    new int[] {8, 25, 30, 55},
                    "bear",
                    new int[] {15, 45, 45, 90},
                    "penguin",
                    new int[] {10, 35, 35, 65});
    static final Set<String> BUSY = Set.of("cook", "deliver", "pay", "clean");

    static class Visits {
        int visits, served, extra, min = Integer.MAX_VALUE, max;
        final int[] moods = new int[4], first = new int[3], affordable = new int[3];

        void enter(Guest g) {
            int[] range = LIMITS.get(g.id);
            int i = g.mood >= 2 ? 2 : 0;
            assert g.budget >= range[i]
                    && g.budget <= range[i + 1]
                    && g.hunger >= 1
                    && g.hunger <= 3;
            min = Math.min(min, g.budget);
            max = Math.max(max, g.budget);
            moods[g.mood]++;
            visits++;
        }

        void exit(Guest g) {
            assert g.phase.equals("leave");
            if (g.courses > 0) served++;
            if (g.courses == 2) extra++;
        }

        void print(String name) {
            System.out.printf(
                    "  %s visits=%d budget=%d..%d moods=%s served=%d second=%d first=%s"
                        + " firstIfAllAffordable=%s%n",
                    name,
                    visits,
                    min,
                    max,
                    Arrays.toString(moods),
                    served,
                    extra,
                    Arrays.toString(first),
                    Arrays.toString(affordable));
        }
    }

    static final List<List<Double>> POUR =
            List.of(List.of(.12, .1, 0.), List.of(.6, .3, 140.), List.of(.9, .8, 310.));
    static final List<List<Double>> WIPE =
            List.of(List.of(.05, .1, 0.), List.of(.94, .1, 210.), List.of(.94, .68, 360.),
                    List.of(.08, .68, 580.));
    static final List<List<Double>> STIR =
            List.of(List.of(.9, .5, 0.), List.of(.8, .8, 80.), List.of(.5, .9, 160.),
                    List.of(.2, .8, 240.), List.of(.1, .5, 320.), List.of(.2, .2, 400.),
                    List.of(.5, .1, 480.));

    // TWO 每道现做洗菜和搅拌，成品送餐和倒水。FULL/SLOW 全程接手。
    // 每个接管时段操作 1 秒或 2 秒再提交首个手势。FAST 直接提交，用于估算理论上限。
    enum Play {
        AUTO(0), TWO(1000), FULL(1000), SLOW(2000), FAST(0);

        final int delay;

        Play(int delay) {
            this.delay = delay;
        }
    }

    static String step(double t, Guest g) {
        if (t < 3) return "";
        if (t < 7) return "wash";
        if (t < 12) return "cut";
        if (t < 15) return "pour";
        if (t < 23) return g.helped.contains("stir") ? "heat" : "stir";
        if (t < 26) return "";
        if (t < 28.5) return "ladle";
        return t < 30.5 ? "garnish" : "";
    }

    // 每半秒最多提交一个手势，按服务端实际延长后的任务时钟操作。
    static WorkGesture help(KitchenState k, Guest g, long now, Play play) {
        if (now - g.since < 500) return null;
        String id = k.getRestaurant().shift.id + ":" + g.id + ":" + g.orderedAt;
        boolean table = play != Play.TWO || g.ready;
        if (table && Set.of("waiting", "cook", "eat").contains(g.phase) && !g.helped.contains("water"))
            return new WorkGesture(id, "water", false, POUR, null, null);
        if (table && Set.of("deliver", "clean").contains(g.phase) && !g.helped.contains(g.phase)
                && (play != Play.TWO || !g.phase.equals("clean")))
            return new WorkGesture(id, g.phase, false, g.phase.equals("clean") ? WIPE : POUR, null, null);
        if (!g.phase.equals("cook")) return null;
        var job = k.getJob();
        var w = job.work();
        double p = w == null ? 0 : w.progress;
        long at = w == null ? job.startedAt() : w.at;
        double t = 32 * (p + (1 - p) * Math.max(0, now - at) / (job.readyAt() - at));
        String kind = step(t, g);
        if (kind.isEmpty() || g.helped.contains(kind)) return null;
        if (play == Play.TWO && !kind.equals("wash") && !kind.equals("stir")) return null;
        String window = kind.equals("heat") ? "stir" : kind;
        if (play.delay > 0 && (w == null || !w.begun.contains(window)))
            return new WorkGesture(job.id(), kind, true, null, null, null);
        var path = switch (kind) {
            case "wash" -> WIPE;
            case "cut" -> {
                double x = .25 * (1 + (w == null ? 0 : w.cuts.size()));
                yield List.of(List.of(x, .1, 0.), List.of(x, .5, 100.), List.of(x, .9, 200.));
            }
            case "stir" -> STIR;
            case "heat" -> {
                double heat = List.of(.62, .49, .38).get(MENU.indexOf(g.recipe));
                yield List.of(List.of(.1, .5, 0.), List.of(.2, .5, 90.), List.of(heat, .5, 180.));
            }
            case "garnish" -> List.of(List.of(.5, 1., 0.), List.of(.5, .8, 80.), List.of(.5, .6, 180.));
            default -> POUR;
        };
        return new WorkGesture(job.id(), kind, false, path, kind.equals("garnish") ? "herb" : null, null);
    }

    record Arrival(int budget, int mood, int hunger, int table) {
        Arrival(Guest g) {
            this(g.budget, g.mood, g.hunger, g.table);
        }
    }

    static double run(int n, List<String> menu, int ready, int tables, Play play) {
        Map<String, Visits> visits = new TreeMap<>();
        int[] sold = new int[3];
        int customers = 0, orders = 0, income = 0, tips = 0, score = 0, flowers = 0, empty = 0;
        int[] seconds = new int[n];
        long now = 1_800_000_000_000L;
        IslandEntity island = new IslandEntity();
        for (int i = 0; i < n; i++) {
            if (i % 10 == 0) island = new IslandEntity();
            if (tables == 1 && island.getLife().getHidden().isEmpty())
                island.getLife().getHidden().add("foodTable0");
            var k = island.getFarm().getKitchen();
            var d = k.getRestaurant();
            final int stock = 20;
            for (String id : menu) {
                k.getDishes().put(id, ready);
                k.getIngredients().put(ingredient(id), stock - ready);
            }
            int wallet = island.getCoins(), made = k.getMade();
            long start = now;
            d.handle(island, "OPEN", String.join(",", menu), now);
            var active = new IdentityHashMap<Guest, Arrival>();
            int paid = 0, checks = 0;
            long nextAction = now;
            while (d.shift != null) {
                now += 500;
                assert now - start < 600_000 : "shift never drained";
                d.handle(island, "TICK", "", now);
                List<Guest> guests = d.shift == null ? List.of() : d.shift.guests;
                if (play != Play.AUTO && now >= nextAction)
                    for (Guest g : guests) {
                        WorkGesture gesture = help(k, g, now, play);
                        if (gesture == null) continue;
                        KitchenWork.apply(island, gesture, now);
                        if (gesture.begin()) nextAction = now + play.delay;
                        break;
                    }
                for (var it = active.keySet().iterator(); it.hasNext(); ) {
                    Guest g = it.next();
                    if (guests.contains(g)) continue;
                    visits.get(g.id).exit(g);
                    paid += g.paid;
                    checks += g.courses;
                    it.remove();
                }
                int busy = 0, jobs = 0, occupied = 0;
                for (Guest g : guests) {
                    Visits v = visits.computeIfAbsent(g.id, ignored -> new Visits());
                    Arrival before = active.putIfAbsent(g, new Arrival(g));
                    if (before == null) v.enter(g);
                    else assert before.equals(new Arrival(g)) : "budget or seat changed";
                    assert g.table >= 0 && g.table <= 1 && (tables == 2 || g.table == 1);
                    assert (occupied & (1 << g.table)) == 0;
                    occupied |= 1 << g.table;
                    if (BUSY.contains(g.phase)) busy++;
                    if (g.phase.equals("cook")) {
                        jobs++;
                        assert !g.ready
                                && k.getJob().recipe().equals(g.recipe)
                                && k.getJob().readyAt() == g.until;
                    }
                    assert g.paid >= 0 && g.paid <= g.budget && g.courses <= 2;
                    if (g.recipe != null && !g.phase.equals("clean") && !g.phase.equals("leave")) {
                        assert menu.contains(g.recipe);
                        assert KitchenService.RECIPES.get(g.recipe).price() <= g.budget - g.paid;
                        if (g.courses == 0 && g.orderedAt == now) {
                            v.first[MENU.indexOf(g.recipe)]++;
                            if (g.budget >= KitchenService.RECIPES.get(MENU.getLast()).price())
                                v.affordable[MENU.indexOf(g.recipe)]++;
                        }
                    }
                }
                assert guests.size() <= tables && busy <= 1 && jobs == (k.getJob() == null ? 0 : 1);
                if (guests.size() == 2) assert !guests.getFirst().id.equals(guests.getLast().id);
                if (d.shift != null) assert d.shift.hearts >= 0 && d.shift.hearts <= 5;
            }
            var report = d.report;
            assert paid == report.income + report.tips && paid == island.getCoins() - wallet;
            assert paid == d.friends.values().stream().mapToInt(f -> f.spent).sum() - wallet;
            int base = 0, count = 0, cooked = 0;
            for (String id : menu) {
                int units = report.sold.getOrDefault(id, 0);
                int bowls = k.getDishes().get(id), raw = k.getIngredients().get(ingredient(id));
                assert bowls == Math.max(ready - units, 0)
                        && raw >= 0
                        && raw + bowls + units == stock;
                sold[MENU.indexOf(id)] += units;
                base += units * KitchenService.RECIPES.get(id).price();
                count += units;
                cooked += stock - ready - raw;
            }
            assert count == checks && base == report.income && cooked == k.getMade() - made;
            assert report.guests <= count && count <= report.guests * 2;
            if (count == 0) empty++;
            customers += report.guests;
            orders += count;
            score += report.score;
            income += report.income;
            tips += report.tips;
            flowers += report.flowers;
            seconds[i] = (int) ((now - start + 999) / 1000);
        }
        assert visits.values().stream().mapToInt(v -> v.served).sum() == customers;
        assert visits.values().stream().mapToInt(v -> v.extra).sum() == orders - customers;
        Arrays.sort(seconds);
        double total = (income + tips) / (double) n;
        System.out.printf(
                "%s ready=%d tables=%d play=%s n=%d median=%ds p95=%ds zero=%d customers=%.2f"
                    + " orders=%.2f sales=%.2f tips=%.2f coins=%.2f satisfaction=%.1f flowers=%d"
                    + " sold=%s%n",
                menu,
                ready,
                tables,
                play,
                n,
                seconds[n / 2],
                seconds[(int) (n * .95)],
                empty,
                (double) customers / n,
                (double) orders / n,
                (double) income / n,
                (double) tips / n,
                total,
                (double) score / orders,
                flowers,
                Arrays.toString(sold));
        if (menu.size() == 3 && ready == 0 && tables == 2)
            visits.forEach((name, stats) -> stats.print(name));
        return total;
    }

    static String ingredient(String id) {
        return KitchenService.RECIPES.get(id).ingredients().keySet().iterator().next();
    }

    // 切换版本时，旧点击可能已经缩时并加心。真实动作仍能改变外观，但不能重复发奖。
    static void legacyHelp() {
        for (String kind : List.of("wash", "stir", "garnish")) {
            var island = new IslandEntity();
            var k = island.getFarm().getKitchen();
            long start = 1_800_000_000_000L;
            var s = new Shift();
            k.getRestaurant().shift = s;
            var g = new Guest();
            s.guests.add(g);
            g.phase = "cook";
            g.recipe = "carrotSoup";
            g.orderedAt = g.since = start;
            g.helped.add(kind);
            s.hearts = 1;
            long deadline = g.until = start + (kind.equals("garnish") ? 32000 : 30000);
            k.setJob(new KitchenState.Job("legacy", g.recipe, start, deadline));
            long now = start + (kind.equals("wash") ? 4100 : kind.equals("stir") ? 16000 : 29000);
            if (kind.equals("wash")) {
                KitchenWork.apply(island, new WorkGesture("legacy", kind, true, null, null, null), now);
                now += 700;
                deadline += 700;
            }
            var trace = kind.equals("wash") ? WIPE : kind.equals("stir") ? STIR
                    : List.of(List.of(.5, 1., 0.), List.of(.5, .8, 80.), List.of(.5, .6, 180.));
            var gesture = new WorkGesture("legacy", kind, false, trace, "herb", null);
            KitchenWork.apply(island, gesture, now);
            KitchenWork.apply(island, gesture, now + 50);
            assert k.getJob().readyAt() == deadline && g.until == deadline : "旧操作重复缩时 " + kind;
            assert s.hearts == 1 && k.getJob().work().helped.contains(kind);
            if (kind.equals("wash")) assert k.getJob().work().washMask != 0 && g.waitCredit == 700;
            if (kind.equals("garnish")) assert k.getJob().work().garnish.size() == 1;
        }
    }

    public static void main(String[] args) {
        if (!SimulateDining.class.desiredAssertionStatus())
            throw new IllegalStateException("Enable assertions with -ea");
        legacyHelp();
        int n = args.length == 0 ? 2000 : Integer.parseInt(args[0]);
        for (int ready : new int[] {0, 1, 20}) {
            double auto = run(n, MENU, ready, 2, Play.AUTO);
            for (Play play : List.of(Play.TWO, Play.FULL, Play.SLOW, Play.FAST)) {
                double assisted = run(n, MENU, ready, 2, play);
                System.out.printf("  %s uplift %+.2f%%%n", play, (assisted / auto - 1) * 100);
            }
        }
        run(n, MENU, 0, 1, Play.AUTO);
        for (String id : MENU) run(n, List.of(id), 0, 2, Play.AUTO);
    }
}
