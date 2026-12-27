package com.nippy.island.nature;

import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.LifeState;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static com.nippy.island.common.Rules.invalid;
import static com.nippy.island.common.Rules.require;
import static java.util.Map.entry;

// 用最近检查点推演天气、潮汐和动物。每次只在玩家上线或操作时结算。
public final class IslandNature {

    // 纪念树从登岛第一个自然日开始生长
    public static final int TREE_DAYS = 7;

    private static final long MINUTE = 60_000L;
    private static final long HOUR = 60 * MINUTE;
    private static final long DAY = 24 * HOUR;
    private static final ZoneId ISLAND_ZONE = ZoneId.of("Asia/Shanghai");
    // 跨过一个、七个北京时间自然日，兔子、狐狸就会入住
    private static final int BUNNY_DAYS = 1;
    private static final int FOX_DAYS = 7;
    private static final SecureRandom RANDOM = new SecureRandom();

    // 离岛后仍会留在原地的物件与动物
    private static final Set<String> RESIDENTS = Set.of("shell", "wood", "chest", "wildflower", "bunny", "fox",
            "rareShell");

    private static final List<String> PERSONALITIES = List.of("clingy", "foodie", "shy", "playful", "cool");

    // 春夏秋冬各一件，收藏记录随图鉴永久保存
    private static final List<String> KEEPSAKES = List.of("springBlossom", "summerStar", "autumnLeaf", "winterFlake");

    private static final Map<String, String> WONDERS = Map.of(
            "aurora", "极光铺满了海湾",
            "meteor", "流星一颗接一颗掠过灯塔",
            "rainbow", "雨停了，海上架起一道彩虹",
            "doubleRainbow", "雨后，海上出现了罕见的双彩虹",
            "whale", "一头鲸从小岛旁边游过",
            "blue", "浪尖亮起了蓝色的荧光",
            "moon", "今晚的月亮格外大，海面满是月光"
    );

    private static final Map<String, String> WILDLIFE = Map.ofEntries(
            entry("snail", "蜗牛在雨中慢慢爬过草地。"),
            entry("frog", "池边传来一声清脆的蛙鸣。"),
            entry("puddle", "雨水在门前积成了一面小镜子。"),
            entry("bunny", "小兔子竖起耳朵，歪头打了个招呼。"),
            entry("fox", "小狐狸已经把松林当成自己的家。"),
            entry("wildflower", "草丛里新开了一朵小花。"),
            entry("snowman", "雪人的鼻子冻得通红。"),
            entry("butterfly", "一只蝴蝶落在花瓣上。"),
            entry("firefly", "花丛里有一闪一闪的小灯。"),
            entry("ship", "雾里有一艘陌生小船向灯塔驶来。"),
            entry("bee", "花圃边的小蜜蜂正把花粉揉成小圆球。"),
            entry("mushroom", "雨停了，草叶下探出一簇红伞菇。"),
            entry("otter", "小水獭抱着贝壳，仰面漂过鱼缸。"),
            entry("springBlossom", "把春日的樱花签夹进了图鉴。"),
            entry("summerStar", "夏潮送来一颗金海星，已经收进图鉴。"),
            entry("autumnLeaf", "把一片枫叶收进图鉴，留下了秋天。"),
            entry("winterFlake", "一枚不会融化的雪晶，留在了冬日那一页。")
    );

    private IslandNature() {
    }

    public static boolean advance(IslandEntity island, long now) {
        //1、首次到访只建立检查点。游客预览和访问别人的小岛都不调用这里
        LifeState life = island.getLife();
        long gap = now - life.getLastSeen();
        boolean first = life.getLastSeen() == 0;
        SeaWeather.Period period = SeaWeather.at(now);
        boolean due = now >= life.getNextTideAt();
        boolean newWeather = life.getWeatherUntil() != period.end();
        String wonder = period.wonder(now);

        if (first) {
            life.setPersonality(PERSONALITIES.get(RANDOM.nextInt(PERSONALITIES.size())));
            life.setGreetAt(now);
            life.addMemory(now, life.getCatName() + "在小屋门口第一次见到了你。");
            add(life, "shell");
            // 阁楼比第一条远航更早解锁，海边先留一份木材，避免升级要靠随机潮汐。
            add(life, "wood");
        } else if (gap >= 10 * MINUTE) {
            returnHome(life, now, gap);
        }

        // 常回家的岛主按岛龄迎来居民。离开再久也只留一份入住记忆
        LocalDate today = Instant.ofEpochMilli(now).atZone(ISLAND_ZONE).toLocalDate();
        long age = island.getCreatedOn() == null ? 0 : ChronoUnit.DAYS.between(island.getCreatedOn(), today);
        boolean arrived = settleResidents(life, now, age, first ? 0 : gap);
        boolean grew = growTree(life, age, now);

        //2、新潮汐只结算一次，未拾取的物品保留。天气切换能留下新的痕迹
        if (!first && due) {
            String loot = RANDOM.nextBoolean() ? "shell" : "wood";
            if (add(life, loot)) {
                String entry = "shell".equals(loot) ? "退潮后，沙滩上留下了贝壳。" : "海浪送来一块漂流木。";
                life.addEntry(life.getNextTideAt(), entry);
            }
        }

        if (newWeather && "storm".equals(period.previous()) && add(life, "chest")) {
            life.addEntry(first ? now : period.start(), "暴雨过后，浪花把一个宝箱推上沙滩。");
        }

        if (newWeather && period.afterRain() && add(life, "rareShell")) {
            life.addEntry(first ? now : period.start(), "雨后的沙滩上有一枚彩虹贝壳。");
        }

        if (!wonder.isEmpty() && life.discover(wonder)) {
            life.addMemory(now, WONDERS.get(wonder) + "。");
        }

        //3、平时只在场景变化或检查点到期时落库，多个页面不会重复获得奖励
        List<String> visible = visible(island, period, now);
        boolean changed = grew || arrived || first || gap >= 5 * MINUTE || due || newWeather
                || !wonder.equals(life.getWonder()) || !visible.equals(life.getEnvironment());

        if (due) {
            life.setNextTideAt(now + RANDOM.nextLong(30 * MINUTE, 90 * MINUTE));
        }

        if (changed) {
            life.setEnvironment(visible);
            life.setLastSeen(now);
            life.setWeatherUntil(period.end());
            life.setWonder(wonder);
        }

        return changed;
    }

