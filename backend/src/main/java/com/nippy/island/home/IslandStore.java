package com.nippy.island.home;

import com.nippy.island.diary.DiaryService;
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

        island.getFarm().unlock(island.getLife());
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

        //2、同步写入离线、成长和拾取事件，任一记录失败回滚整笔操作
        island.getLife().getPendingEntries().forEach(entry -> diaryService.append(island.getIslandId(), entry));
        island.getLife().getPendingEntries().clear();

        return true;
    }
}
