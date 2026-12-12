package com.nippy.island.web;

import com.nippy.island.account.IslandOwner;
import com.nippy.island.account.LoginLimiter;
import com.nippy.island.social.FriendDTO;
import com.nippy.island.social.FriendListVO;
import com.nippy.island.social.FriendService;
import com.nippy.island.social.HarborService;
import com.nippy.island.social.VisitDTO;
import com.nippy.island.social.VisitVO;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/island")
@RequiredArgsConstructor
public class SocialController {

    private final FriendService friendService;
    private final LoginLimiter loginLimiter;
    private final HarborService harborService;

    // 打开好友列表时读取最新申请和已确认好友
    @GetMapping("/friends")
    public ResponseEntity<FriendListVO> friends(HttpServletRequest request) {
        IslandOwner owner = SessionSupport.requireOwner(request);

        return SessionSupport.view(owner, friendService.list(owner.username()));
    }

    // 无需帆船即可管理好友，不允许游客和旧会话操作
    @PostMapping("/friends")
    public ResponseEntity<FriendListVO> updateFriends(HttpServletRequest request, @RequestBody FriendDTO input) {
        RequestLogFilter.action(input.type(), null);
        IslandOwner owner = SessionSupport.requireOwner(request);

        if (input.type() == FriendDTO.Type.ADD) {
            loginLimiter.check("friend:" + owner.islandId());
        }

        return SessionSupport.view(owner, friendService.apply(owner.username(), input));
    }

    // 每次出发都核验出航条件和当前好友关系
    @PostMapping("/visit")
    public ResponseEntity<VisitVO> visit(HttpServletRequest request, @RequestBody VisitDTO input) {
        RequestLogFilter.revision(input.revision());
        IslandOwner owner = SessionSupport.requireOwner(request);
        VisitVO result = harborService.arrive(owner, input);
        harborService.dock(owner, result);
        RequestLogFilter.revision(result.home().revision());

        return SessionSupport.view(owner, result);
    }

    // 互动只接受好友昵称和明确的动作，不接受对方存档
    @PostMapping("/interact")
    public ResponseEntity<VisitVO> interact(HttpServletRequest request, @RequestBody HarborService.Interaction input) {
        RequestLogFilter.action(input.type(), input.revision());
        IslandOwner owner = SessionSupport.requireOwner(request);
        VisitVO result = harborService.interact(owner, input);
        RequestLogFilter.revision(result.home().revision());

        return SessionSupport.view(owner, result);
    }

    // 仅同步同岛角色和公共景色
    @PostMapping("/harbor")
    public ResponseEntity<HarborService.Harbor> harbor(HttpServletRequest request, @RequestBody HarborService.Pulse input) {
        IslandOwner owner = SessionSupport.requireOwner(request);
        return SessionSupport.view(owner, harborService.sync(owner, input));
    }
}
