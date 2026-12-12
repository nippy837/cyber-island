package com.nippy.island.nature;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.stream.LongStream;

// 同一海域共用北京时间日程。随机序列、权重和时段边界与前端 weather.js 一致。
public final class SeaWeather {

    private static final long MINUTE = 60_000L;
    private static final long DAY = 1_440 * MINUTE;
    private static final long OFFSET = 480 * MINUTE;

    // 天气依次为晴、多云、小雨、大雨、暴雨、雪、雾
    private static final String[] SKIES = {"clear", "cloudy", "drizzle", "rain", "storm", "snow", "fog"};
    private static final Set<String> WET = Set.of("drizzle", "rain", "storm");

    private static final int[][] WEIGHTS = {
            // 春
            {35, 22, 25, 10, 3, 0, 5},
            // 夏
            {41, 15, 10, 19, 12, 0, 3},
            // 秋
            {44, 24, 15, 7, 2, 0, 8},
            // 冬
            {26, 20, 8, 3, 1, 37, 5}
    };

    // 所有岛共用一个不可变日程，跨日并发首次计算时任一完整结果都可复用
    private static volatile List<Period> latest = List.of();

    private SeaWeather() {
    }

    public record Period(
            // 时段起始时间，含起始毫秒
            long start,
            // 时段结束时间，不含结束毫秒
            long end,
            // 当前天气
            String sky,
            // 前一时段的天气
            String previous,
            // 当前是否冬季
            boolean winter
    ) {

        boolean wet() {
            return WET.contains(sky);
        }

        public boolean afterRain() {
            return WET.contains(previous) && ("clear".equals(sky) || "cloudy".equals(sky));
        }

        // 由时段确定奇观，不因刷新或切换账号重抽
        public String wonder(long timestamp) {
            int draw = (int) (start / 1000 % 100);

            if (afterRain() && !night(timestamp)) {
                return draw < 8 ? "doubleRainbow" : "rainbow";
            }

            if (!"clear".equals(sky)) {
                return "";
            }

            if (!night(timestamp)) {
                return draw < 9 ? "whale" : "";
            }

            if (winter && draw < 12) {
                return "aurora";
            }

            if (draw >= 12 && draw < 24) {
                return "meteor";
            }

            if (draw >= 24 && draw < 33) {
                return "blue";
            }

            return day(timestamp) % 28 == 14 ? "moon" : "";
        }
    }

    public static boolean night(long timestamp) {
        long hour = (timestamp + OFFSET) % DAY / (60 * MINUTE);

        return hour >= 19 || hour < 6;
    }

    public static Period at(long timestamp) {
        return schedule(day(timestamp)).stream()
                .filter(period -> timestamp < period.end())
                .findFirst()
                .orElseThrow();
    }

    // 离线推演按日取得片段，不对每一场雨重复生成整天日程
    static List<Period> between(long start, long end) {
        return LongStream.rangeClosed(day(start), day(end))
                .mapToObj(SeaWeather::schedule)
                .flatMap(List::stream)
                .filter(period -> period.end() > start && period.start() < end)
                .toList();
    }

    // 播种时一次计算准确的成熟时间。雨中每秒累计 1.5 秒生长量，预览天气不参与。
    public static long readyAt(long plantedAt, long requiredMillis) {
        long current = plantedAt;
        long remaining = requiredMillis;

        while (remaining > 0) {
            Period period = at(current);
            double rate = period.wet() ? 1.5 : 1.0;
            long available = period.end() - current;
            long elapsed = (long) Math.ceil(remaining / rate);

            if (elapsed <= available) {
                return current + elapsed;
            }

            remaining -= (long) (available * rate);
            current = period.end();
        }

        return current;
    }

    private static long day(long timestamp) {
        return (timestamp + OFFSET) / DAY;
    }

    // 从春季起每周一换季，天气和季节纪念物使用同一份日历
    static int season(long timestamp) {
        return (int) ((day(timestamp) + 3) / 7 % WEIGHTS.length);
    }

    private static List<Period> schedule(long date) {
        List<Period> cached = latest;
        if (!cached.isEmpty() && day(cached.getFirst().start()) == date) {
            return cached;
        }

        //1、周一换季，以日期作种子，按需生成一天的天气
        int season = season(date * DAY - OFFSET);
        Generator random = new Generator(date);
        List<Period> result = new ArrayList<>();
        long midnight = (date + 1) * DAY - OFFSET;
        double start = midnight - DAY;
        String previous = "";

        //2、相邻时段不重复，保留浮点边界，按毫秒取整后与网页相同
        while (start < midnight) {
            String sky;

            do {
                sky = random.draw(WEIGHTS[season]);
            } while (sky.equals(previous));

            double end = midnight - start <= 12 * MINUTE
                    ? midnight : Math.min(start + (6 + random.next() * 12) * MINUTE, midnight - 6 * MINUTE);
            result.add(new Period((long) Math.ceil(start), (long) Math.ceil(end), sky, previous, season == 3));
            previous = sky;
            start = end;
        }

        List<Period> periods = List.copyOf(result);
        latest = periods;
        return periods;
    }

    // 对应 JavaScript 的 Math.imul 与无符号右移 0 位
    private static final class Generator {
        private int seed;

        private Generator(long date) {
            seed = (int) date * 0x9e3779b1;
        }

        private double next() {
            seed = 1_664_525 * seed + 1_013_904_223;
            return Integer.toUnsignedLong(seed) / 4_294_967_296.0;
        }

        private String draw(int[] weights) {
            double roll = next() * 100;

            for (int i = 0; i < weights.length; i++) {
                roll -= weights[i];

                if (roll < 0) {
                    return SKIES[i];
                }
            }

            throw new IllegalStateException("各季天气权重之和应为 100");
        }
    }
}
