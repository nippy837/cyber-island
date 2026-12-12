package com.nippy.island.social;

import com.nippy.island.account.AccountEntity;
import com.nippy.island.account.AccountMapper;
import com.nippy.island.account.AccountService;
import com.nippy.island.home.IslandMapper;
import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.inventory.InventoryService;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class FriendService {

    private final FriendMapper friendMapper;
    private final AccountMapper accountMapper;
    private final IslandMapper islandMapper;
    private final InventoryService inventoryService;

    // 每次操作都从服务端会话获取发起人，客户端只需提供对方的昵称
    @Transactional(rollbackFor = Exception.class)
    public FriendListVO apply(String username, FriendDTO input) {
        //1、统一大小写，排除无效操作和自己
        require(input.type() != null, "请选择好友操作");
        String other = AccountService.normalizeUsername(input.username());
        require(!username.equals(other), "不能添加自己为好友");
        String key = FriendEntity.key(username, other);

        //2、根据申请方向和当前状态修改，过期请求不能覆盖已处理的关系
        switch (input.type()) {
            case ADD -> add(username, other, key);
            case ACCEPT -> require(friendMapper.accept(key, username) == 1, "这条申请已失效");
            case DECLINE, CANCEL, REMOVE -> require(friendMapper.remove(key, username, input.type()) == 1,
                    "好友状态已变化，请重新查看列表");
        }

        //3、返回已更新的列表，不改动双方的小岛存档
        return list(username);
    }

    private void add(String username, String other, String key) {
        require(accountMapper.findProfile(other) != null, "没有找到这位岛主，请核对昵称");

        FriendEntity request = new FriendEntity();
        request.setPairKey(key);
        request.setSender(username);
        request.setRecipient(other);

        try {
            friendMapper.insert(request);
        } catch (DuplicateKeyException ex) {
            // 双方恰好互发申请时，后发的一方自动同意先发的请求
            require(friendMapper.accept(key, username) == 1, "已是好友或已发出申请，请查看列表");
        }
    }

    // 只取本人的关系。申请未通过时不披露对方的岛名和等级
    @Transactional(readOnly = true)
    public FriendListVO list(String username) {
        //1、批量映射已确认好友的昵称和存档
        List<FriendEntity> rows = friendMapper.listByUsername(username);
        List<String> names = rows.stream()
                .filter(FriendEntity::isAccepted)
                .map(row -> otherName(row, username))
                .toList();
        Map<String, IslandEntity> profiles = profiles(names);

        //2、优先展示收到的申请，同组按昵称排序
        List<IslandFriend> friends = rows.stream()
                .map(row -> {
                    String other = otherName(row, username);
                    if (row.isAccepted()) {
                        IslandEntity island = profiles.get(other);
                        return new IslandFriend(other, IslandFriend.Status.FRIEND, island.getName(), island.level());
                    }

                    IslandFriend.Status status = username.equals(row.getRecipient())
                            ? IslandFriend.Status.INCOMING : IslandFriend.Status.OUTGOING;
                    return new IslandFriend(other, status, null, null);
                })
                .sorted(Comparator.comparing(IslandFriend::status).thenComparing(IslandFriend::username))
                .toList();

        return new FriendListVO(friends);
    }

    private String otherName(FriendEntity row, String username) {
        return username.equals(row.getSender()) ? row.getRecipient() : row.getSender();
    }

    private Map<String, IslandEntity> profiles(List<String> names) {
        if (names.isEmpty()) {
            return Map.of();
        }

        Map<String, String> byIsland = accountMapper.listProfiles(names).stream()
                .collect(Collectors.toMap(AccountEntity::getIslandId, AccountEntity::getUsername));

        return islandMapper.listProfiles(List.copyOf(byIsland.keySet())).stream()
                .collect(Collectors.toMap(island -> byIsland.get(island.getIslandId()), Function.identity()));
    }

    // 出发时独立核验双向好友关系，旧列表和已移除的好友不能继续访问
    public IslandEntity destination(String username, String other) {
        FriendEntity relation = friendMapper.selectById(FriendEntity.key(username, other));
        require(relation != null && relation.isAccepted(), "请先成为好友再出航");

        AccountEntity account = accountMapper.findProfile(other);
        require(account != null, "找不到这位好友");
        IslandEntity target = islandMapper.findDestination(account.getIslandId());
        require(target != null, "暂时找不到这座小岛");

        inventoryService.loadScene(target);

        return target;
    }

    private void require(boolean valid, String message) {
        if (!valid) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
        }
    }
}
