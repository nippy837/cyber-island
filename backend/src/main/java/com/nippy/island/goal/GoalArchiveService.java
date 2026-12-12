package com.nippy.island.goal;

import com.nippy.island.common.Timeline;
import com.nippy.island.nature.IslandNature;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.regex.Pattern;

import static com.nippy.island.common.Rules.require;

@Service
@RequiredArgsConstructor
public class GoalArchiveService {

    // 布置只保存物件编号和位置，不包含私人标题
    private static final Pattern TREE = Pattern.compile("memory[1-9][0-9]{0,17}");

    private final GoalArchiveMapper mapper;

    public record TreeVO(
            // 装饰编号中的数字部分，同时作为翻页游标
            String id,
            // 纪念树名称
            String title,
            // 树木来源
            String category,
            // 生长天数
            int days,
            // 种下日期
            LocalDate plantedOn,
            // 长成日期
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

    // 初遇纪念树按岛龄长成，跨日离线也记录实际长成日期
    public void append(String islandId, LocalDate plantedOn) {
        GoalArchiveEntity tree = new GoalArchiveEntity();
        tree.setIslandId(islandId);
        tree.setGoalKey("first-week");
        tree.setTitle("初遇纪念树");
        tree.setCategory("island");
        tree.setDays(IslandNature.TREE_DAYS);
        tree.setPlantedOn(plantedOn);
        tree.setCompletedOn(plantedOn.plusDays(IslandNature.TREE_DAYS - 1L));
        mapper.insert(tree);
    }

    public Timeline<TreeVO> page(String islandId, Long id, Long beforeId) {
        require((id == null || id > 0) && (beforeId == null || beforeId > 0), "纪念树编号有误");

        return Timeline.from(mapper.page(islandId, id, beforeId), row -> new TreeVO(
                row.getId().toString(), row.getTitle(), row.getCategory(), row.getDays(),
                row.getPlantedOn(), row.getCompletedOn()));
    }
}
