package com.nippy.island.home;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.nippy.island.farming.FarmingService;
import com.nippy.island.home.model.FarmState;
import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.Plot;
import lombok.Getter;

import java.util.List;
import java.util.Map;

// 未变化的分区不参与序列化。空数组表示清空，缺少字段表示沿用当前值
@Getter
@JsonInclude(JsonInclude.Include.NON_NULL)
public class IslandPatchVO {

    // 已提交版本号
    private final long revision;

    // 当前服务器时间，毫秒
    private final long serverTime;

    // 本次拾取的直接反馈
    private final String feedback;

    // 岛名
    private String name;

    // 签到结果
    private Boolean claimed;

    // 金币余额
    private Integer coins;

    // 累计经验
    private Integer xp;

    // 当前等级
    private Integer level;

    // 下一件礼物
    private String gullItem;

    // 海鸥回归时间
    private Long gullReadyAt;

    // 收集物与钻石
    private Map<String, Integer> collection;

    // 生活进度与可见布置
    private IslandVO.Life life;

    private FarmState farm;

    private Map<Integer, Integer> stolen;

    // 花圃变化
    private List<Plot> plots;

    // 累计收获次数
    private Integer harvests;

    // 苹果成熟时间
    private List<Long> appleReadyAt;

    // 拥有的装饰
    private List<String> owned;

    // 展示的装饰
    private List<String> placed;

    IslandPatchVO(IslandEntity island, long timestamp, IslandChange change, boolean cooked) {
        revision = island.getRevision();
        serverTime = timestamp;
        feedback = island.getFeedback();
        if (!change.name().equals(island.getName())) {
            name = island.getName();
        }
        if (change.xp() != island.getXp()) {
            xp = island.getXp();
            level = island.level();
        }
        if (change.coins() != island.getCoins()) {
            coins = island.getCoins();
        }
        if (!change.collection().equals(island.getCollection())) {
            collection = island.getCollection();
        }
        if (change.gullAt() != island.getGullReadyAt()) {
            gullItem = island.getGullItem();
            gullReadyAt = island.getGullReadyAt();
        }
        if (!change.owned().equals(island.getOwned())) {
            owned = island.getOwned();
        }
        if (!change.placed().equals(island.getPlaced())) {
            placed = island.getPlaced();
        }
        if (change.includeLife()) {
            life = IslandVO.Life.of(island);
        }
        if (cooked || change.action() == IslandActionDTO.Type.PICK_APPLE) {
            farm = island.getFarm();
        }
        // 生活操作中的升级、烹饪与浇水也可能改变地块。
        if (change.action() == null) {
            farm = island.getFarm();
            plots = island.getPlots();
        } else {
            switch (change.action()) {
                case CHECK_IN -> claimed = true;
                case PICK_APPLE -> appleReadyAt = island.getAppleReadyAt();
                case PLANT, HARVEST -> {
                    farm = island.getFarm();
                    plots = island.getPlots();
                    harvests = island.getHarvests();
                }
                default -> {
                    // 其余操作不改变签到或种植状态
                }
            }
        }
        if (plots != null) {
            // 收完最后一株要显式返回空映射，让页面清掉旧标记。
            stolen = FarmingService.stolen(island);
        }
    }
}