    // 按北京时间岛龄推算生长，不依赖登录次数，跨过多天也只归档一次
    private static boolean growTree(LifeState life, long age, long now) {
        life.setTreeMatured(false);
        if (life.getArchivedGoals() > 0) {
            return false;
        }

        int days = Math.clamp(age + 1, 1, TREE_DAYS);
        if (days < TREE_DAYS) {
            boolean changed = life.getTreeDays() != days || life.getTreeTarget() != TREE_DAYS;
            life.setTreeDays(days);
            life.setTreeTarget(TREE_DAYS);

            return changed;
        }

        life.setTreeMatured(true);
        life.setArchivedGoals(1);
        life.setTreeDays(0);
        life.setTreeTarget(0);
        life.addMemory(now, "初遇纪念树长成了，去「生活 → 纪念树」给它选个家吧。");

        return true;
    }

    // 未到场的历史天气只取最近一天，离开数年也无需逐分钟重演
    private static void returnHome(LifeState life, long now, long gap) {
        long start = Math.max(life.getLastSeen(), now - DAY);
        long storm = 0;
        long rain = 0;

        for (SeaWeather.Period past : SeaWeather.between(start, now)) {
            if ("storm".equals(past.sky()) && past.end() <= now) {
                storm = past.end();
            }
            if (past.wet() && past.start() >= start) {
                rain = past.start();
            }
        }

        if (rain > 0) {
            life.addEntry(rain, "一场雨浇过花圃和菜园，花和菜都长得更快了。");
        }
        if (storm > 0 && add(life, "chest")) {
            life.addEntry(storm, "暴雨在海边留下一个小宝箱。");
        }
        if (gap >= 30 * MINUTE && add(life, "shell")) {
            life.addEntry(now - 15 * MINUTE, "潮水退去了，沙滩上多了一枚贝壳。");
        }
        if (gap >= 3 * HOUR && add(life, "wildflower")) {
            life.addEntry(now - 2 * HOUR, "一簇野花悄悄开了。");
        }
        if (gap >= 8 * HOUR && add(life, "wood")) {
            life.addEntry(now - 4 * HOUR, "岸边多了一段漂流木。");
        }
        if (gap >= DAY) {
            life.setLastAwayDays(gap / DAY);
        }

        life.setGreetAt(now);
        String message = gap >= DAY ? "好久不见，我一直帮你看着家呢。" : "听到你的脚步声，我就跑过来啦。";
        life.setCatHint(message);
        life.addEntry(now, life.getCatName() + "来迎接你了。");
    }

    private static boolean settleResidents(LifeState life, long now, long age, long gap) {
        boolean bunny = (age >= BUNNY_DAYS || gap >= DAY) && add(life, "bunny");
        boolean fox = (age >= FOX_DAYS || gap >= FOX_DAYS * DAY) && add(life, "fox");

        if (bunny) {
            life.addMemory(gap >= DAY ? now - DAY / 2 : now, "一只小兔子从远处跑来安了家。");
        }
        if (fox) {
            life.addMemory(gap >= FOX_DAYS * DAY ? now - 2 * DAY : now, "一只小狐狸决定留在岛上。");
        }

        return bunny || fox;
    }

