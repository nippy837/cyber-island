package com.nippy.island.social;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import com.nippy.island.account.AccountService;
import com.nippy.island.account.IslandOwner;
import com.nippy.island.album.AlbumService;
import com.nippy.island.decoration.ShopService;
import com.nippy.island.diary.DiaryEntry;
import com.nippy.island.diary.DiaryService;
import com.nippy.island.farming.FarmingService;
import com.nippy.island.fishing.FishingService;
import com.nippy.island.home.IslandMapper;
import com.nippy.island.home.IslandService;
import com.nippy.island.home.IslandStore;
import com.nippy.island.home.IslandVO;
import com.nippy.island.home.model.CatLook;
import com.nippy.island.home.model.FarmState;
import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.LifeState;
import com.nippy.island.home.model.TravelAvatar;
import com.nippy.island.inventory.InventoryEntity;
import com.nippy.island.inventory.InventoryService;
import com.nippy.island.wallet.WalletEntity;
import com.nippy.island.wallet.WalletService;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import static com.nippy.island.common.Rules.require;

@Service
@RequiredArgsConstructor
public class HarborService {

    // 只有短时在线状态保存在单实例内存，访问记录、留言和物品保存在 MySQL
    public static final int SAILING_LEVEL = 3;
    private static final long ONLINE_MILLIS = 16_000L;
    private static final long WAVE_MILLIS = 6_000L;
    private static final ZoneId ZONE = ZoneId.of("Asia/Shanghai");
    private final Map<String, Berth> berths = new ConcurrentHashMap<>();

    private final IslandMapper islandMapper;
    private final InventoryService inventoryService;
    private final DiaryService diaryService;
    private final AlbumService albumService;
    private final VisitMapper visitMapper;
    private final IslandStore store;
    private final IslandService islandService;
    private final FriendService friendService;
    private final WalletService walletService;

    public record Interaction(
            // 拜访中的岛主昵称
            String username,
            // 互动方式
            Activity type,
            // 信件内容或鱼种
            String value,
            // 互动前本人的存档版本
            Long revision,
            // 偷菜只传选中的地块和所见的作物，不接受价格
            FarmingService.CropClaim crop
    ) {
    }

    public enum Activity {
        // 从好友已成熟的花或菜中领取一半金币
        STEAL,
        // 给花圃和菜园浇水
        WATER,
        // 用面包屑喂猫
        FEED,
        // 留下一封信
        LETTER,
        // 赠送一条鱼
        FISH,
        // 赠送一朵鲜花
        FLOWER,
        // 赠送一枚贝壳
        SHELL
    }

    @Transactional(rollbackFor = Exception.class)
    public VisitVO arrive(IslandOwner owner, VisitDTO input) {
        //1、同时验证岛主版本、船只、等级与好友关系
        ZonedDateTime now = ZonedDateTime.now(ZONE);
        IslandEntity home = store.load(owner.islandId(), input.revision());
        IslandVO view = islandService.full(home, now);
        checkSailing(home);
        String host = AccountService.normalizeUsername(input.username());
        require(!owner.username().equals(host), "你已经在自己的小岛上了");
        IslandEntity target = friendService.destination(owner.username(), host);

        //2、当日首次到访只写独立记录，不改变被访岛的游戏版本
        if (mark(target, owner.username(), "VISIT", now)) {
            write(target, now, owner.username() + " 乘船来过你的岛。");
            albumService.milestone(target, now, AlbumService.Moment.FRIEND);
        }

        return new VisitVO(view, SceneView.of(host, target, now));
    }

