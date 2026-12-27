/*
 * JDK 21，在仓库根目录执行
 * mvn -f backend/pom.xml compile dependency:build-classpath -Dmdep.outputFile=target/dining-classpath
 * java -Xmx256m -ea -cp "backend/target/classes:$(cat backend/target/dining-classpath)" deploy/SimulateDining.java 2000
 *
 * 直接调用 Restaurant.handle，虚拟时钟每次推进半秒，不连接数据库。
 * 每座岛连续经营十次，保留顾客记忆。每次开业前将各款库存补足至 20 份。
 * 参数为每组营业场数。使用服务端真实随机数，各次均值会有轻微差异。
 */
import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.kitchen.KitchenService;
import com.nippy.island.kitchen.Restaurant.Guest;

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

    // 每半秒最多协作一次，是否生效、如何加速和结算全部由后端决定。
    static String help(Guest g, long now) {
        String kind =
                switch (g.phase) {
                    case "arrive", "menu", "seat" -> "hello";
                    case "waiting" -> "water";
                    case "cook" -> {
                        if (!g.helped.contains("water")) yield "water";
                        double u = (double) (now - g.since) / (g.until - g.since);
                        yield u < .34 ? "wash" : u < .82 ? "stir" : "garnish";
                    }
                    case "pay" -> "collect";
                    case "deliver", "clean" -> g.phase;
                    case "leave" -> g.paid > 0 ? "bye" : "";
                    default -> "";
                };
        return kind.isEmpty() || g.helped.contains(kind) ? null : g.id + ":" + kind;
    }

    record Arrival(int budget, int mood, int hunger, int table) {
        Arrival(Guest g) {
            this(g.budget, g.mood, g.hunger, g.table);
        }
    }

    static double run(int n, List<String> menu, int ready, int tables, boolean assist) {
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
            while (d.shift != null) {
                now += 500;
                assert now - start < 600_000 : "shift never drained";
                String gesture = null;
                if (assist)
                    for (Guest g : d.shift.guests) {
                        gesture = help(g, now);
                        if (gesture != null) break;
                    }
                d.handle(
                        island,
                        gesture == null ? "TICK" : "HELP",
                        gesture == null ? "" : gesture,
                        now);
                List<Guest> guests = d.shift == null ? List.of() : d.shift.guests;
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
                "%s ready=%d tables=%d help=%b n=%d median=%ds p95=%ds zero=%d customers=%.2f"
                    + " orders=%.2f sales=%.2f tips=%.2f coins=%.2f satisfaction=%.1f flowers=%d"
                    + " sold=%s%n",
                menu,
                ready,
                tables,
                assist,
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

    public static void main(String[] args) {
        if (!SimulateDining.class.desiredAssertionStatus())
            throw new IllegalStateException("Enable assertions with -ea");
        int n = args.length == 0 ? 2000 : Integer.parseInt(args[0]);
        for (int ready : new int[] {0, 1, 20}) {
            double auto = run(n, MENU, ready, 2, false);
            double assisted = run(n, MENU, ready, 2, true);
            System.out.printf("  assistance uplift %+.2f%%%n", (assisted / auto - 1) * 100);
        }
        run(n, MENU, 0, 1, false);
        for (String id : MENU) run(n, List.of(id), 0, 2, false);
    }
}
