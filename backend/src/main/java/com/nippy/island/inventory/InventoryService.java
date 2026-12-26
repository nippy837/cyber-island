package com.nippy.island.inventory;

import com.nippy.island.decoration.LayoutService;
import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.LifeState;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class InventoryService {

    // 可叠加的海鸥物品。钻石按货币记入钱包
    private static final Set<String> SUPPLIES = Set.of("fries", "crumbs", "rod");

    private final InventoryMapper inventoryMapper;
    private final LayoutMapper layoutMapper;

    public Map<String, InventoryEntity> load(IslandEntity island) {
        List<InventoryEntity> rows = inventoryMapper.items(island.getIslandId(), false);
        rows.forEach(item -> {
            String code = item.getItemCode();
            if (SUPPLIES.contains(code)) {
                island.getCollection().put(code, item.getQuantity());
            } else {
                island.getOwned().add(code);
                if (item.getPlaced()) {
                    island.getPlaced().add(code);
                }
            }
        });

        return rows.stream().collect(Collectors.toMap(InventoryEntity::getItemCode, Function.identity()));
    }

    // 访客只查询摆放中的物件和当前布局，不读持有数量和撤销历史
    public void loadScene(IslandEntity island) {
        loadDisplayed(island);
        loadLayout(island, true, true);
    }

    private void loadDisplayed(IslandEntity island) {
        List<String> placed = inventoryMapper.items(island.getIslandId(), true).stream()
                .map(InventoryEntity::getItemCode).toList();
        island.setPlaced(placed);
    }

    public void loadLayout(IslandEntity island, boolean publicOnly, boolean inventoryLoaded) {
        LayoutEntity layout = layoutMapper.find(island.getIslandId(), publicOnly);
        if (layout == null) {
            return;
        }

        LifeState life = island.getLife();
        life.setLayout(layout.getPositions());
        life.setHidden(layout.getHidden());
        life.setPreviousLayout(layout.getPreviousLayout());
        life.setPreviousHidden(layout.getPreviousHidden());
        // 普通收获只读生活进度。有自定义坐标时才补齐场上商品，以免更新后和首次登岛看到的位置不同。
        if (!inventoryLoaded && !life.getLayout().isEmpty()) loadDisplayed(island);
        LayoutService.align(island);
    }

    public void saveLayout(IslandEntity island) {
        LifeState life = island.getLife();
        LayoutEntity row = new LayoutEntity();
        row.setIslandId(island.getIslandId());
        row.setPositions(life.getLayout());
        row.setHidden(life.getHidden());
        row.setPreviousLayout(life.getPreviousLayout());
        row.setPreviousHidden(life.getPreviousHidden());

        if (layoutMapper.updateById(row) == 0 && layoutMapper.selectById(row.getIslandId()) == null) {
            layoutMapper.insert(row);
        }
    }

    // 只更新数量或展示状态发生变化的物品
    public void save(IslandEntity island, Map<String, InventoryEntity> previous) {
        island.getOwned().forEach(code -> saveItem(island.getIslandId(), previous.get(code), code, 1,
                island.getPlaced().contains(code)));
        SUPPLIES.forEach(code -> saveItem(island.getIslandId(), previous.get(code), code,
                island.getCollection().getOrDefault(code, 0), false));
    }

    private void saveItem(String islandId, InventoryEntity item, String code, int count, boolean placed) {
        if (item == null) {
            if (count == 0) {
                return;
            }
            InventoryEntity row = new InventoryEntity();
            row.setIslandId(islandId);
            row.setItemCode(code);
            row.setQuantity(count);
            row.setPlaced(placed);
            inventoryMapper.insert(row);
        } else if (item.getQuantity() != count || item.getPlaced() != placed) {
            item.setQuantity(count);
            item.setPlaced(placed);
            inventoryMapper.updateById(item);
        }
    }
}
