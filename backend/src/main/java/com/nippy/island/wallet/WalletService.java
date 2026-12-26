package com.nippy.island.wallet;

import com.nippy.island.common.Timeline;
import com.nippy.island.home.model.IslandEntity;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

import static com.nippy.island.common.Rules.require;

@Service
@RequiredArgsConstructor
public class WalletService {

    private final WalletMapper walletMapper;
    private final WalletLogMapper logMapper;

    public record ReceiptVO(
            // 流水编号
            String id,
            // 结算时刻
            long at,
            // 金币变化
            int coins,
            // 钻石变化
            int diamonds,
            // 变化原因
            String reason,
            // 结算后金币
            int balance,
            // 结算后钻石
            int diamondBalance
    ) {
    }

    public WalletEntity open(String islandId) {
        WalletEntity wallet = new WalletEntity();
        wallet.setIslandId(islandId);
        wallet.setCoins(0);
        wallet.setDiamonds(0);

        walletMapper.insert(wallet);
        return wallet;
    }

    public WalletEntity load(IslandEntity island) {
        WalletEntity wallet = walletMapper.selectById(island.getIslandId());
        require(wallet != null, "暂时无法读取余额");
        island.setCoins(wallet.getCoins());
        island.getCollection().put("diamond", wallet.getDiamonds());

        return wallet;
    }

    // 只在主存档版本更新成功后结算。余额与流水共用事务，版本唯一键防止重复入账
    public void settle(IslandEntity island, WalletEntity wallet, String reason, long timestamp) {
        int diamonds = island.getCollection().get("diamond");
        int coinDelta = island.getCoins() - wallet.getCoins();
        int diamondDelta = diamonds - wallet.getDiamonds();
        if (coinDelta == 0 && diamondDelta == 0) {
            return;
        }

        //1、校验结算结果，余额不能为负
        require(island.getCoins() >= 0 && diamonds >= 0, "余额不足");
        wallet.setCoins(island.getCoins());
        wallet.setDiamonds(diamonds);
        require(walletMapper.updateById(wallet) == 1, "余额更新失败");

        //2、保留变动和结算后的余额，流水不包含私人内容
        WalletLogEntity row = new WalletLogEntity();
        row.setIslandId(island.getIslandId());
        row.setOccurredAt(timestamp);
        row.setRevision(island.getRevision());
        row.setCoins(coinDelta);
        row.setDiamonds(diamondDelta);
        row.setBalance(island.getCoins());
        row.setDiamondBalance(diamonds);
        row.setReason(reason);
        logMapper.insert(row);
    }

    public Timeline<ReceiptVO> page(String islandId, Long beforeAt, Long beforeId) {
        Timeline.validate(beforeAt, beforeId);
        List<WalletLogEntity> rows = logMapper.page(islandId, beforeAt, beforeId);

        return Timeline.from(rows, row -> new ReceiptVO(row.getId().toString(), row.getOccurredAt(),
                row.getCoins(), row.getDiamonds(), row.getReason(), row.getBalance(), row.getDiamondBalance()));
    }
}
