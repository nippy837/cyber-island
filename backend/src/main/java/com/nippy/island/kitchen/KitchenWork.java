package com.nippy.island.kitchen;

import static com.nippy.island.common.Rules.require;

import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.KitchenState;
import com.nippy.island.home.model.KitchenState.Job;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * 每锅独立的一次性互动预算和外观。只保存已验证的切口、擦过的格子和装饰等结果。
 * 无操作的订单沿用旧时钟与原有时长；互动改变时长时先在当前进度锚定，避免表演倒放。
 */
public final class KitchenWork {
    public record Garnish(String item, double x, double y, double angle) {}

    // 起止点与前端共用 0..32 演出秒，手势接管预算和节约的时长均为真实毫秒。
    private record Step(double start, double end, int hold, int saving) {}

    private static final Map<String, Step> STEPS = Map.of(
            "wash", new Step(3, 7, 4000, 650),
            "cut", new Step(7, 12, 7000, 850),
            "pour", new Step(12, 15, 4000, 350),
            "stir", new Step(15, 23, 6000, 1100),
            "heat", new Step(15, 23, 6000, 350),
            "ladle", new Step(26, 28.5, 4000, 350),
            "garnish", new Step(28.5, 30.5, 6000, 350));
    static final Set<String> SERVICE = Set.of("water", "deliver", "clean");
    private static final Set<String> TOPPINGS = Set.of("herb", "basil", "seed", "carrot", "cream");

    public long at;
    public double progress;
    public Set<String> begun = new LinkedHashSet<>();
    public Set<String> helped = new LinkedHashSet<>();
    public List<Double> cuts = new ArrayList<>();
    public int washMask, washMs;
    public List<Garnish> garnish = new ArrayList<>();

    static boolean physical(String action) {
        return SERVICE.contains(action) || STEPS.containsKey(action);
    }

    public static void apply(IslandEntity island, WorkGesture input, long now) {
        require(input != null, "请先选择厨具");
        WorkGesture.Trace trace = input.trace();
        KitchenState k = island.getFarm().getKitchen();
        var restaurant = k.getRestaurant();
        require(restaurant.shift == null || restaurant.shift.pausedAt == 0, "餐车正在休息");
        String kind = input.kind();
        if (SERVICE.contains(kind)) {
            if (trace != null) restaurant.serve(input, trace, now);
            return;
        }
        Step step = STEPS.get(kind);
        require(step != null, "这件厨具用不了这个手势");

        // 过时回包绝不落到另一锅上。个人制作可能刚由入口处的 finish 结算，保留该结算。
        Job job = k.getJob();
        if (job == null || !input.id().equals(job.id()) || now < job.startedAt() || now >= job.readyAt()) return;
        var guest = restaurant.shift == null ? null : restaurant.shift.guests.stream()
                .filter(g -> "cook".equals(g.phase) && g.until == job.readyAt() && job.recipe().equals(g.recipe))
                .findFirst().orElse(null);
        if (restaurant.shift != null && guest == null) return;

        KitchenWork state = job.work() == null ? new KitchenWork() : job.work();
        if (state.at == 0) state.at = job.startedAt();
        double p = state.current(job, now);
        if (p * 32 < step.start - .20 || p * 32 >= step.end + (input.begin() ? 0 : .65)) return;
        long readyAt = job.readyAt();
        if (input.begin()) {
            // 调火与搅拌在同一时段，共用六秒。无须心跳续约，退出后到点自然恢复。
            String phase = kind.equals("heat") ? "stir" : kind;
            if (state.at > now || state.helped.contains(kind) || !state.begun.add(phase)) return;
            state.at = now + step.hold;
            state.progress = stable(Math.max(p, step.start / 32));
            readyAt += step.hold;
            if (guest != null) restaurant.creditWait(step.hold);
        } else {
            if (trace.ms() > now - job.startedAt() + 250) return;
            if (state.perform(input, trace, job.recipe()) && state.helped.add(kind)) {
                // 归还这一步未用的接管时间，给同一炉灶的另一项动作和继续摆盘稍留余量。
                // 上一步的迟到回包不应提前释放新步骤的接管时间。
                if (state.at > now && p * 32 >= step.start && p * 32 < step.end) {
                    long rest = switch (kind) {
                        case "stir", "heat" -> state.helped.containsAll(Set.of("stir", "heat")) ? 0 : 1800;
                        case "garnish" -> 2500;
                        default -> 0;
                    };
                    long unused = Math.max(0, state.at - now - rest);
                    state.at -= unused;
                    readyAt -= unused;
                    if (guest != null) restaurant.creditWait(-unused);
                }
                // 每道菜七步最多共省四秒，后期保留足够的出锅表演时间。
                state.progress = stable(p);
                state.at = Math.max(state.at, now);
                // 升级前已接单的顾客可能有旧版点击奖励，沿用其去重记录。
                if (guest == null || restaurant.credit(guest, kind, now))
                    readyAt -= Math.min(step.saving, (readyAt - state.at) / 5);
            }
            if (job.work() == null && state.helped.isEmpty() && state.cuts.isEmpty() && state.washMask == 0)
                return;
        }
        k.setJob(new Job(job.id(), job.recipe(), job.startedAt(), readyAt, state));
        if (guest != null) guest.until = readyAt;
    }

    private double current(Job job, long now) {
        if (now <= at) return progress;
        return progress + (1 - progress) * (now - at) / (job.readyAt() - at);
    }

    // MySQL JSON 对长小数的末位舍入可能与 Java 不同。保留足够精度，重放和跨端读取结果一致。
    private static double stable(double value) {
        return Math.rint(value * 1e9) / 1e9;
    }

    private boolean perform(WorkGesture input, WorkGesture.Trace trace, String recipe) {
        return switch (input.kind()) {
            case "wash" -> {
                if (trace.ms() < 100 || trace.length() < .18) yield false;
                // 重发相同路径不会反复累计时长。一次很快擦过大片后，允许慢慢再擦一遍。
                boolean more = (trace.mask() & ~washMask) != 0;
                washMask |= trace.mask();
                washMs = Math.min(550, more ? washMs + trace.ms() : Math.max(washMs, trace.ms()));
                yield Integer.bitCount(washMask) >= 9 && washMs >= 550;
            }
            case "cut" -> {
                double u = trace.x();
                if (!trace.cut() || u < .055 || u > .945 || cuts.size() >= 8
                        || cuts.stream().anyMatch(x -> Math.abs(x - u) < .065 - .00001)) yield false;
                cuts.add(stable(u));
                yield cuts.size() >= 3;
            }
            case "stir" -> trace.stir();
            case "heat" -> trace.heat(recipe);
            case "pour", "ladle" -> trace.pour();
            case "garnish" -> {
                String item = input.item();
                double x = trace.x(), y = trace.y(), angle = input.angle() == null ? 0 : input.angle();
                if (item == null || !TOPPINGS.contains(item) || !Double.isFinite(angle)
                        || garnish.size() >= 6 || trace.length() < .13 || trace.ms() < 100
                        || Math.hypot(x - .5, y - .5) > .5 + 1e-6
                        || garnish.stream().anyMatch(g -> Math.hypot(g.x - x, g.y - y) < .065 - .00001))
                    yield false;
                garnish.add(new Garnish(item, stable(x), stable(y), stable(angle % (2 * Math.PI))));
                yield true;
            }
            default -> false;
        };
    }
}
