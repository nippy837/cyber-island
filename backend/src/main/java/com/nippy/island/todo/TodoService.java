package com.nippy.island.todo;

import com.nippy.island.common.TextRules;
import com.nippy.island.common.Timeline;
import com.nippy.island.goal.GoalService;
import com.nippy.island.home.IslandActionDTO;
import com.nippy.island.home.model.IslandEntity;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.UUID;

import static com.nippy.island.common.Rules.require;

@Service
@RequiredArgsConstructor
public class TodoService {

    private static final int MAX_TODOS = 50;
    private static final int TITLE_LIMIT = 50;
    private static final int CALENDAR_DAYS = 90;
    // 经验、完成奖励、连续打卡奖励与可选的基础金币
    public static final int TODO_XP = 15;
    public static final int TODO_BONUS = 5;
    public static final int STREAK_BONUS = 5;
    public static final List<Integer> REWARDS = List.of(10, 15, 20, 25, 30);

    private final TodoMapper todoMapper;
    private final CompletionMapper completionMapper;

    public record HistoryVO(
            // 最近九十天有打卡的日期
            List<LocalDate> dates,
            // 所选日的完成记录
            List<CompletionVO> entries,
            // 所选日是否还有更早的记录
            boolean hasMore
    ) {
    }

    public record CompletionVO(
            // 下一页游标
            String id,
            // 打卡日期
            LocalDate date,
            // 完成时的标题快照
            String title,
            // 实发金币
            int reward,
            // 连续奖励
            int bonus
    ) {
    }

    public static int streak(IslandEntity island, LocalDate today) {
        LocalDate last = island.getLastTaskOn();
        return today.equals(last) || today.minusDays(1).equals(last) ? island.getStreak() : 0;
    }

    public List<TodoVO> list(String islandId, LocalDate today) {
        return todoMapper.listByIsland(islandId).stream()
                .map(task -> new TodoVO(task.getTaskKey(), task.getTitle(), task.getReward(), task.getDaily(),
                        done(task, today), GoalService.category(task.getCategory())))
                .toList();
    }

    private boolean done(TodoEntity task, LocalDate today) {
        return task.getCompletedOn() != null && (!task.getDaily() || today.equals(task.getCompletedOn()));
    }

    @Transactional(readOnly = true)
    public HistoryVO history(String islandId, LocalDate date, LocalDate today, Long beforeId) {
        LocalDate first = today.minusDays(CALENDAR_DAYS - 1L);
        require(date != null && !date.isAfter(today) && !date.isBefore(first), "请选择最近 90 天的日期");
        require(beforeId == null || beforeId > 0, "翻页位置有误");

        List<LocalDate> dates = completionMapper.dates(islandId, first, today);
        List<CompletionEntity> rows = completionMapper.page(islandId, date, beforeId);
        Timeline<CompletionVO> page = Timeline.from(rows, row -> new CompletionVO(row.getId().toString(),
                row.getCompletedOn(), row.getTitle(), row.getReward(), row.getBonus()));

        return new HistoryVO(dates, page.entries(), page.hasMore());
    }

    public void add(IslandEntity island, String title, IslandActionDTO action, ZonedDateTime now) {
        //1、标题和奖励从白名单校验，待办数量限制独立于历史
        String islandId = island.getIslandId();
        Integer reward = action.reward();
        TextRules.requireTitle(title, TITLE_LIMIT, "待办标题");
        int coins = reward == null ? REWARDS.getFirst() : reward;
        require(REWARDS.contains(coins), "请选择有效的金币奖励");
        require(todoMapper.listByIsland(islandId).size() < MAX_TODOS, "最多保留 50 项待办，请先移除不需要的待办");

        //2、同名待办使用独立编号
        TodoEntity row = new TodoEntity();
        row.setIslandId(islandId);
        row.setTaskKey(UUID.randomUUID().toString());
        row.setTitle(title);
        row.setReward(coins);
        row.setDaily(Boolean.TRUE.equals(action.daily()));
        row.setCategory(GoalService.category(action.category()));
        if (action.goalDays() != null) {
            plant(island, row, action.goalDays(), now);
        }
        todoMapper.insert(row);
    }

    public void linkGoal(IslandEntity island, String key, Integer days, ZonedDateTime now) {
        TodoEntity task = todoMapper.find(island.getIslandId(), key);
        require(task != null, "找不到这项待办");
        plant(island, task, days, now);
    }

    private void plant(IslandEntity island, TodoEntity task, Integer days, ZonedDateTime now) {
        require(task.getDaily(), "只有每日待办可以种成目标树");
        GoalService.plant(island.getLife(), task.getTitle(), GoalService.category(task.getCategory()), days,
                task.getTaskKey(), now.toInstant().toEpochMilli());
    }

    public void complete(IslandEntity island, String key, ZonedDateTime now) {
        //1、只使用当前会话对应的岛和持久化奖励
        LocalDate today = now.toLocalDate();
        TodoEntity task = todoMapper.find(island.getIslandId(), key);
        require(task != null, "找不到这项待办");
        require(!done(task, today), "这项待办已经完成了");

        //2、首项打卡确定当天的连续奖励，不再读整份历史
        boolean first = !today.equals(island.getLastTaskOn());
        int days = streak(island, today) + (first ? 1 : 0);
        int bonus = first && days > 1 ? STREAK_BONUS : 0;
        int weekBonus = GoalService.advanceTask(island, key, today.toString(), now.toInstant().toEpochMilli());
        int reward = task.getReward() + TODO_BONUS + bonus + weekBonus;
        island.setLastTaskOn(today);
        island.setStreak(days);
        island.setCoins(island.getCoins() + reward);
        island.setXp(island.getXp() + TODO_XP + weekBonus);
        GoalService.recordActivity(island.getLife(), GoalService.category(task.getCategory()), now.toInstant().toEpochMilli());

        //3、快照独立于待办。版本竞争失败时连同奖励、记录一起回滚
        task.setCompletedOn(today);
        require(todoMapper.updateById(task) == 1, "待办已变化，请刷新重试");

        CompletionEntity row = new CompletionEntity();
        row.setIslandId(island.getIslandId());
        row.setTaskKey(key);
        row.setCompletedOn(today);
        row.setTitle(task.getTitle());
        row.setReward(reward);
        row.setBonus(bonus);
        row.setStreak(days);
        completionMapper.insert(row);
    }

    public void remove(IslandEntity island, String key) {
        TodoEntity task = todoMapper.find(island.getIslandId(), key);
        require(task != null && todoMapper.deleteById(task.getId()) == 1, "找不到这项待办");
        GoalService.detach(island.getLife(), key);
    }
}