    @Transactional(rollbackFor = Exception.class)
    public VisitVO interact(IslandOwner owner, Interaction input) {
        //1、会话决定发起方，已返航、移除好友或收船后不能互动
        require(input.type() != null, "请选择要做的事");
        ZonedDateTime now = ZonedDateTime.now(ZONE);
        String host = AccountService.normalizeUsername(input.username());
        require(!owner.username().equals(host), "只能拜访好友的小岛");
        checkDocked(owner, host, berths.get(owner.username()), now.toInstant().toEpochMilli());
        IslandEntity home = store.load(owner.islandId(), input.revision());
        Map<String, InventoryEntity> items = inventoryService.load(home);
        checkSailing(home);
        IslandEntity scene = friendService.destination(owner.username(), host);
        IslandEntity target = store.load(scene.getIslandId());
        // 偷菜以地块和茬次去重，和赠礼的每日次数相互独立。
        boolean stealing = input.type() == Activity.STEAL;
        if (!stealing) {
            require(mark(target, owner.username(), input.type().name(), now), "今天已经做过这件事了，明天再来吧");
        }
        WalletEntity wallet = stealing ? walletService.load(home) : null;

        //2、信件无须修改任一游戏版本，赠送物品时按固定顺序保存双方变更
        String text = transfer(home, target, input, now.toInstant().toEpochMilli());
        if (input.type() != Activity.LETTER) {
            if (input.type() == Activity.WATER) {
                store.save(target);
            } else {
                List.of(home, target).stream().sorted(Comparator.comparing(IslandEntity::getIslandId))
                        .forEach(store::save);
                if (stealing) {
                    walletService.settle(home, wallet, "好友岛偷菜", now.toInstant().toEpochMilli());
                } else {
                    inventoryService.save(home, items);
                }
            }
        }

        //3、双方各自收到一条私密记录。失败时去重、扣除和到账一并回滚
        write(target, now, owner.username() + " " + text);
        write(home, now, "在 " + host + " 的小岛上，" + text);
        target.setPlaced(scene.getPlaced());
        target.getLife().setHidden(scene.getLife().getHidden());
        target.getLife().setLayout(scene.getLife().getLayout());

        return new VisitVO(islandService.full(store.load(owner.islandId()), now), SceneView.of(host, target, now));
    }

    private void checkSailing(IslandEntity home) {
        require(home != null, "请重新登录后再出航");
        require(home.getFarm().getKitchen().getRestaurant().shift == null, "小猫还在招待客人，打烊后再出航吧");
        require(home.level() >= SAILING_LEVEL, "达到 " + SAILING_LEVEL + " 级后才能出航");
        require(home.getOwned().contains("boat"), "请先在商店买下帆船");
        require(home.getPlaced().contains("boat"), "请先在背包里摆放帆船");
    }

    private void write(IslandEntity island, ZonedDateTime now, String text) {
        DiaryEntry entry = new DiaryEntry(now.toInstant().toEpochMilli(), text, DiaryEntry.Kind.SOCIAL);
        diaryService.append(island.getIslandId(), entry);
    }

    private String transfer(IslandEntity home, IslandEntity target, Interaction input, long now) {
        LifeState from = home.getLife();
        LifeState to = target.getLife();
        String value = input.value() == null ? "" : input.value().strip();

        return switch (input.type()) {
            case STEAL -> {
                FarmingService.Share share = FarmingService.steal(target, input.crop(), now);
                home.setCoins(home.getCoins() + share.coins());
                yield "偷走了" + share.name() + "的 " + share.coins()
                        + " 金币，岛主收获时还可得 " + share.remaining() + " 金币。";
            }
            case LETTER -> {
                require(!value.isBlank() && value.codePointCount(0, value.length()) <= 100
                        && value.codePoints().noneMatch(Character::isISOControl), "请写一封 1 到 100 字的短信");
                yield "留了一封信「" + value + "」";
            }
            case WATER -> {
                FarmingService.water(target, now);
                yield "帮花圃和菜园浇了水，剩余时间缩短了四分之一。";
            }
            case FEED -> {
                var kitchen = target.getFarm().getKitchen();
                require(kitchen.getRestaurant().shift == null, "小猫正在招待客人，稍后再来吧");
                var job = kitchen.getJob();
                require(job == null || job.readyAt() <= now, "小猫正在掌勺，稍后再来吧");
                int count = home.getCollection().getOrDefault("crumbs", 0);
                require(count > 0, "还没有面包屑，留意海鸥送的礼物");
                home.getCollection().put("crumbs", count - 1);
                to.setBond(to.getBond() + 1);
                yield "喂了 " + to.getCatName() + " 一点面包屑，亲密度 +1。";
            }
            case FLOWER -> {
                require(from.getFlowers() > 0, "先在自己的岛上收获一朵花");
                from.setFlowers(from.getFlowers() - 1);
                to.setFlowers(to.getFlowers() + 1);
                yield "留下一朵鲜花。";
            }
            case SHELL -> {
                require(from.getShells() > 0, "先去沙滩找一枚贝壳");
                from.setShells(from.getShells() - 1);
                to.setShells(to.getShells() + 1);
                yield "送来一枚贝壳。";
            }
            case FISH -> {
                String fish = FishingService.fishName(value);
                int count = from.getFish().getOrDefault(value, 0);
                require(count > 0, "鱼篓里没有这条鱼");
                from.getFish().put(value, count - 1);
                to.getFish().merge(value, 1, Integer::sum);
                to.discover(value);
                yield "送来一条" + fish + "，已放入鱼篓。";
            }
        };
    }

