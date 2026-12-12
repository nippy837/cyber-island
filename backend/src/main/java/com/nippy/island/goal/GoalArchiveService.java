package com.nippy.island.goal;

import com.nippy.island.common.Timeline;
import com.nippy.island.home.model.LifeState;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.regex.Pattern;

import static com.nippy.island.common.Rules.require;

@Service
@RequiredArgsConstructor
public class GoalArchiveService {

    // 布置只保存物件编号和位置，不包含私人目标标题
    private static final Pattern TREE = Pattern.compile("memory[1-9][0-9]{0,17}");

    private final GoalArchiveMapper mapper;

    public record TreeVO(
            // 装饰编号中的数字部分，同时作为翻页游标
            String id,
            // 私人目标
            String title,
            // 活动分类
            String category,
            // 实际打卡天数
            int days,
            // 种下日期
            LocalDate plantedOn,
            // 达成日期
            LocalDate completedOn
    ) {
    }

    public static boolean isTree(String code) {
        return TREE.matcher(code).matches();
    }

    // 只有已完成且属于本岛的纪念树才能摆放
    public void checkOwner(String islandId, String value) {
        String code = value == null ? "" : value.strip().split(":", 2)[0];
        if (isTree(code)) {
            long id = Long.parseLong(code.substring("memory".length()));
            require(mapper.owns(islandId, id), "找不到这棵纪念树");
        }
    }

    // 版本成功更新后，在同一笔存档事务内保留完整回忆
    public void append(String islandId, LifeState.Goal goal) {
        GoalArchiveEntity tree = new GoalArchiveEntity();
        tree.setIslandId(islandId);
        tree.setGoalKey(goal.id());
        tree.setTitle(goal.title());
        tree.setCategory(goal.category());
        tree.setDays(goal.days());
        tree.setPlantedOn(goal.plantedOn() == null ? null : LocalDate.parse(goal.plantedOn()));
        tree.setCompletedOn(LocalDate.parse(goal.lastDate()));
        mapper.insert(tree);
    }

    public Timeline<TreeVO> page(String islandId, Long id, Long beforeId) {
        require((id == null || id > 0) && (beforeId == null || beforeId > 0), "纪念树编号有误");

        return Timeline.from(mapper.page(islandId, id, beforeId), row -> new TreeVO(
                row.getId().toString(), row.getTitle(), row.getCategory(), row.getDays(),
                row.getPlantedOn(), row.getCompletedOn()));
    }
}
