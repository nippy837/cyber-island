package com.nippy.island.web;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nippy.island.account.LoginLimiter;
import com.nippy.island.decoration.ShopService;
import com.nippy.island.farming.FarmingService;
import com.nippy.island.home.IslandService;
import com.nippy.island.home.IslandVO;
import com.nippy.island.home.model.CatLook;
import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.kitchen.KitchenService;
import com.nippy.island.kitchen.WorkGesture;
import com.nippy.island.life.LifeDTO;
import com.nippy.island.life.LifeService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.concurrent.ThreadLocalRandom;

import static com.nippy.island.common.Rules.require;

// 试玩只存在于浏览器的服务端会话。只接受指令，不接受浏览器上传余额、背包或地块快照。
@RestController
@RequiredArgsConstructor
public class TrialController {

    static final String KEY = "islandTrial";
    private final IslandService islands;
    private final LoginLimiter limiter;
    private final ObjectMapper mapper;

    enum Action {
        PLANT, HARVEST, PICK_APPLE, BUY, TOGGLE, PET, UPGRADE, SOUP, GUIDE, COOK, SERVE, STORE, EAT, OPEN, PAUSE, RESUME_SHIFT, CLOSE, TICK, HELP, WORK,
        CAT_LOOK, CAT_PIN, CAT_APPLY, CAT_UNPIN,
        VOYAGE, CHOOSE, LAND, FISH_FEED, TANK_PLACE, TANK, UNTANK
    }

    record Command(Action type, String value, Integer plot, CatLook catLook, Long revision, WorkGesture work) {
    }

    static IslandEntity current(HttpSession session) {
        return (IslandEntity) SessionSupport.attribute(session, KEY);
    }

    // 试玩与账号岛使用相同的结算规则。只在到期时复制一次，避免并发读取改写旧快照。
    IslandVO snapshot(HttpSession session) {
        if (session == null) return null;
        synchronized (session) {
            IslandEntity trial = current(session);
            if (trial == null) return null;
            ZonedDateTime now = ZonedDateTime.now(ZoneId.of("Asia/Shanghai"));
            var job = trial.getFarm().getKitchen().getJob();
            if (job != null && trial.getFarm().getKitchen().getRestaurant().shift == null && now.toInstant().toEpochMilli() >= job.readyAt()) {
                trial = copy(mapper, trial);
                KitchenService.finish(trial, now.toInstant().toEpochMilli());
                trial.setRevision(trial.getRevision() + 1);
                session.setAttribute(KEY, trial);
            }
            return islands.trialView(trial, now);
        }
    }

    static void checkRevision(IslandEntity source, Long revision) {
        if (source == null || revision == null || source.getRevision() != revision) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "试玩进度已变化，已重新载入");
        }
    }

    static IslandEntity copy(ObjectMapper mapper, IslandEntity source) {
        // 写时复制，日记条目不可变且不参与 JSON 序列化，单独保留至注册事务。
        IslandEntity copy = mapper.convertValue(source, IslandEntity.class);
        copy.getLife().getPendingEntries().addAll(source.getLife().getPendingEntries());
        return copy;
    }

    @PostMapping("/api/island/trial")
    public ResponseEntity<IslandVO> trial(HttpServletRequest request, @RequestBody Command command) {
        require(command.type() != null && command.revision() != null, "请选择操作");
        require(SessionSupport.checkContext(request, request.getHeader(SessionSupport.CONTEXT_HEADER)) == null,
                "已登录的小岛不能试玩");
        HttpSession session = request.getSession(false);
        if (session == null) {
            if (command.revision() != 0) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "试玩已结束，请重新开始");
            }
            limiter.check("trial:" + request.getRemoteAddr());
            session = request.getSession();
        }
        synchronized (session) {
            IslandEntity previous = current(session);
            ZonedDateTime now = ZonedDateTime.now(ZoneId.of("Asia/Shanghai"));
            IslandEntity island;
            if (previous == null && command.revision() == 0) {
                island = new IslandEntity();
                island.setCreatedOn(now.toLocalDate());
                island.getFarm().setGuide(true);
                // 旧窗口不能靠相同的操作次数写进新一轮试玩。给 JS 安全整数留足递增空间。
                island.setRevision(ThreadLocalRandom.current().nextLong(1L << 40, 1L << 52));
                session.setMaxInactiveInterval(60 * 60);
            } else {
                checkRevision(previous, command.revision());
                island = copy(mapper, previous);
            }
            RequestLogFilter.action(command.type(), command.revision());
            island.setFeedback(null);
            KitchenService.finish(island, now.toInstant().toEpochMilli());
            apply(island, command, now);
            island.setRevision(island.getRevision() + 1);
            session.setAttribute(KEY, island);
            return SessionSupport.view(null, islands.trialView(island, now));
        }
    }

    private void apply(IslandEntity island, Command command, ZonedDateTime now) {
        String value = command.value() == null ? "" : command.value().strip();
        switch (command.type()) {
            case PLANT -> FarmingService.plant(island, value, command.plot(), now);
            case HARVEST -> FarmingService.harvest(island, value, now);
            case PICK_APPLE -> FarmingService.pickApple(island, value, now);
            case BUY -> {
                require("christmasSet".equals(value) || Integer.valueOf(0).equals(ShopService.PRICES.get(value)),
                        "注册后可以购物");
                ShopService.buy(island, value);
            }
            case TOGGLE -> ShopService.toggle(island, value);
            case UPGRADE, PET, SOUP, GUIDE, COOK, SERVE, STORE, EAT, OPEN, PAUSE, RESUME_SHIFT, CLOSE, TICK, HELP, WORK, CAT_LOOK, CAT_PIN, CAT_APPLY, CAT_UNPIN,
                 VOYAGE, CHOOSE, LAND, FISH_FEED, TANK_PLACE, TANK, UNTANK -> {
                require(command.type() != Action.VOYAGE || "tide".equals(value), "试玩可以去潮汐湾");
                require(command.type() != Action.UPGRADE || island.getLife().getHouseLevel() < 2, "注册后可以继续扩建");
                LifeService.apply(island, new LifeDTO(LifeDTO.Type.valueOf(command.type().name()),
                        value, null, command.catLook(), command.revision(), command.work()), now);
            }
        }
    }
}
