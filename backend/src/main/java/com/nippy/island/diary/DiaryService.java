package com.nippy.island.diary;

import com.nippy.island.common.Timeline;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class DiaryService {

    private final DiaryMapper diaryMapper;

    public record EntryVO(
            // 下一页的游标，字符串避免浏览器精度损失
            String id,
            // 发生时间，毫秒
            long at,
            // 正文
            String text,
            // 分类
            DiaryEntry.Kind kind
    ) {
    }

    // 调用方先完成版本核验，在同一事务中追加记录
    public void append(String islandId, DiaryEntry entry) {
        DiaryEntity row = new DiaryEntity();
        row.setIslandId(islandId);
        row.setOccurredAt(entry.at());
        row.setContent(entry.text());
        row.setKind(entry.kind());

        diaryMapper.insert(row);
    }

    public Timeline<EntryVO> page(String islandId, DiaryEntry.Kind kind, Long beforeAt, Long beforeId) {
        Timeline.validate(beforeAt, beforeId);
        List<DiaryEntity> rows = diaryMapper.page(islandId, kind, beforeAt, beforeId);

        return Timeline.from(rows, row -> new EntryVO(row.getId().toString(), row.getOccurredAt(),
                row.getContent(), row.getKind()));
    }
}
