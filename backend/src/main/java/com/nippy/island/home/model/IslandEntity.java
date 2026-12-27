package com.nippy.island.home.model;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import com.baomidou.mybatisplus.extension.handlers.JacksonTypeHandler;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Getter
@Setter
@TableName(value = "cyber_island", autoResultMap = true)
public class IslandEntity {

    // 每升一级所需经验
    public static final int XP_PER_LEVEL = 50;

    // 游客仅可在注册时转入旧存档，账号岛标识由服务端分配
    @TableId(type = IdType.INPUT)
    private String islandId;

    // 游客转入前的单次认领凭据，转入后置空
    private String guestKey;

    // 岛名
    private String name = "小满岛";

    // 金币余额
    @TableField(exist = false)
    private int coins;

    // 只保存累计经验，等级按照当前规则计算
    private int xp;

    // 当前海鸥物品在领走前保持不变
    private String gullItem;

    // 下次可以领取海鸥物品的毫秒时间戳
    private long gullReadyAt;

    // 各种海鸥物品的累计数量
    @TableField(exist = false)
    private Map<String, Integer> collection = new HashMap<>(Map.of("fries", 0, "crumbs", 0, "rod", 0, "diamond", 0));

    // 生活进度与岛主其他数据共用乐观锁版本
    @TableField(typeHandler = JacksonTypeHandler.class)
    private LifeState life = new LifeState();

    // 旧岛未种过菜时数据库列可为空，保留一块初始菜地。
    @TableField(typeHandler = JacksonTypeHandler.class)
    private FarmState farm = new FarmState();

    // 与花圃、菜地同一次版本更新，保持旧版的作物 JSON 和相册格式不变。
    @TableField(typeHandler = JacksonTypeHandler.class)
    private Map<Integer, CropShare> cropShares = new HashMap<>();

    // 独立于生活进度，旧版存档和未个性化的岛沿用初始外观。
    @TableField(typeHandler = JacksonTypeHandler.class)
    private CatLook catLook = CatLook.ORIGINAL;

    // 航行与鱼缸养成，仅对岛主可见。
    @TableField(typeHandler = JacksonTypeHandler.class)
    private VoyageState voyage = new VoyageState();

    // 只在本人存档和试玩进度中保存搭配，不向好友公开收藏。
    @TableField(typeHandler = JacksonTypeHandler.class)
    private CatStyles catStyles = new CatStyles();

    // 累计鲜花收获次数
    private int harvests;

    // 花圃顺序与页面一致，null 表示空位
    @TableField(typeHandler = JacksonTypeHandler.class)
    private List<Plot> plots = Arrays.asList(null, null, null);

    // 已购买的装饰、帆船和小猫服饰编号
    @TableField(exist = false)
    private List<String> owned = new ArrayList<>();

    // 当前摆放的装饰、帆船及穿戴的小猫服饰编号
    @TableField(exist = false)
    private List<String> placed = new ArrayList<>();

    // 每棵树 6 颗苹果，0 表示初始已成熟
    @TableField(typeHandler = JacksonTypeHandler.class)
    private List<Long> appleReadyAt = new ArrayList<>(Collections.nCopies(18, 0L));

    // 每棵果树占固定的六个果位。扩展时只追加，不重排旧树的成熟时间。
    public void setAppleReadyAt(List<Long> readyAt) {
        appleReadyAt = new ArrayList<>(readyAt);
        while (appleReadyAt.size() < 18) appleReadyAt.add(0L);
    }

    // 当前操作的直接反馈，仅在本次响应中显示
    @TableField(exist = false)
    private String feedback;

    // 首次操作日期
    private LocalDate createdOn;

    // 上次领取签到奖励的日期
    private LocalDate claimedOn;

    // 未保存时为 0，每次保存递增
    private long revision;

    // 每 50 经验升一级，好友列表与小岛场景共用
    public int level() {
        return xp / XP_PER_LEVEL + 1;
    }
}
