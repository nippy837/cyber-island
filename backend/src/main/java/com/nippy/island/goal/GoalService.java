package com.nippy.island.goal;

import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.LifeState;

import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

import static com.nippy.island.common.Rules.invalid;
import static com.nippy.island.common.Rules.require;
import static com.nippy.island.common.TextRules.requireTitle;

// 统一目标树与待办的活动分类、奖励和纪念物。
public final class GoalService {

    // 每座岛同时保留的目标树上限
    private static final int MAX_GOALS = 10;

    // 单个目标的标题和计划天数限制
    private static final int MAX_TITLE_LENGTH = 30;
    private static final int MIN_DAYS = 7;
    private static final int MAX_DAYS = 365;
    private static final Pattern TARGET = Pattern.compile("[0-9]{1,3}");

    // 单次打卡的基础奖励
    private static final int DAILY_XP = 15;
    private static final int DAILY_COINS = 15;
    // 每坚持一整周发放一颗钻石，下一周起每日金币和经验各增加 1，最多各加 5
    private static final int WEEK_DAYS = 7;
    private static final int MAX_WEEK_BONUS = 5;

    // 每日待办和目标面板共用的规则
    public record Rewards(
            // 单岛同时可养的树
            int capacity,
            // 首周单日基础金币
            int coins,
            // 首周单日基础经验
            int xp,
            // 取得里程碑奖励的周期
            int period,
            // 单日坚持加成上限
            int maxBonus
    ) {
    }

    public static final Rewards REWARDS = new Rewards(MAX_GOALS, DAILY_COINS, DAILY_XP, WEEK_DAYS, MAX_WEEK_BONUS);

    // 存档只记分类编号，日记记录解锁的物品
    private static final Map<String, String> TROPHIES = Map.of(
            "study", "书架", "sport", "哑铃", "work", "工具箱", "sleep", "月亮挂饰",
            "water", "泉水", "code", "小机器人", "goal", "纪念碑"
    );

    private GoalService() {
    }

    public static String category(String value) {
        String category = value == null || value.isBlank() ? "goal" : value;
        require(TROPHIES.containsKey(category), "请选择有效的活动分类");

        return category;
    }

    public static void recordActivity(LifeState life, String category, long now) {
        if ("work".equals(category)) {
            life.setWood(life.getWood() + 1);
        }

        if (!"goal".equals(category)) {
            unlock(life, category, now);
        }

        life.setRememberedActivity(new LifeState.ActivityMemory(category, now));
        life.setCatHint(life.getCatName() + "叼来一朵小花，庆祝你又完成了一件事。");
    }

    private static void unlock(LifeState life, String category, long now) {
        if (!life.getTrophies().contains(category)) {
            life.getTrophies().add(category);
            life.addMemory(now, "今天的坚持给岛上添了一件纪念物「" + TROPHIES.get(category) + "」。");
        }
    }

    public static void addGoal(LifeState life, String title, String extra, long now) {
        //1、校验标题、可用名额和周期
        requireTitle(title, MAX_TITLE_LENGTH, "目标");
        String[] parts = extra == null ? new String[0] : extra.split(",", 2);
        require(parts.length == 2 && TARGET.matcher(parts[1]).matches(), "请选择分类和天数");

        plant(life, title, category(parts[0]), Integer.parseInt(parts[1]), null, now);
    }

    public static void plant(LifeState life, String title, String category, Integer target, String taskKey, long now) {
        //1、进行中的同一件待办至多养一棵树，完成后名额自动释放
        require(life.getGoals().size() < MAX_GOALS, "最多同时种下 10 棵目标树");
        require(target != null && target >= MIN_DAYS && target <= MAX_DAYS, "目标天数请填写 7 到 365");
        require(taskKey == null || life.getGoals().stream().noneMatch(goal -> taskKey.equals(goal.taskKey())),
                "这件待办已经有一棵目标树了");

        //2、种下或刚浇过水的树排在最前，生活面板和场景都取第一棵
        String today = Instant.ofEpochMilli(now).atZone(ZoneId.of("Asia/Shanghai")).toLocalDate().toString();
        life.getGoals().addFirst(new LifeState.Goal(UUID.randomUUID().toString(), title, 0, target, category,
                "", taskKey, today));
        life.addMemory(now, "为「" + title + "」种下一棵小树苗。");
        refreshTree(life);
    }

