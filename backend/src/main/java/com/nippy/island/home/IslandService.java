package com.nippy.island.home;

import com.nippy.island.album.AlbumService;
import com.nippy.island.common.TextRules;
import com.nippy.island.decoration.ShopService;
import com.nippy.island.exploration.ExplorationService;
import com.nippy.island.farming.FarmingService;
import com.nippy.island.goal.GoalArchiveService;
import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.LifeState;
import com.nippy.island.inventory.InventoryEntity;
import com.nippy.island.inventory.InventoryService;
import com.nippy.island.life.LifeDTO;
import com.nippy.island.life.LifeService;
import com.nippy.island.nature.GullService;
import com.nippy.island.nature.IslandNature;
import com.nippy.island.nature.SeaWeather;
import com.nippy.island.social.VisitMapper;
import com.nippy.island.todo.TodoService;
import com.nippy.island.todo.TodoVO;
import com.nippy.island.wallet.WalletEntity;
import com.nippy.island.wallet.WalletService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

import static com.nippy.island.common.Rules.require;

@Service
@RequiredArgsConstructor
public class IslandService {

    private static final ZoneId ZONE = ZoneId.of("Asia/Shanghai");
    // 每日签到奖励
    static final int DAILY_COINS = 30;
    static final int DAILY_XP = 10;
    private static final int NAME_LIMIT = 10;

    private final TransactionTemplate transactions;
    private final AlbumService albumService;
    private final IslandMapper islandMapper;
    private final IslandStore store;
    private final WalletService walletService;
    private final InventoryService inventoryService;
    private final TodoService todoService;
    private final GoalArchiveService goalArchiveService;
    private final VisitMapper visitMapper;

    // 游客不读取私人数据，原游客凭据只参与转入时的版本校验
    public IslandVO preview(String guestId) {
        ZonedDateTime now = ZonedDateTime.now(ZONE);
        IslandEntity preview = new IslandEntity();
        preview.setCreatedOn(now.toLocalDate());
        preview.setGullItem("fries");
        if (guestId != null) {
            IslandEntity guest = islandMapper.guest(guestId);
            preview.setRevision(guest == null ? 0 : guest.getRevision());
        }

        return view(preview, now, List.of());
    }

    public IslandVO getIsland(String islandId) {
        //1、同一个事务快照内读取主岛、余额、布置和待办，避免拼接不同版本
        IslandVO result = transactions.execute(status -> {
            ZonedDateTime now = ZonedDateTime.now(ZONE);
            IslandEntity island = store.load(islandId);
            if (IslandNature.advance(island, now.toInstant().toEpochMilli()) && !store.trySave(island)) {
                return null;
            }

            return full(island, now);
        });

        //2、离线变化已由并发请求结算时，在新事务中重读，不重复发奖或写日记
        if (result == null) {
            result = transactions.execute(status -> full(store.load(islandId), ZonedDateTime.now(ZONE)));
        }

        //3、相册独立记录每天第一次登岛，不参与主岛版本竞争
        albumService.remember(islandId);
        return result;
    }

    public IslandVO full(IslandEntity island, ZonedDateTime now) {
        walletService.load(island);
        inventoryService.load(island);
        inventoryService.loadLayout(island, false);

        return view(island, now, todoService.list(island.getIslandId(), now.toLocalDate()));
    }

    private IslandVO view(IslandEntity island, ZonedDateTime now, List<TodoVO> tasks) {
        LocalDate today = now.toLocalDate();
        long day = ChronoUnit.DAYS.between(island.getCreatedOn(), today) + 1;

        return new IslandVO(island.getName(), island.getCoins(), island.getXp(), island.level(),
                island.getGullItem(), island.getGullReadyAt(), island.getCollection(), IslandVO.Life.of(island.getLife()),
                day, island.getRevision(), today.equals(island.getClaimedOn()), island.getHarvests(), island.getPlots(),
                island.getOwned(), island.getPlaced(), island.getAppleReadyAt(), tasks, today.equals(island.getLastTaskOn()),
                today.toString(), TodoService.streak(island, today), FarmingService.SEEDS, ExplorationService.ROUTES,
                IslandRules.CURRENT,
                island.getIslandId() == null ? List.of() : visitMapper.recent(island.getIslandId(), today),
                now.toInstant().toEpochMilli());
    }

    @Transactional(rollbackFor = Exception.class)
    public IslandPatchVO apply(String islandId, IslandActionDTO input) {
        require(input.type() != null, "请选择操作");
        return change(islandId, input.revision(), input, null);
    }

    @Transactional(rollbackFor = Exception.class)
    public IslandPatchVO life(String islandId, LifeDTO input) {
        require(input.type() != null, "请选择生活操作");
        return change(islandId, input.revision(), null, input);
    }