    private boolean mark(IslandEntity island, String guest, String action, ZonedDateTime now) {
        VisitEntity visit = new VisitEntity();
        visit.setIslandId(island.getIslandId());
        visit.setVisitor(guest);
        visit.setActivity(action);
        visit.setVisitedOn(now.toLocalDate());

        try {
            return visitMapper.insert(visit) == 1;
        } catch (DuplicateKeyException ignored) {
            // 当日同一位好友重复登岛，仅刷新场景
            return false;
        }
    }

    public record Pulse(
            // 为空表示在自己家
            String host,
            // 向同岛的人挥手
            boolean wave,
            // 离开小岛后立即移除临时角色
            boolean leave
    ) {
    }

    // 穿戴来自本人已生效的背包状态。心跳不能指定物品、等级或外观。
    public record VisibleAvatar(@JsonUnwrapped TravelAvatar base,
                                @JsonInclude(JsonInclude.Include.NON_NULL) CatLook catLook) {
    }

    private record Appearance(
            // 存档版本，版本未变时复用已经校验过的出航条件和穿戴
            long revision,
            // 本次展示的出行形象
            VisibleAvatar avatar,
            // 当前穿戴的小猫服饰
            List<String> outfit,
            // 只缓存在服务端，心跳按当前时间判断小猫能否出现在码头。
            long cookingUntil
    ) {
        static Appearance of(long revision, TravelAvatar avatar, CatLook look, int level,
                             List<String> placed, FarmState farm) {
            TravelAvatar visible = avatar.visible(level);
            boolean cat = "cat".equals(visible.type());
            var kitchen = farm.getKitchen();
            var job = kitchen.getJob();
            // 营业期间送餐、清台、午休都由同一只猫完成，打烊时版本号变化会刷新外观。
            long busyUntil = kitchen.getRestaurant().shift != null ? Long.MAX_VALUE
                    : job == null ? 0L : job.readyAt();
            return new Appearance(revision, new VisibleAvatar(visible, cat ? look : null),
                    cat ? ShopService.outfit(placed) : List.of(), cat ? busyUntil : 0L);
        }
    }

    private record Berth(
            // 当前停靠的小岛
            String host,
            // 绑定的登录会话
            String context,
            // 当前出行形象
            Appearance appearance,
            // 最近一次在线时间
            long seen,
            // 挥手动作的结束时间
            long waveUntil
    ) {
    }

    public record Person(
            // 同岛角色的昵称
            String username,
            // 是否正在挥手
            boolean waving,
            // 本次展示的出行形象
            VisibleAvatar avatar,
            // 小猫穿戴的服饰
            List<String> outfit,
            @JsonInclude(JsonInclude.Include.NON_DEFAULT) boolean cooking
    ) {
    }

    public record Harbor(
            // 同岛角色，按昵称排好顺序
            List<Person> people,
            // 本人小岛版本，收到礼物后提醒前端刷新
            long revision,
            // 拜访时返回好友的最新公开画面
            VisitVO.Destination destination
    ) {
    }

