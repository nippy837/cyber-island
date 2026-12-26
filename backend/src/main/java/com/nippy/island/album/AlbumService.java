package com.nippy.island.album;

import com.nippy.island.common.Timeline;
import com.nippy.island.home.IslandStore;
import com.nippy.island.home.model.CatLook;
import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.inventory.InventoryService;
import com.nippy.island.social.SceneView;
import com.nippy.island.social.VisitVO;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.ZoneId;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.ZonedDateTime;
import java.util.Arrays;

import static com.nippy.island.common.Rules.invalid;
import static com.nippy.island.common.Rules.require;

@Slf4j
@Service
@RequiredArgsConstructor
public class AlbumService {

    // 主动留念的每日上限，不占用自动记录
    static final int DAILY_LIMIT = 12;
    private static final ZoneId ZONE = ZoneId.of("Asia/Shanghai");

    private final TransactionTemplate transactions;
    private final PhotoMapper photoMapper;
    private final IslandStore store;
    private final InventoryService inventoryService;

    public enum Moment {
        // 第一位登岛的朋友
        FRIEND(20, "好友初访"),
        // 初次升级住宅
        HOUSE(21, "小屋焕新"),
        // 初遇纪念树长成
        TREE(22, "小树长成");

        // 纪念编号，与每日照片和手动留念分开
        private final int slot;
        // 不含好友昵称或私人内容的说明
        private final String label;

        Moment(int slot, String label) {
            this.slot = slot;
            this.label = label;
        }
    }

    public record Photo(
            // 分页编号，避免前端整数精度损失
            String id,
            // 当时的北京时间对应的毫秒时间戳
            long at,
            // 是否由岛主主动留念
            boolean manual,
            // 特殊回忆的标题
            String moment,
            // 场景数据，不含岛主账号
            VisitVO.Destination scene
    ) {
    }

    // 在读取主岛的事务提交后记录，拍摄失败不应阻止玩家登岛
    public void remember(String islandId) {
        try {
            ZonedDateTime now = ZonedDateTime.now(ZONE);
            if (photoMapper.countToday(islandId, now.toLocalDate(), false) == 0) {
                // 外观、装备和布局必须取自同一个事务快照。
                transactions.executeWithoutResult(status -> save(islandId, now, 0));
            }
        } catch (DuplicateKeyException ignored) {
            // 另一台设备已记录今日第一张
        } catch (DataAccessException exception) {
            log.warn("今日相册留念暂未完成，类型={}", exception.getClass().getSimpleName());
        }
    }

    @Transactional
    public Photo capture(String islandId) {
        //1、仅接收拍摄意图，不接收浏览器上传的场景或时间
        ZonedDateTime now = ZonedDateTime.now(ZONE);
        long count = photoMapper.countToday(islandId, now.toLocalDate(), true);
        require(count < DAILY_LIMIT, "今天已经拍了 12 张，明天再来留念吧");
        try {
            return save(islandId, now, (int) count + 1);
        } catch (DuplicateKeyException exception) {
            throw invalid("刚刚已有新的留念，请重新打开相册");
        }
    }

    private Photo save(String islandId, ZonedDateTime now, int slot) {
        //2、复用好友可见场景白名单，跳过聊天、生活记录和库存数量
        IslandEntity island = store.load(islandId);
        inventoryService.loadScene(island);

        return insert(island, now, slot);
    }

    // 与当次游戏事件共用事务，失败不能凭空留下一张照片
    public void milestone(IslandEntity island, ZonedDateTime now, Moment moment) {
        if (!photoMapper.containsMemory(island.getIslandId(), moment.slot)) {
            try {
                insert(island, now, moment.slot);
            } catch (DuplicateKeyException ignored) {
                // 两位朋友同时初次登岛，保留已写入的一张
            }
        }
    }

    private Photo insert(IslandEntity island, ZonedDateTime now, int slot) {
        PhotoEntity row = new PhotoEntity();
        row.setIslandId(island.getIslandId());
        row.setTakenOn(now.toLocalDate());
        row.setTakenAt(now.toInstant().toEpochMilli());
        row.setSlot(slot);
        VisitVO.Destination visible = SceneView.of(null, island, now);
        // 旧版的 scene 仍能反序列化。新字段单独存储，回放不查询当前岛上的猫。
        row.setScene(visible.withDetails(null, null));
        row.setCatLook(visible.life().catLook());
        row.setBeds(visible.beds());
        photoMapper.insert(row);

        return view(row);
    }

    public Timeline<Photo> page(String islandId, Long beforeAt, Long beforeId) {
        Timeline.validate(beforeAt, beforeId);
        return Timeline.from(photoMapper.page(islandId, beforeAt, beforeId), this::view);
    }

    private Photo view(PhotoEntity row) {
        String title = Arrays.stream(Moment.values()).filter(item -> item.slot == row.getSlot())
                .map(item -> item.label).findFirst().orElse("");
        boolean manual = row.getSlot() >= 1 && row.getSlot() <= DAILY_LIMIT;

        CatLook look = row.getCatLook() == null ? CatLook.ORIGINAL : row.getCatLook();
        return new Photo(row.getId().toString(), row.getTakenAt(), manual, title, row.getScene().withDetails(row.getBeds(), look));
    }
}