    private IslandPatchVO change(String islandId, Long revision, IslandActionDTO action, LifeDTO life) {
        //1、先验证操作版本，按玩法读取相关数据，普通摘果不查待办、布置或日记
        ZonedDateTime now = ZonedDateTime.now(ZONE);
        long timestamp = now.toInstant().toEpochMilli();
        IslandEntity island = store.load(islandId, revision);
        boolean advanced = IslandNature.advance(island, timestamp);
        IslandActionDTO.Type type = action == null ? null : action.type();
        // 关联树的周奖励会连同收藏整组返回，避免默认的空背包覆盖已有礼物。
        boolean linked = type == IslandActionDTO.Type.COMPLETE_TODO && island.getLife().getGoals().stream()
                .anyMatch(goal -> goal.taskKey() != null && goal.taskKey().equals(action.value()));
        boolean stock = life != null || linked || type == IslandActionDTO.Type.PICK_GULL
                || type == IslandActionDTO.Type.BUY || type == IslandActionDTO.Type.TOGGLE;
        boolean layout = life == null ? type == IslandActionDTO.Type.BUY || type == IslandActionDTO.Type.TOGGLE
                : switch (life.type()) {
                    case LAYOUT, STOW, RESTORE, RESET_ITEM, RESET_LAYOUT, UNDO_LAYOUT -> true;
                    default -> false;
                };
        boolean includeLife = advanced || stock || type == IslandActionDTO.Type.HARVEST
                || type == IslandActionDTO.Type.COMPLETE_TODO || type == IslandActionDTO.Type.DELETE_TODO
                || type == IslandActionDTO.Type.LINK_GOAL
                || (type == IslandActionDTO.Type.ADD_TODO && action.goalDays() != null);
        WalletEntity wallet = walletService.load(island);
        Map<String, InventoryEntity> items = stock ? inventoryService.load(island) : Map.of();
        if (includeLife) {
            inventoryService.loadLayout(island, false);
        }

        //2、只有业务规则能决定物品价格、进度及本次奖励
        IslandChange change = IslandChange.before(island, type, includeLife);
        if (life != null) {
            if (layout) {
                goalArchiveService.checkOwner(islandId, life.value());
            }
            LifeService.apply(island, life, now);
        } else {
            act(island, action, now);
        }

        // 入缸、扩建和摘花会立即改变栖息地，不等下次进岛才更新
        if (type == IslandActionDTO.Type.HARVEST || life != null && (life.type() == LifeDTO.Type.TANK
                || life.type() == LifeDTO.Type.UNTANK || life.type() == LifeDTO.Type.BUILD)) {
            island.getLife().setEnvironment(IslandNature.visible(island, SeaWeather.at(timestamp), timestamp));
        }

        //3、版本、奖励、流水和日记保持同一事务
        island.getLife().setLastSeen(timestamp);
        LifeState.Goal completed = island.getLife().getCompletedGoal();
        store.save(island);
        if (completed != null) {
            albumService.milestone(island, now, completed.days() >= 30
                    ? AlbumService.Moment.MONTH : AlbumService.Moment.TREE);
        } else if (life != null && life.type() == LifeDTO.Type.UPGRADE) {
            albumService.milestone(island, now, AlbumService.Moment.HOUSE);
        }
        walletService.settle(island, wallet, reason(type, life), timestamp);
        if (stock) {
            inventoryService.save(island, items);
        }
        if (layout) {
            inventoryService.saveLayout(island);
        }

        //4、只返回本次变化，空清单也必须通知前端
        boolean tasks = type == IslandActionDTO.Type.ADD_TODO || type == IslandActionDTO.Type.DELETE_TODO
                || type == IslandActionDTO.Type.COMPLETE_TODO;

        return new IslandPatchVO(island, timestamp, change, tasks ? todoService.list(islandId, now.toLocalDate()) : null);
    }

    private void act(IslandEntity island, IslandActionDTO action, ZonedDateTime now) {
        String value = action.value() == null ? "" : action.value().strip();

        switch (action.type()) {
            case RENAME -> {
                TextRules.requireTitle(value, NAME_LIMIT, "岛名");
                island.setName(value);
            }
            case CHECK_IN -> {
                require(!now.toLocalDate().equals(island.getClaimedOn()), "今天的奖励已经领过了");
                island.setCoins(island.getCoins() + DAILY_COINS);
                island.setXp(island.getXp() + DAILY_XP);
                island.setClaimedOn(now.toLocalDate());
            }
            case PLANT -> FarmingService.plant(island, value, action.plot(), now);
            case HARVEST -> FarmingService.harvest(island, value, now);
            case PICK_APPLE -> FarmingService.pickApple(island, value, now);
            case BUY -> ShopService.buy(island, value);
            case TOGGLE -> ShopService.toggle(island, value);
            case ADD_TODO -> todoService.add(island, value, action, now);
            case LINK_GOAL -> todoService.linkGoal(island, value, action.goalDays(), now);
            case COMPLETE_TODO -> todoService.complete(island, value, now);
            case DELETE_TODO -> todoService.remove(island, value);
            case PICK_GULL -> GullService.pickGull(island, now);
        }
    }

    private String reason(IslandActionDTO.Type action, LifeDTO life) {
        if (life != null) {
            return switch (life.type()) {
                case COLLECT -> "沙滩拾取";
                case WISH -> "星光许愿";
                case SELL -> "出售渔获";
                case CHECK_GOAL -> "目标打卡";
                case UPGRADE -> "升级房屋";
                case BUILD -> "建设小岛";
                case EXPLORE -> "远航探险";
                case SOUVENIR -> "远航纪念品";
                default -> "岛上生活";
            };
        }

        return switch (action) {
            case BUY -> "商店购买";
            case COMPLETE_TODO -> "完成待办";
            case CHECK_IN -> "每日签到";
            case PICK_GULL -> "海鸥礼物";
            case PICK_APPLE -> "采摘苹果";
            case HARVEST -> "收获鲜花";
            default -> "小岛活动";
        };
    }
}