    public static void checkGoal(IslandEntity island, String id, String today, long now) {
        LifeState life = island.getLife();
        LifeState.Goal goal = life.getGoals().stream()
                .filter(item -> item.id().equals(id))
                .findFirst()
                .orElseThrow(() -> invalid("找不到这棵目标树"));

        require(goal.taskKey() == null, "到待办打勾，小树就会一起成长");
        int bonus = advance(island, goal, today, now);
        island.setXp(island.getXp() + DAILY_XP + bonus);
        island.setCoins(island.getCoins() + DAILY_COINS + bonus);
        recordActivity(life, goal.category(), now);
    }

    // 完成待办时只发坚持加成和里程碑，不再叠加独立树的基础收益
    public static int advanceTask(IslandEntity island, String taskKey, String today, long now) {
        LifeState.Goal goal = island.getLife().getGoals().stream()
                .filter(item -> taskKey.equals(item.taskKey()))
                .findFirst()
                .orElse(null);

        return goal == null ? 0 : advance(island, goal, today, now);
    }

    // 移除待办时只解除关联，不抹掉目标进度或今天的打卡日期
    public static void detach(LifeState life, String taskKey) {
        life.getGoals().replaceAll(goal -> taskKey.equals(goal.taskKey())
                ? new LifeState.Goal(goal.id(), goal.title(), goal.days(), goal.target(), goal.category(),
                        goal.lastDate(), null, goal.plantedOn())
                : goal);
    }

    private static int advance(IslandEntity island, LifeState.Goal goal, String today, long now) {
        //1、按北京时间每天只能长大一次，中途停下不会损失进度
        require(!today.equals(goal.lastDate()), "今天已经打过卡啦");
        require(goal.days() < goal.target(), "这棵目标树已经长成");

        //2、同一棵树只会在进行中和待归档两个位置之一出现
        LifeState life = island.getLife();
        int days = goal.days() + 1;
        LifeState.Goal updated = new LifeState.Goal(goal.id(), goal.title(), days, goal.target(), goal.category(),
                today, goal.taskKey(), goal.plantedOn());
        boolean completed = days == goal.target();
        life.getGoals().remove(goal);
        if (completed) {
            life.setCompletedGoal(updated);
            life.setArchivedGoals(life.getArchivedGoals() + 1);
            unlock(life, "goal", now);
        } else {
            life.getGoals().addFirst(updated);
        }

        //3、每满一周仅发一次钻石，只有已完成的整周可提高下次收益
        boolean fullWeek = days % WEEK_DAYS == 0;
        if (fullWeek) {
            island.getCollection().merge("diamond", 1, Integer::sum);
        }

        String note = completed ? "，长成了一棵可以摆到岛上的纪念树。" : "，树苗又长高了一点。";
        String message = "「" + goal.title() + "」坚持了 " + days + " 天" + note;
        if (fullWeek || completed) {
            life.addMemory(now, message);
        } else {
            life.addEntry(now, message);
        }

        refreshTree(life);

        return Math.min(MAX_WEEK_BONUS, goal.days() / WEEK_DAYS);
    }

    public static void removeGoal(LifeState life, String id) {
        require(life.getGoals().removeIf(goal -> goal.id().equals(id)), "没有找到这棵目标树");
        refreshTree(life);
    }

    private static void refreshTree(LifeState life) {
        List<LifeState.Goal> goals = life.getGoals();
        life.setTreeDays(goals.isEmpty() ? 0 : goals.getFirst().days());
        life.setTreeTarget(goals.isEmpty() ? 0 : goals.getFirst().target());
    }
}
