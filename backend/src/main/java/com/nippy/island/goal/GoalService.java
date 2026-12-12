package com.nippy.island.goal;

import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.LifeState;

import java.util.Comparator;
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
        require(life.getGoals().size() < MAX_GOALS, "最多同时种下 10 棵目标树");
        String[] parts = extra == null ? new String[0] : extra.split(",", 2);
        require(parts.length == 2 && TARGET.matcher(parts[1]).matches(), "请选择分类和天数");

        String category = category(parts[0]);
        int target = Integer.parseInt(parts[1]);
        require(target >= MIN_DAYS && target <= MAX_DAYS, "目标天数请填写 7 到 365");

        //2、新目标排在最前，场景只展示当前进度最高的一棵
        life.getGoals().addFirst(new LifeState.Goal(UUID.randomUUID().toString(), title, 0, target, category, ""));
        life.addMemory(now, "为「" + title + "」种下一棵小树苗。");
        refreshTree(life);
    }

    public static void checkGoal(IslandEntity island, String id, String today, long now) {
        //1、按北京时间每天只能长大一次，中途停下不会损失进度
        LifeState life = island.getLife();
        List<LifeState.Goal> goals = life.getGoals();
        LifeState.Goal goal = goals.stream()
                .filter(item -> item.id().equals(id))
                .findFirst()
                .orElseThrow(() -> invalid("找不到这棵目标树"));

        require(!today.equals(goal.lastDate()), "今天已经打过卡啦");
        require(goal.days() < goal.target(), "这棵目标树已经长成");

        //2、只按本棵树已经完成的周数提高收益，填写更长的计划不能提前领奖
        int days = goal.days() + 1;
        LifeState.Goal updated = new LifeState.Goal(id, goal.title(), days, goal.target(), goal.category(), today);
        goals.set(goals.indexOf(goal), updated);
        int weekBonus = Math.min(MAX_WEEK_BONUS, goal.days() / WEEK_DAYS);
        island.setXp(island.getXp() + DAILY_XP + weekBonus);
        island.setCoins(island.getCoins() + DAILY_COINS + weekBonus);
        recordActivity(life, goal.category(), now);

        boolean completed = days == goal.target();
        boolean fullWeek = days % WEEK_DAYS == 0;
        if (fullWeek) {
            island.getCollection().merge("diamond", 1, Integer::sum);
        }

        if (completed) {
            unlock(life, "goal", now);
        }

        //3、里程碑保存为重要回忆，普通打卡归入日常记录
        String note = completed ? "，目标树已长成！" : "，树苗又长高了一点。";
        String message = "「" + goal.title() + "」坚持了 " + days + " 天" + note;
        if (fullWeek || completed) {
            life.addMemory(now, message);
        } else {
            life.addEntry(now, message);
        }

        refreshTree(life);
    }

    public static void removeGoal(LifeState life, String id) {
        require(life.getGoals().removeIf(goal -> goal.id().equals(id)), "没有找到这棵目标树");
        refreshTree(life);
    }

    private static void refreshTree(LifeState life) {
        LifeState.Goal representative = life.getGoals().stream()
                .max(Comparator.comparingDouble(goal -> (double) goal.days() / goal.target()))
                .orElse(null);

        life.setTreeDays(representative == null ? 0 : representative.days());
        life.setTreeTarget(representative == null ? 0 : representative.target());
    }
}
