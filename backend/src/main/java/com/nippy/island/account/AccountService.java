package com.nippy.island.account;

import com.nippy.island.diary.DiaryService;
import com.nippy.island.home.IslandMapper;
import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.inventory.InventoryService;
import com.nippy.island.wallet.WalletEntity;
import com.nippy.island.wallet.WalletService;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.Pbkdf2PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

import static org.springframework.security.crypto.password.Pbkdf2PasswordEncoder.SecretKeyFactoryAlgorithm.PBKDF2WithHmacSHA256;

@Service
@RequiredArgsConstructor
public class AccountService {

    private static final Pattern USERNAME = Pattern.compile("[a-zA-Z0-9_]{3,24}");
    private static final int MIN_PASSWORD_LENGTH = 8;
    private static final int MAX_PASSWORD_LENGTH = 64;

    // 每个密码生成独立的 16 字节随机盐
    private final Pbkdf2PasswordEncoder encoder = new Pbkdf2PasswordEncoder("", 16, 600_000, PBKDF2WithHmacSHA256);

    // 未注册账号也执行相同的密码校验流程
    private final String placeholderHash = encoder.encode(UUID.randomUUID().toString());

    private final AccountMapper accountMapper;
    private final IslandMapper islandMapper;
    private final WalletService walletService;
    private final InventoryService inventoryService;
    private final DiaryService diaryService;

    // 注册与游客岛迁移在同一事务内完成，任一步失败都保留原岛
    @Transactional(rollbackFor = Exception.class)
    public IslandOwner register(AccountDTO input, String guestId, IslandEntity trial) {
        //1、账号岛使用独立标识，游客接口仅接受标准 UUID
        String username = validate(input);
        String islandId = input.isImportGuest() ? claim(guestId, input.getRevision())
                : "u_" + UUID.randomUUID().toString().replace("-", "");

        AccountEntity account = new AccountEntity();
        account.setUsername(username);
        account.setIslandId(islandId);
        account.setPasswordHash(encoder.encode(input.getPassword()));

        //2、由唯一索引处理并发重名
        try {
            accountMapper.insert(account);
        } catch (DuplicateKeyException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "这个账号已注册，请登录或换个名字");
        }

        //3、认领的旧岛已经迁入各领域表，仅新建岛需要开户
        if (!input.isImportGuest()) {
            IslandEntity island = trial == null ? new IslandEntity() : trial;
            island.setIslandId(islandId);
            island.setRevision(1L);
            if (trial == null) {
                island.setCreatedOn(LocalDate.now(ZoneId.of("Asia/Shanghai")));
                island.getFarm().setGuide(true);
            }
            islandMapper.insert(island);
            WalletEntity opening = walletService.open(islandId);
            if (trial != null) {
                walletService.settle(island, opening, "试玩结余", System.currentTimeMillis());
                inventoryService.save(island, Map.of());
                island.getLife().getPendingEntries().forEach(entry -> diaryService.append(islandId, entry));
            }
        }

        return new IslandOwner(username, islandId);
    }

    private String claim(String guestId, Long revision) {
        IslandEntity guest = guestId == null ? null : islandMapper.guest(guestId);
        if (guest == null || revision == null || revision < 1 || islandMapper.claim(guestId, revision) != 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "游客进度已变化，请重新确认后注册");
        }

        return guest.getIslandId();
    }

    // 登录仅读取该账号名下的小岛
    public IslandOwner login(AccountDTO input) {
        //1、按统一格式查找账号
        String username = validate(input);
        AccountEntity account = accountMapper.findByUsername(username);

        //2、密码不匹配和账号不存在返回相同提示
        String hash = account == null ? placeholderHash : account.getPasswordHash();
        if (!encoder.matches(input.getPassword(), hash) || account == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "账号或密码不正确");
        }

        return new IslandOwner(username, account.getIslandId());
    }

    // 注册、登录、加好友与出航共用同一套昵称规则
    public static String normalizeUsername(String value) {
        String username = value == null ? "" : value.strip();

        if (!USERNAME.matcher(username).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "昵称请用 3 至 24 位英文字母、数字或下划线");
        }

        return username.toLowerCase(Locale.ROOT);
    }

    private String validate(AccountDTO input) {
        String username = normalizeUsername(input.getUsername());
        String password = input.getPassword();
        int length = password == null ? 0 : password.codePointCount(0, password.length());

        if (length < MIN_PASSWORD_LENGTH || length > MAX_PASSWORD_LENGTH || password.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "密码请用 8 至 64 个字符，不能全为空格");
        }

        return username;
    }
}
