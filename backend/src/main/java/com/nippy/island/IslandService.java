package com.nippy.island;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class IslandService {

    private static final ZoneId ISLAND_ZONE = ZoneId.of("Asia/Shanghai");

    // 每日签到发放的金币数
    private static final int DAILY_COINS = 30;

    // 出航最低等级
    private static final int SAILING_LEVEL = 3;

    // 签到、苹果、待办、海鸥分别获得的经验
    private static final int DAILY_XP = 10;
    private static final int APPLE_XP = 1;
    private static final int TODO_XP = 15;
    private static final int GULL_XP = 3;

    // 拾取后至少 2 分钟再来，最长 59 分钟，给接近沙滩和落地留出时间
    private static final long MIN_GULL_DELAY_MILLIS = 2 * 60_000L;
    private static final long MAX_GULL_DELAY_MILLIS = 59 * 60_000L;

    private static final SecureRandom RANDOM = new SecureRandom();

    // 摘取一颗成熟苹果的金币奖励
    private static final int APPLE_COINS = 2;

    // 每颗苹果独立生长 10 分钟
    private static final long APPLE_GROWTH_MILLIS = 10 * 60_000L;

    // 两棵苹果树在场景中的果实下标为 0 到 11
    private static final Pattern APPLE_INDEX = Pattern.compile("[0-9]|1[01]");

    // 一座岛同时保留的待办上限
    private static final int MAX_TODOS = 50;

    // 待办标题允许的最大字符数
    private static final int MAX_TITLE_LENGTH = 50;

    // 可选择的待办奖励金币数
    private static final Set<Integer> TODO_REWARDS = Set.of(10, 15, 20, 25, 30);

    // 每项现实待办额外获得的金币
    private static final int TODO_BONUS = 5;

    // 连续打卡时当天首次完成的额外奖励
    private static final int STREAK_BONUS = 5;

    // 完成记录保留最近 90 天，含今天
    private static final int HISTORY_DAYS = 90;

    // 岛名允许的最大字符数
    private static final int MAX_NAME_LENGTH = 10;

    // 排除控制字符和换行符
    private static final Pattern INVALID_TEXT = Pattern.compile("[\\p{Cc}\\p{Zl}\\p{Zp}]");

    private record Flower(
            // 成熟所需毫秒数
            long durationMillis,
            // 每次收获的金币数
            int reward,
            // 每次收获的经验值
            int xp
    ) {
    }

    private static final Map<String, Flower> FLOWERS = Map.of(
            // 雏菊
            "daisy", new Flower(180_000L, 5, 1),
            // 郁金香
            "tulip", new Flower(600_000L, 10, 2),
            // 向日葵
            "sunflower", new Flower(1_800_000L, 18, 4)
    );

    private static final Map<String, Integer> PRICES = Map.of(
            // 帐篷
            "tent", 60,
            // 气球
            "balloons", 80,
            // 风车
            "windmill", 120,
            // 小船
            "boat", 150,
            // 国王高背椅
            "throne", 120,
            // 小猫皇冠
            "crown", 60,
            // 小猫红斗篷
            "cape", 40
    );

    private final IslandMapper islandMapper;
    private final FriendService friendService;

    // 游客固定预览，不读取私人内容。仅旧存档版本供注册时确认转入
    public IslandVO preview(String guestId) {
        ZonedDateTime now = ZonedDateTime.now(ISLAND_ZONE);
        IslandEntity preview = new IslandEntity();
        preview.setCreatedOn(now.toLocalDate());
        preview.setGullItem("fries");

        if (guestId != null) {
            preview.setRevision(islandMapper.findRevision(guestId));
        }

        return toView(preview, now);
    }

    // 只允许从已登录的服务端会话取账号岛标识
    public IslandVO getIsland(String islandId) {
        ZonedDateTime now = ZonedDateTime.now(ISLAND_ZONE);

        IslandEntity island = load(islandId, now);

        // 只在天气变化、离线重返或检查点到期时保存。并发写入已先提交则返回最新存档
        if (IslandNature.advance(island, now.toInstant().toEpochMilli()) && !trySave(island)) {
            island = load(islandId, now);
        }

        return toView(island, now);
    }

    // 执行单次操作，返回生效后的完整存档
    public IslandVO apply(String islandId, IslandActionDTO action) {
        //1、校验操作和版本，丢弃已过期的请求
        require(action.type() != null && action.revision() != null && action.revision() >= 0, "请刷新小岛后重试");

        ZonedDateTime now = ZonedDateTime.now(ISLAND_ZONE);
        IslandEntity island = load(islandId, now);

        if (island.getRevision() != action.revision()) {
            throw conflict();
        }

        //2、在同一次存档内推演自然环境、价格、收益和成熟时间
        IslandNature.advance(island, now.toInstant().toEpochMilli());
        String value = action.value() == null ? "" : action.value().strip();

        switch (action.type()) {
            case RENAME -> rename(island, value);
            case CHECK_IN -> checkIn(island, now);
            case PLANT -> plant(island, value, now);
            case HARVEST -> harvest(island, value, now);
            case BUY -> buy(island, value);
            case TOGGLE -> toggle(island, value);
            case PICK_APPLE -> pickApple(island, value, now);
            case ADD_TODO -> addTodo(island, value, action);
            case COMPLETE_TODO -> completeTodo(island, value, now);
            case DELETE_TODO -> deleteTodo(island, value);
            case PICK_GULL -> pickGull(island, now);
        }

        //3、用一次带版本约束的写入保存全部变化，避免双击或多窗口重复领取
        island.getLife().setLastSeen(now.toInstant().toEpochMilli());
        save(island);

        return toView(island, now);
    }

    // 生活玩法与原有小岛操作共用同一份存档和版本
    public IslandVO life(String islandId, LifeDTO input) {
        //1、校验登录岛主的当前版本
        require(input.type() != null && input.revision() != null && input.revision() > 0, "请刷新小岛后重试");
        ZonedDateTime now = ZonedDateTime.now(ISLAND_ZONE);
        IslandEntity island = load(islandId, now);

        if (island.getRevision() != input.revision()) {
            throw conflict();
        }

        //2、先按真实天气结算离线变化，再决定本次操作能否生效
        IslandNature.advance(island, now.toInstant().toEpochMilli());
        LifeService.apply(island, input, now);

        //3、操作与奖励一起保存，失败时不部分写入
        island.getLife().setLastSeen(now.toInstant().toEpochMilli());
        save(island);

        return toView(island, now);
    }

    // 拜访仅返回好友公开场景，不修改任何一方的存档
    public VisitVO visit(IslandOwner owner, VisitDTO input) {
        //1、出航前检查本人存档版本、等级和帆船状态
        require(input.revision() != null && input.revision() > 0, "请刷新小岛后重试");
        ZonedDateTime now = ZonedDateTime.now(ISLAND_ZONE);
        IslandEntity home = load(owner.islandId(), now);

        if (home.getRevision() != input.revision()) {
            throw conflict();
        }

        checkSailing(home);

        //2、只允许访问已确认的好友，不能通过直接填写昵称绕过审核
        String other = AccountService.normalizeUsername(input.username());
        require(!owner.username().equals(other), "你已经在自己的小岛上了");
        IslandEntity target = friendService.destination(owner.username(), other);

        //3、仅投影公开场景字段，不向访客返回对方的个人存档
        return new VisitVO(toView(home, now), publicScene(other, target, now));
    }

    // 出发和每次停靠同步共用规则，收起帆船后不能留在好友家
    void checkSailing(IslandEntity home) {
        require(home != null, "请重新登录后再出航");
        require(home.level() >= SAILING_LEVEL, "达到 3 级后才能出航");
        require(home.getOwned().contains("boat"), "请先在商店买下帆船");
        require(home.getPlaced().contains("boat"), "请先在背包里摆放帆船");
    }

    // 初次到访与同岛同步共用公开白名单
    public VisitVO.Destination publicScene(String username, IslandEntity target, ZonedDateTime now) {
        long day = ChronoUnit.DAYS.between(target.getCreatedOn(), now.toLocalDate()) + 1;

        long timestamp = now.toInstant().toEpochMilli();
        LifeState.Scene scene = target.getLife().scene(timestamp, target.getPlaced());
        return new VisitVO.Destination(username, target.getName(), day, target.getPlots(), target.getPlaced(),
                target.getAppleReadyAt(), timestamp, target.level(), scene);
    }

    private IslandEntity load(String islandId, ZonedDateTime now) {
        IslandEntity island = islandMapper.findByIslandId(islandId);

        require(island != null, "账号小岛不存在，请重新登录");

        // 首次读取时分配礼物，并发登录以数据库为准
        if (island.getGullItem() == null) {
            islandMapper.initializeGull(islandId, island.getRevision(), nextGullItem());
            island = islandMapper.findByIslandId(islandId);

            if (island == null || island.getGullItem() == null) {
                throw conflict();
            }
        }

        // 查询时隐藏过期记录，在下次用户操作保存时一并清理
        String earliest = now.toLocalDate().minusDays(HISTORY_DAYS - 1L).toString();
        island.getHistory().removeIf(entry -> entry.date().compareTo(earliest) < 0);

        return island;
    }

    private void save(IslandEntity island) {
        if (!trySave(island)) {
            throw conflict();
        }
    }

    private boolean trySave(IslandEntity island) {
        //1、更新内存中的版本号，保留原版本用于数据库校验
        long revision = island.getRevision();
        island.setRevision(revision + 1);

        //2、所有操作共用版本约束，旧页面不能覆盖新存档
        return islandMapper.updateIfUnchanged(island, revision) == 1;
    }

    private String nextGullItem() {
        int roll = RANDOM.nextInt(100);

        // 薯条 40%，面包屑 40%，鱼竿 15%，钻石 5%
        if (roll < 40) {
            return "fries";
        }

        if (roll < 80) {
            return "crumbs";
        }

        return roll < 95 ? "rod" : "diamond";
    }

    private void pickGull(IslandEntity island, ZonedDateTime now) {
        //1、按服务端时间检查本轮物品是否可以领取
        long timestamp = now.toInstant().toEpochMilli();
        require(timestamp >= island.getGullReadyAt(), "海鸥还在路上，请稍等");

        //2、只发放存档中的物品和经验，独立抽取下次物品
        island.getLife().discover("gull");
        island.getLife().addEntry(timestamp, "海鸥从远处捎来一份小礼物。");
        island.getCollection().merge(island.getGullItem(), 1, Integer::sum);
        island.setXp(island.getXp() + GULL_XP);
        island.setGullItem(nextGullItem());

        //3、只在领取成功时抽取下次到访时间，刷新和离线不会重新计时
        long delay = RANDOM.nextLong(MIN_GULL_DELAY_MILLIS, MAX_GULL_DELAY_MILLIS + 1);
        island.setGullReadyAt(timestamp + delay);
    }

    private void rename(IslandEntity island, String name) {
        //1、按 Unicode 码点统计岛名长度
        int length = name.codePointCount(0, name.length());
        require(!name.isBlank() && length <= MAX_NAME_LENGTH, "岛名请填写 1 到 10 个字");
        require(!INVALID_TEXT.matcher(name).find(), "岛名不能包含换行或控制字符");

        island.setName(name);
    }

    private void checkIn(IslandEntity island, ZonedDateTime now) {
        require(!now.toLocalDate().equals(island.getClaimedOn()), "今天的奖励已经领过了");

        island.setCoins(island.getCoins() + DAILY_COINS);
        island.setXp(island.getXp() + DAILY_XP);
        island.setClaimedOn(now.toLocalDate());
    }

    private void plant(IslandEntity island, String kind, ZonedDateTime now) {
        //1、检查种子和花圃空位
        Flower flower = FLOWERS.get(kind);
        require(flower != null, "请选择一种花");

        int index = island.getPlots().indexOf(null);
        require(index >= 0, "花圃已满，收获后再来种吧");

        //2、使用服务端时间记录开花时刻
        long readyAt = SeaWeather.readyAt(now.toInstant().toEpochMilli(), flower.durationMillis());
        island.getPlots().set(index, new Plot(kind, readyAt));
    }

    private void harvest(IslandEntity island, String value, ZonedDateTime now) {
        //1、确认花圃位置与开花时间
        require(value.length() == 1 && value.charAt(0) >= '0' && value.charAt(0) <= '2', "请选择有效的花圃");

        int index = Integer.parseInt(value);
        Plot plot = island.getPlots().get(index);
        require(plot != null, "这里还没有种花");
        require(now.toInstant().toEpochMilli() >= plot.readyAt(), "花还没开，再等一会儿吧");

        //2、发放收益并腾出花圃
        Flower flower = FLOWERS.get(plot.kind());
        island.setCoins(island.getCoins() + flower.reward());
        island.setXp(island.getXp() + flower.xp());
        island.setHarvests(island.getHarvests() + 1);
        island.getLife().setFlowers(island.getLife().getFlowers() + 1);
        island.getPlots().set(index, null);
    }

    private void buy(IslandEntity island, String item) {
        Integer price = PRICES.get(item);
        require(price != null, "请选择商店里的装饰");
        require(!island.getOwned().contains(item), "已经拥有这件装饰了");
        require(island.getCoins() >= price, "金币不够，收获鲜花可以获得金币");

        island.setCoins(island.getCoins() - price);
        island.getOwned().add(item);
        LayoutService.placePurchase(island, item);
    }

    private void toggle(IslandEntity island, String item) {
        require(island.getOwned().contains(item), "请先购买这件装饰");

        // 可移动的摆件和布置面板共用收纳、放回和撤销规则
        if (LayoutService.isDecoration(item)) {
            LifeDTO.Type type = island.getPlaced().contains(item) ? LifeDTO.Type.STOW : LifeDTO.Type.RESTORE;
            LayoutService.apply(island, type, item);
            return;
        }

        if (!island.getPlaced().remove(item)) {
            island.getPlaced().add(item);
        }
    }

    private void pickApple(IslandEntity island, String value, ZonedDateTime now) {
        //1、按果实下标检查独立的成熟时间
        require(APPLE_INDEX.matcher(value).matches(), "请选择树上的苹果");

        int index = Integer.parseInt(value);
        long timestamp = now.toInstant().toEpochMilli();
        require(island.getAppleReadyAt().get(index) <= timestamp, "这颗苹果还在长大，等它变红再摘吧");

        //2、在同一次存档中发放金币并记录下次成熟时间
        island.setCoins(island.getCoins() + APPLE_COINS);
        island.setXp(island.getXp() + APPLE_XP);
        island.getAppleReadyAt().set(index, timestamp + APPLE_GROWTH_MILLIS);
    }

    private void addTodo(IslandEntity island, String title, IslandActionDTO action) {
        //1、限制清单大小、标题和可选奖励
        require(island.getTodos().size() < MAX_TODOS, "最多保留 50 项待办，请先移除不需要的待办");
        require(!title.isBlank() && title.codePointCount(0, title.length()) <= MAX_TITLE_LENGTH,
                "待办标题请填写 1 到 50 个字");
        require(!INVALID_TEXT.matcher(title).find(), "待办标题不能包含换行或控制字符");

        int reward = action.reward() == null ? 10 : action.reward();
        require(TODO_REWARDS.contains(reward), "请选择有效的金币奖励");

        //2、使用独立编号，避免同名待办相互影响
        String id = UUID.randomUUID().toString();
        boolean daily = Boolean.TRUE.equals(action.daily());
        String category = LifeService.category(action.category());
        island.getTodos().addFirst(new IslandEntity.Todo(id, title, reward, daily, null, category));
    }

    private void completeTodo(IslandEntity island, String id, ZonedDateTime now) {
        LocalDate date = now.toLocalDate();
        //1、只查找当前小岛的待办，按北京时间检查是否重复完成
        String today = date.toString();
        IslandEntity.Todo todo = island.getTodos().stream()
                .filter(item -> item.id().equals(id))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "找不到这项待办"));

        require(!todo.done(today), "这项待办已经完成了");

        //2、只有连续打卡的当天第一项待办可获得额外奖励
        List<IslandEntity.Completion> history = island.getHistory();
        boolean firstToday = history.isEmpty() || !today.equals(history.getFirst().date());
        int days = streak(island, date) + (firstToday ? 1 : 0);
        int bonus = firstToday && days > 1 ? STREAK_BONUS : 0;
        int reward = todo.reward() + TODO_BONUS + bonus;

        //3、同时更新待办、完成记录与金币，删除待办也保留打卡记录
        int index = island.getTodos().indexOf(todo);
        String category = LifeService.category(todo.category());
        island.getTodos().set(index, new IslandEntity.Todo(id, todo.title(), todo.reward(), todo.daily(), today, category));
        LifeService.recordActivity(island.getLife(), category, now.toInstant().toEpochMilli());
        island.setCoins(island.getCoins() + reward);
        island.setXp(island.getXp() + TODO_XP);
        history.addFirst(new IslandEntity.Completion(today, todo.title(), reward, bonus, days));

        // 反复新建和移除时也要限制单条存档的体积
        if (history.size() > MAX_TODOS * HISTORY_DAYS) {
            history.removeLast();
        }
    }

    private void deleteTodo(IslandEntity island, String id) {
        boolean removed = island.getTodos().removeIf(item -> item.id().equals(id));

        require(removed, "找不到这项待办");
    }

    private int streak(IslandEntity island, LocalDate date) {
        if (island.getHistory().isEmpty()) {
            return 0;
        }

        IslandEntity.Completion latest = island.getHistory().getFirst();
        boolean ongoing = latest.date().equals(date.toString()) || latest.date().equals(date.minusDays(1).toString());

        return ongoing ? latest.streak() : 0;
    }

    private IslandVO toView(IslandEntity island, ZonedDateTime now) {
        long day = ChronoUnit.DAYS.between(island.getCreatedOn(), now.toLocalDate()) + 1;
        boolean claimed = now.toLocalDate().equals(island.getClaimedOn());
        String today = now.toLocalDate().toString();

        // 每日重复的待办按当前日期展示，无需定时任务重置
        List<IslandVO.Todo> todos = island.getTodos().stream()
                .map(todo -> new IslandVO.Todo(todo.id(), todo.title(), todo.reward(), todo.daily(),
                        todo.done(today), LifeService.category(todo.category())))
                .toList();

        List<IslandVO.Completion> history = island.getHistory().stream()
                .map(entry -> new IslandVO.Completion(entry.date(), entry.title(), entry.reward(), entry.bonus()))
                .toList();

        return new IslandVO(island.getName(), island.getCoins(), island.getXp(), island.level(),
                island.getGullItem(), island.getGullReadyAt(), island.getCollection(), island.getLife(),
                day, island.getRevision(), claimed,
                island.getHarvests(), island.getPlots(), island.getOwned(), island.getPlaced(),
                island.getAppleReadyAt(), todos, history, today, streak(island, now.toLocalDate()),
                now.toInstant().toEpochMilli());
    }

    private void require(boolean valid, String message) {
        if (!valid) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
        }
    }

    private ResponseStatusException conflict() {
        return new ResponseStatusException(HttpStatus.CONFLICT, "小岛有新变化，请刷新后重试");
    }
}