    // 已离线岛主的天气也能实时变化，访客看景不结算物资或日记
    public static List<String> visible(IslandEntity island, SeaWeather.Period period, long now) {
        LifeState life = island.getLife();
        List<String> environment = new ArrayList<>(life.getEnvironment());
        boolean keepSnowman = "snow".equals(period.sky()) && life.getWeatherUntil() == period.end();
        environment.removeIf(id -> !RESIDENTS.contains(id) && !("snowman".equals(id) && keepSnowman));
        environment.add(KEEPSAKES.get(SeaWeather.season(now)));

        // 雨后蘑菇、开花引来的蜜蜂、鱼群引来的水獭均由真实场景决定
        if (period.afterRain()) {
            environment.add("mushroom");
        }
        boolean flowering = island.getPlots().stream().anyMatch(plot -> plot != null && plot.readyAt() <= now);
        boolean growing = island.getFarm().getBeds().stream().anyMatch(java.util.Objects::nonNull);
        if ((flowering || growing || life.getAreas().contains("garden")) && !SeaWeather.night(now)
                && ("clear".equals(period.sky()) || "cloudy".equals(period.sky()))) {
            environment.add("bee");
        }
        if (!life.getTank().isEmpty() || life.getAreas().contains("aquarium")) {
            environment.add("otter");
        }

        if (period.wet() || period.afterRain()) {
            environment.add("puddle");
            environment.add("drizzle".equals(period.sky()) ? "snail" : "frog");
        }

        if ("fog".equals(period.sky())) {
            environment.add("ship");
        }

        if (!period.winter() && "clear".equals(period.sky()) && !SeaWeather.night(now)) {
            environment.add("butterfly");
        }

        if (!period.winter() && ("clear".equals(period.sky()) || "cloudy".equals(period.sky()))
                && SeaWeather.night(now)) {
            environment.add("firefly");
        }

        return environment;
    }

    private static boolean add(LifeState life, String id) {
        if (life.getEnvironment().contains(id)) {
            return false;
        }

        life.getEnvironment().addFirst(id);
        return true;
    }

    public static void collect(IslandEntity island, String id, long now) {
        LifeState life = island.getLife();
        require(life.getEnvironment().contains(id), "海边已经变了，看看现在有什么吧");

        //1、动物和植物只在首次发现时发奖，重复观察交给场景展示问候
        if (WILDLIFE.containsKey(id)) {
            String message = WILDLIFE.get(id);
            island.setFeedback(message);
            if (life.discover(id)) {
                island.setXp(island.getXp() + 2);
                life.addMemory(now, message);
            }

            return;
        }

        //2、实物消耗一次，交互结果由本次拾取直接生成，日记归档不参与反馈
        String message = pickUp(island, id);
        life.getEnvironment().remove(id);
        life.discover(id);
        island.setFeedback(message);
        island.setXp(island.getXp() + 2);
        life.addEntry(now, message);
    }

    private static String pickUp(IslandEntity island, String id) {
        LifeState life = island.getLife();

        return switch (id) {
            case "shell" -> {
                life.setShells(life.getShells() + 1);
                yield "拾到一枚海边的贝壳。";
            }
            case "wood" -> {
                life.setWood(life.getWood() + 1);
                yield "捡到一块可以建屋的漂流木。";
            }
            case "rareShell" -> {
                life.setShells(life.getShells() + 3);
                island.setCoins(island.getCoins() + 5);
                yield "彩虹贝壳换来 3 枚贝壳和 5 金币。";
            }
            case "chest" -> {
                int coins = RANDOM.nextInt(12, 31);
                boolean diamond = RANDOM.nextInt(5) == 0;
                island.setCoins(island.getCoins() + coins);

                if (diamond) {
                    island.getCollection().merge("diamond", 1, Integer::sum);
                }

                yield "打开宝箱，得到 " + coins + " 金币" + (diamond ? "和 1 颗钻石。" : "。");
            }
            default -> throw invalid("这件物品不能拾取");
        };
    }

    public static void snowman(IslandEntity island, long now) {
        require("snow".equals(SeaWeather.at(now).sky()), "等岛上真正下雪时再堆雪人吧");
        LifeState life = island.getLife();
        require(add(life, "snowman"), "这场雪已经有雪人啦");
        life.discover("snowman");
        life.addEntry(now, "堆好一个小雪人，等着朋友们来合影。");
        island.setXp(island.getXp() + 5);
    }

    public static void wish(IslandEntity island, long now, String today) {
        LifeState life = island.getLife();
        boolean stargazing = SeaWeather.night(now) && (life.getAreas().contains("observatory")
                || life.getHouseLevel() >= 3 && "clear".equals(SeaWeather.at(now).sky()));
        require("meteor".equals(life.getWonder()) || stargazing, "晴夜来阁楼许愿，升级观星镜后阴雨夜也可以");
        require(!today.equals(life.getWishDate()), "今天许下的心愿已经被星空收好了");

        life.setWishDate(today);
        island.getCollection().merge("diamond", 1, Integer::sum);
        life.addEntry(now, "向星星许下了心愿，捡到 1 颗星光钻石。");
    }
}