    public void depart(IslandOwner owner) {
        berths.computeIfPresent(owner.username(), (name, current) ->
                current.context().equals(owner.context()) ? null : current);
    }

    // 一次成功登岛才签发临时停靠资格，单纯上报好友昵称不能进入房间
    public void dock(IslandOwner owner, VisitVO visit) {
        IslandVO home = visit.home();
        Appearance appearance = Appearance.of(home.revision(), home.life().progress().getAvatar(),
                home.life().catLook(), home.level(), home.placed(), home.farm());
        berths.put(owner.username(), new Berth(visit.destination().username(), owner.context(), appearance,
                System.currentTimeMillis(), 0L));
    }

    // 在同一登录会话内完成靠岸，过期后重新登岛
    private void checkDocked(IslandOwner owner, String host, Berth berth, long now) {
        require(berth != null && berth.host().equals(host) && berth.context().equals(owner.context())
                && now - berth.seen() <= ONLINE_MILLIS, "船已返航，请重新登岛");
    }

    // 造型、背包和已摆放的物品分表读取。同一次心跳不能混用换装前后的版本。
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Harbor sync(IslandOwner owner, Pulse pulse) {
        long now = System.currentTimeMillis();
        String name = owner.username();
        if (pulse.leave()) {
            depart(owner);
            return new Harbor(List.of(), 0, null);
        }

        String host = pulse.host() == null || pulse.host().isBlank() ? name : pulse.host();
        berths.values().removeIf(entry -> now - entry.seen() > ONLINE_MILLIS);
        Berth previous = berths.get(name);
        boolean visiting = !name.equals(host);

        //1、拜访资格和好友关系每次校验，版本未变时无需重复加载自己的生活进度和背包
        if (visiting) {
            checkDocked(owner, host, previous, now);
        }
        Appearance appearance = appearance(owner, previous, visiting);
        IslandEntity target = visiting ? friendService.destination(name, host) : null;
        VisitVO.Destination destination = visiting ? SceneView.of(host, target, ZonedDateTime.now(ZONE)) : null;
        // 岛主刚换装时，下一次心跳可能还没到。码头与岛上小猫使用同一次查询，避免同屏显示新旧两身。
        Appearance hostAppearance = visiting ? Appearance.of(target.getRevision(), target.getLife().getAvatar(),
                target.getCatLook(), target.level(), target.getPlaced(), target.getFarm()) : appearance;

        //2、仅返回同一座岛的角色，不暴露会话标识和其他岛的动向
        long waveUntil = previous != null && previous.host().equals(host) ? previous.waveUntil() : 0L;
        Berth refreshed = new Berth(host, owner.context(), appearance, now,
                pulse.wave() ? now + WAVE_MILLIS : waveUntil);
        // 在线名单查询期间可能已起航或返航。迟到的心跳不能恢复上一座岛的停靠资格。
        berths.compute(name, (key, current) -> current == previous ? refreshed : current);
        List<Person> people = berths.entrySet().stream()
                .filter(entry -> entry.getValue().host().equals(host))
                .map(entry -> {
                    Appearance shown = entry.getKey().equals(host) ? hostAppearance : entry.getValue().appearance();
                    return new Person(entry.getKey(), entry.getValue().waveUntil() > now, shown.avatar(),
                            shown.outfit(), now < shown.cookingUntil());
                })
                .sorted(Comparator.comparing(Person::username))
                .toList();
        return new Harbor(people, appearance.revision(), destination);
    }

    private Appearance appearance(IslandOwner owner, Berth previous, boolean visiting) {
        if (previous != null && previous.context().equals(owner.context())
                && previous.appearance().revision() == islandMapper.findRevision(owner.islandId())) {
            return previous.appearance();
        }

        IslandEntity home = islandMapper.findSailingStatus(owner.islandId());
        require(home != null, "请重新登录后再出航");
        inventoryService.load(home);
        if (visiting) {
            checkSailing(home);
        }

        return Appearance.of(home.getRevision(), home.getLife().getAvatar(), home.getCatLook(),
                home.level(), home.getPlaced(), home.getFarm());
    }
}
