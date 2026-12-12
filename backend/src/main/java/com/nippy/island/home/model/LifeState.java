package com.nippy.island.home.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.nippy.island.diary.DiaryEntry;
import lombok.Getter;
import lombok.Setter;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Getter
@Setter
public class LifeState {

    // 上一次岛主到访或活动的检查点，毫秒
    private long lastSeen;

    // 本次已推演的天气时段结束时间，毫秒
    private long weatherUntil;

    // 下一次退潮时刻，毫秒
    private long nextTideAt;

    // 仅收集当前命令产生的事件，随存档事务追加到独立日记表
    @JsonIgnore
    private final List<DiaryEntry> pendingEntries = new ArrayList<>();

    // 可赠送的鲜花数
    private int flowers;

    // 出行形象与上次选择的小人搭配
    private TravelAvatar avatar = TravelAvatar.CAT;

    // 小猫的名字
    private String catName = "小橘";

    // 首次登岛时随机分配的性格
    private String personality = "";

    // 与小猫的亲密度，不会因离线降低
    private int bond;

    // 本次见面的提示语
    private String catHint = "喵？";

    // 小猫只记住最近一次努力的类别和时间，不复制待办或目标正文
    private ActivityMemory rememberedActivity;

    // 最近给小猫戴过的装扮，换下后依然记得
    private String rememberedOutfit = "";

    public record ActivityMemory(
            // 活动分类
            String category,
            // 完成时间，毫秒
            long at
    ) {
    }

    // 离开一段时间后的重逢时刻，毫秒
    private long greetAt;

    // 最近一次久别的完整天数，只有岛主能听到这段回忆
    private long lastAwayDays;

    // 最近抚摸日期
    private String petDate = "";

    // 当天增加亲密度的抚摸次数
    private int petCount;

    // 长期目标，标题只对岛主可见
    private List<Goal> goals = new ArrayList<>();

    // 只保留纪念树总数，完成的历史单独分页
    private int archivedGoals;

    // 事务提交时归档，不能进入生活存档或访客响应
    @JsonIgnore
    private Goal completedGoal;

    // 展示的纪念树已完成天数
    private int treeDays;

    // 展示的纪念树目标天数
    private int treeTarget;

    // 分类打卡解锁的纪念装饰
    private List<String> trophies = new ArrayList<>();

    // 最高已建房屋等级
    private int houseLevel = 1;

    // 当前选用的房屋外观
    private int house = 1;

    // 已扩建的区域
    private List<String> areas = new ArrayList<>();

    // 自定义坐标、朝向。没有独立坐标的苹果随原树移动
    @JsonIgnore
    private Map<String, String> layout = new HashMap<>();

    // 收起的内置房屋、树木和苹果，独立于购买物品
    @JsonIgnore
    private List<String> hidden = new ArrayList<>();

    // 最近一次编辑前的布局
    @JsonIgnore
    private Map<String, String> previousLayout;

    // 撤销时恢复的收纳清单，包含已购买但当时未摆放的可移动装饰
    @JsonIgnore
    private List<String> previousHidden;

    // 海边或远航所得木材
    private int wood;

    // 已收集的贝壳数
    private int shells;

    // 当前岛上可观察或拾取的物品
    private List<String> environment = new ArrayList<>();

    // 本时段自然奇观
    private String wonder = "";

    // 最近许愿日期
    private String wishDate = "";

    // 已记录的鱼种、生态和天象图鉴
    private List<String> discoveries = new ArrayList<>();

    // 亲手钓到的鱼种，每种只记录一次，好友赠送不占用首钓奖励
    private List<String> caughtFish = new ArrayList<>();

    // 鱼篓中各鱼种的数量
    private Map<String, Integer> fish = new HashMap<>();

    // 鱼缸中的鱼，允许同种多条
    private List<String> tank = new ArrayList<>();

    // 本次鱼咬钩的服务端时刻，0 表示未下竿
    private long biteAt;

    // 上一次钓到的鱼
    private String lastFish = "";

    // 历史到过的海域
    private List<String> expeditions = new ArrayList<>();

    // 首次找到各航线的纪念物，和当日航行奖励分开记录
    private List<String> souvenirs = new ArrayList<>();

    // 各海域上一次探索的北京时间日期
    private Map<String, String> exploredOn = new HashMap<>();

    public record Goal(
            // 目标唯一编号
            String id,
            // 岛主填写的目标
            String title,
            // 已完成天数
            int days,
            // 计划天数
            int target,
            // 现实活动分类
            String category,
            // 最近一次完成日期
            String lastDate,
            // 关联的每日待办，独立树为空
            String taskKey,
            // 种下的北京时间日期
            String plantedOn
    ) {
    }

    public void addEntry(long at, String text) {
        pendingEntries.add(new DiaryEntry(at, text, DiaryEntry.Kind.DAILY));
    }

    public void addMemory(long at, String text) {
        pendingEntries.add(new DiaryEntry(at, text, DiaryEntry.Kind.MEMORY));
    }

    // 只在首次发现时点亮图鉴
    public boolean discover(String id) {
        if (discoveries.contains(id)) {
            return false;
        }

        discoveries.add(id);
        return true;
    }

    // 访客只获得画面需要的字段，私密记录、任务文字与背包不随场景返回
    public record Scene(
            // 猫名
            String catName,
            // 小猫性格
            String personality,
            // 小猫亲密度
            int bond,
            // 展示的房屋
            int house,
            // 已建造的区域
            List<String> areas,
            // 鱼缸
            List<String> tank,
            // 岛上生物和潮汐带来的物件
            List<String> environment,
            // 当期奇观
            String wonder,
            // 纪念树成长天数
            int treeDays,
            // 纪念树目标天数
            int treeTarget,
            // 展示的装饰坐标
            Map<String, String> layout,
            // 收起的内置物品
            List<String> hidden,
            // 岛上可见的纪念物
            List<String> trophies
    ) {
    }
}
