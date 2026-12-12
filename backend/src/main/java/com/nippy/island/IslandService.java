package com.nippy.island;

import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Map;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class IslandService {

    private static final ZoneId ISLAND_ZONE = ZoneId.of("Asia/Shanghai");

    // 每日签到发放的金币数
    private static final int DAILY_COINS = 30;

    // 岛名允许的最大字符数
    private static final int MAX_NAME_LENGTH = 10;

    // 排除控制字符和换行符
    private static final Pattern INVALID_NAME = Pattern.compile("[\\p{Cc}\\p{Zl}\\p{Zp}]");

    private record Flower(
            // 成熟所需毫秒数
            long durationMillis,
            // 每次收获的金币数
            int reward
    ) {
    }

    private static final Map<String, Flower> FLOWERS = Map.of(
            // 雏菊
            "daisy", new Flower(10_000L, 10),
            // 郁金香
            "tulip", new Flower(30_000L, 15),
            // 向日葵
            "sunflower", new Flower(60_000L, 20)
    );

    private static final Map<String, Integer> PRICES = Map.of(
            // 帐篷
            "tent", 60,
            // 气球
            "balloons", 80,
            // 风车
            "windmill", 120,
            // 小船
            "boat", 150
    );

    private final IslandMapper islandMapper;

    // 查询只返回当前状态，首次访问不写库
    public IslandVO getIsland(String islandId) {
        ZonedDateTime now = ZonedDateTime.now(ISLAND_ZONE);

        return toView(load(islandId, now), now);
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

        //2、由服务端决定价格、收益和成熟时间
        String value = action.value() == null ? "" : action.value().strip();

        switch (action.type()) {
            case RENAME -> rename(island, value);
            case CHECK_IN -> checkIn(island, now);
            case PLANT -> plant(island, value, now);
            case HARVEST -> harvest(island, value, now);
            case BUY -> buy(island, value);
            case TOGGLE -> toggle(island, value);
        }

        //3、用一次带版本约束的写入保存全部变化，避免双击或多窗口重复领取
        save(island);

        return toView(island, now);
    }

    private IslandEntity load(String islandId, ZonedDateTime now) {
        IslandEntity island = islandMapper.findByIslandId(islandId);

        if (island == null) {
            island = new IslandEntity();
            island.setIslandId(islandId);
            island.setCreatedOn(now.toLocalDate());
        }

        return island;
    }

    private void save(IslandEntity island) {
        //1、更新内存中的版本号，保留原版本用于数据库校验
        long revision = island.getRevision();
        island.setRevision(revision + 1);


        //2、首次存档由主键约束处理并发创建
        if (revision == 0) {
            try {
                islandMapper.insert(island);
            } catch (DuplicateKeyException ex) {
                throw conflict();
            }

            return;
        }

        //3、按原版本更新，旧页面提交的操作不能覆盖新进度
        if (islandMapper.updateIfUnchanged(island, revision) == 0) {
            throw conflict();
        }
    }

    private void rename(IslandEntity island, String name) {
        //1、按 Unicode 码点统计岛名长度
        int length = name.codePointCount(0, name.length());
        require(!name.isBlank() && length <= MAX_NAME_LENGTH, "岛名请填写 1 到 10 个字");
        require(!INVALID_NAME.matcher(name).find(), "岛名不能包含换行或控制字符");

        island.setName(name);
    }

    private void checkIn(IslandEntity island, ZonedDateTime now) {
        require(!now.toLocalDate().equals(island.getClaimedOn()), "今天的奖励已经领过了");

        island.setCoins(island.getCoins() + DAILY_COINS);
        island.setClaimedOn(now.toLocalDate());
    }

    private void plant(IslandEntity island, String kind, ZonedDateTime now) {
        //1、检查种子和花圃空位
        Flower flower = FLOWERS.get(kind);
        require(flower != null, "请选择一种花");

        int index = island.getPlots().indexOf(null);
        require(index >= 0, "花圃已满，收获后再来种吧");

        //2、使用服务端时间记录开花时刻
        long readyAt = now.toInstant().toEpochMilli() + flower.durationMillis();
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
        island.setCoins(island.getCoins() + FLOWERS.get(plot.kind()).reward());
        island.setHarvests(island.getHarvests() + 1);
        island.getPlots().set(index, null);
    }

    private void buy(IslandEntity island, String item) {
        Integer price = PRICES.get(item);
        require(price != null, "请选择商店里的装饰");
        require(!island.getOwned().contains(item), "已经拥有这件装饰了");
        require(island.getCoins() >= price, "金币不够，收获鲜花可以获得金币");

        island.setCoins(island.getCoins() - price);
        island.getOwned().add(item);
        island.getPlaced().add(item);
    }

    private void toggle(IslandEntity island, String item) {
        require(island.getOwned().contains(item), "请先购买这件装饰");

        if (!island.getPlaced().remove(item)) {
            island.getPlaced().add(item);
        }
    }

    private IslandVO toView(IslandEntity island, ZonedDateTime now) {
        long day = ChronoUnit.DAYS.between(island.getCreatedOn(), now.toLocalDate()) + 1;
        boolean claimed = now.toLocalDate().equals(island.getClaimedOn());

        return new IslandVO(island.getName(), island.getCoins(), day, island.getRevision(), claimed,
                island.getHarvests(), island.getPlots(), island.getOwned(), island.getPlaced(),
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
