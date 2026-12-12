package com.nippy.island.home;

import com.nippy.island.diary.DiaryService;
import com.nippy.island.goal.GoalArchiveService;
import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.nature.GullService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import static com.nippy.island.common.Rules.conflict;
import static com.nippy.island.common.Rules.require;

@Service
@RequiredArgsConstructor
public class IslandStore {

    private final IslandMapper islandMapper;
    private final DiaryService diaryService;
    private final GoalArchiveService goalArchiveService;

    public IslandEntity load(String islandId) {
        IslandEntity island = islandMapper.findByIslandId(islandId);
        require(island != null, "账号小岛不存在，请重新登录");

        if (island.getGullItem() == null) {
            islandMapper.initializeGull(islandId, island.getRevision(), GullService.nextGullItem());
            island = islandMapper.findByIslandId(islandId);
            if (island == null || island.getGullItem() == null) {
                throw conflict();
            }
        }

        return island;
    }

    public IslandEntity load(String islandId, Long revision) {
        require(revision != null && revision > 0, "请刷新小岛后重试");
        IslandEntity island = load(islandId);
        if (island.getRevision() != revision) {
            throw conflict();
        }

        return island;
    }

    @Transactional(propagation = Propagation.MANDATORY, rollbackFor = Exception.class)
    public void save(IslandEntity island) {
        if (!trySave(island)) {
            throw conflict();
        }
    }

    @Transactional(propagation = Propagation.MANDATORY, rollbackFor = Exception.class)
    public boolean trySave(IslandEntity island) {
        //1、只有当前版本可以提交游戏结果
        long revision = island.getRevision();
        island.setRevision(revision + 1);
        if (islandMapper.updateIfUnchanged(island, revision) != 1) {
            return false;
        }

        //2、同步写入离线、目标和拾取事件，任一记录失败回滚整笔操作
        island.getLife().getPendingEntries().forEach(entry -> diaryService.append(island.getIslandId(), entry));
        island.getLife().getPendingEntries().clear();

        //3、将完成的目标从进行中列表移入私密纪念册
        if (island.getLife().getCompletedGoal() != null) {
            goalArchiveService.append(island.getIslandId(), island.getLife().getCompletedGoal());
            island.getLife().setCompletedGoal(null);
        }

        return true;
    }
}
