package com.nippy.island;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.IntStream;

@Service
@RequiredArgsConstructor
public class HarborService {

    // 只有短时在线状态保存在单实例内存，访问记录、留言和物品保存在 MySQL
    private static final long ONLINE_MILLIS = 16_000L;
    private static final long WAVE_MILLIS = 6_000L;
    private static final ZoneId ZONE = ZoneId.of("Asia/Shanghai");
    private final Map<String, Berth> berths = new ConcurrentHashMap<>();

    private final IslandMapper islandMapper;
    private final AccountMapper accountMapper;
    private final IslandService islandService;
    private final FriendService friendService;

    public record Interaction(
            // 拜访中的岛主昵称
            String username,
            // 互动方式
            Activity type,
            // 信件内容或鱼种
            String value,
            // 赠送前本人的存档版本
            Long revision
    ) {
    }

    public enum Activity {
        // 给花圃浇水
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

    // 初次抵达写入日记，重复刷新不新增记录
    @Transactional(rollbackFor = Exception.class)
    public VisitVO arrive(IslandOwner owner, VisitDTO input) {
        //1、沿用每次出航的等级、帆船和好友校验
        VisitVO result = islandService.visit(owner, input);
        String host = result.destination().username();
        IslandEntity target = target(host);
        ZonedDateTime now = ZonedDateTime.now(ZONE);

        //2、访客操作不更新岛主离线时长
        if (mark(target, owner.username(), "VISIT", now)) {
            target.getLife().addEntry(now.toInstant().toEpochMilli(), owner.username() + " 乘船来过你的岛。");
            save(target);
        }
        return result;
    }

    @Transactional(rollbackFor = Exception.class)
    public VisitVO interact(IslandOwner owner, Interaction input) {
        //1、每次都重新核对出航资格，移除好友后旧页面也无法写入
        require(input.type() != null, "请选择要做的事");
        VisitVO visit = islandService.visit(owner, new VisitDTO(input.username(), input.revision()));
        String host = visit.destination().username();
        checkDocked(owner, host, berths.get(owner.username()), System.currentTimeMillis());
        IslandEntity home = islandMapper.findByIslandId(owner.islandId());
        IslandEntity target = target(host);
        ZonedDateTime now = ZonedDateTime.now(ZONE);
        require(home.getRevision() == input.revision(), "自己的小岛有更新，请返航后再试");
        require(mark(target, owner.username(), input.type().name(), now), "今天已经做过这件事了，明天再来吧");

        //2、礼物由本人库存扣除，双方日记独立，绝不接受客户端指定数量或余额
        String text = transfer(home, target, input, now.toInstant().toEpochMilli());
        target.getLife().addEntry(now.toInstant().toEpochMilli(), owner.username() + " " + text);
        home.getLife().addEntry(now.toInstant().toEpochMilli(), "在 " + host + " 的小岛上，" + text);

        //3、互赠时按稳定顺序更新两份存档，遇到并发修改则整笔回滚
        List.of(home, target).stream().sorted(Comparator.comparing(IslandEntity::getIslandId)).forEach(this::save);
        return new VisitVO(islandService.getIsland(owner.islandId()), islandService.publicScene(host, target, now));
    }

    private String transfer(IslandEntity home, IslandEntity target, Interaction input, long now) {
        LifeState from = home.getLife();
        LifeState to = target.getLife();
        String value = input.value() == null ? "" : input.value().strip();

        return switch (input.type()) {
            case LETTER -> {
                require(!value.isBlank() && value.codePointCount(0, value.length()) <= 100
                        && value.codePoints().noneMatch(Character::isISOControl), "请写一封 1 到 100 字的短信");
                yield "留了一封信「" + value + "」";
            }
            case WATER -> {
                List<Plot> plots = target.getPlots();
                List<Integer> growing = IntStream.range(0, plots.size()).boxed()
                        .filter(i -> plots.get(i) != null && plots.get(i).readyAt() > now).toList();
                require(!growing.isEmpty(), "花圃里暂时没有需要浇水的花");
                growing.forEach(i -> {
                    Plot plot = plots.get(i);
                    plots.set(i, new Plot(plot.kind(), now + (plot.readyAt() - now) * 3 / 4));
                });
                yield "给花圃浇了水，开花所需的剩余时间缩短了四分之一。";
            }
            case FEED -> {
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
        String today = now.toLocalDate().toString();
        Map<String, String> visits = island.getLife().getVisits();
        visits.values().removeIf(date -> !today.equals(date));

        return visits.putIfAbsent(action + ":" + guest, today) == null;
    }

    private IslandEntity target(String host) {
        AccountEntity profile = accountMapper.findProfile(host);
        require(profile != null, "好友不在这片海域");
        IslandEntity island = islandMapper.findByIslandId(profile.getIslandId());
        require(island != null, "小岛暂时无法靠岸");
        return island;
    }

    private void save(IslandEntity island) {
        long revision = island.getRevision();
        island.setRevision(revision + 1);
        if (islandMapper.updateIfUnchanged(island, revision) != 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "岛上有新变化，请再试一次");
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

    private record Berth(
            // 当前停靠的小岛
            String host,
            // 绑定的登录会话
            String context,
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
            boolean waving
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
    public void dock(IslandOwner owner, String host) {
        berths.put(owner.username(), new Berth(host, owner.context(), System.currentTimeMillis(), 0L));
    }

    // 在同一登录会话内完成靠岸，过期后重新登岛
    private void checkDocked(IslandOwner owner, String host, Berth berth, long now) {
        require(berth != null && berth.host().equals(host) && berth.context().equals(owner.context())
                && now - berth.seen() <= ONLINE_MILLIS, "船已返航，请重新登岛");
    }

    public Harbor sync(IslandOwner owner, Pulse pulse) {
        long now = System.currentTimeMillis();
        String name = owner.username();
        if (pulse.leave()) {
            depart(owner);
            return new Harbor(List.of(), 0, null);
        }

        String host = pulse.host() == null || pulse.host().isBlank() ? name : pulse.host();
        Berth previous = berths.get(name);
        berths.values().removeIf(entry -> now - entry.seen() > ONLINE_MILLIS);
        VisitVO.Destination destination = null;
        long revision;

        //1、离开、授权过期或解除好友时停止下发场景
        if (!name.equals(host)) {
            checkDocked(owner, host, previous, now);
            IslandEntity home = islandMapper.findSailingStatus(owner.islandId());
            islandService.checkSailing(home);
            revision = home.getRevision();

            IslandEntity target = friendService.destination(name, host);
            destination = islandService.publicScene(host, target, ZonedDateTime.now(ZONE));
        } else {
            revision = islandMapper.findRevision(owner.islandId());
        }

        //2、仅返回同一座岛的角色，不暴露会话标识和其他岛的动向
        long waveUntil = previous != null && previous.host().equals(host) ? previous.waveUntil() : 0L;
        berths.put(name, new Berth(host, owner.context(), now, pulse.wave() ? now + WAVE_MILLIS : waveUntil));
        List<Person> people = berths.entrySet().stream()
                .filter(entry -> entry.getValue().host().equals(host))
                .map(entry -> new Person(entry.getKey(), entry.getValue().waveUntil() > now))
                .sorted(Comparator.comparing(Person::username))
                .toList();
        return new Harbor(people, revision, destination);
    }

    private void require(boolean condition, String message) {
        if (!condition) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
        }
    }
}
