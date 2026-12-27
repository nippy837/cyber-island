#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ $(uname -s) == Darwin ]]; then
  export JAVA_HOME="$(/usr/libexec/java_home -v 21)"
fi
# 从实际构建产物加载领域代码，不启动 Spring，不访问数据库或修改设备时间。
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
unzip -q backend/target/cyber-island.jar 'BOOT-INF/classes/*' 'BOOT-INF/lib/*' -d "$temp"
classpath="$temp/BOOT-INF/classes"
for jar in "$temp"/BOOT-INF/lib/*.jar; do classpath="$classpath:$jar"; done
cat > "$temp/VerifyTime.java" <<'JAVA'
import java.time.*;
import java.util.*;
import com.nippy.island.home.model.*;
import com.nippy.island.nature.*;
import com.nippy.island.fishing.FishingService;
import com.nippy.island.farming.FarmingService;
import com.nippy.island.construction.ConstructionService;
import com.nippy.island.kitchen.KitchenService;
import com.nippy.island.life.*;
import com.nippy.island.decoration.LayoutService;
import com.nippy.island.social.SceneView;
import com.nippy.island.exploration.VoyageService;
class VerifyTime {
static void denied(Runnable action) {
    try { action.run(); }
    catch (org.springframework.web.server.ResponseStatusException expected) {
        if (expected.getStatusCode().value() == 400) return;
        throw expected;
    }
    throw new AssertionError("越级或重复操作不应成功");
}
public static void main(String[] args) {
    var start = ZonedDateTime.of(2026, 12, 12, 12, 0, 0, 0, ZoneId.of("Asia/Shanghai"));
    long epoch = start.toInstant().toEpochMilli();
    for (int interval : List.of(12, 24, 168)) {
        var island = new IslandEntity();
        island.setCreatedOn(start.toLocalDate());
        for (int hours = 0; hours <= 168; hours += interval) {
            IslandNature.advance(island, epoch + hours * 3600000L);
        }
        if (island.getLife().getArchivedGoals() != 1 || island.getLife().getTreeDays() != 0) {
            throw new AssertionError("跨天生长异常");
        }
        var visitors = island.getLife().getEnvironment();
        if (Collections.frequency(visitors, "fox") != 1 || Collections.frequency(visitors, "bunny") != 1) {
            throw new AssertionError("居民到来异常");
        }
    }
    var island = new IslandEntity();
    var life = island.getLife();
    island.setCreatedOn(start.toLocalDate());
    IslandNature.advance(island, epoch);
    FarmingService.plant(island, "tulip", 2, start);
    FarmingService.harvest(island, "2", start.plusMinutes(10));
    if (island.getCoins() != 20 || island.getXp() != 4) throw new AssertionError("郁金香结算");
    IslandNature.advance(island, epoch + 3600000);
    if (life.getTreeDays() != 1 || life.getTreeTarget() != 7) throw new AssertionError("首日树苗");
    int grown = 0;
    var souvenirs = Set.of("springBlossom","summerStar","autumnLeaf","winterFlake");
    for (int i = 1; i <= 365; i++) {
        var now = start.plusDays(i);
        long time = now.toInstant().toEpochMilli();
        IslandNature.advance(island, time);
        String item = life.getEnvironment().stream().filter(souvenirs::contains).findFirst().orElseThrow();
        IslandNature.collect(island, item, time);
        int xp = island.getXp();
        IslandNature.collect(island, item, time);
        if (island.getXp() != xp) throw new AssertionError("重复收藏");
        if (life.isTreeMatured()) grown++;
        if (life.getTreeDays() != (i < 6 ? i + 1 : 0)) throw new AssertionError("按岛龄生长");
        if (life.getArchivedGoals() != (i < 6 ? 0 : 1)) throw new AssertionError("第七天归档");
        if (island.getCollection().get("diamond") != 0 || island.getCoins() != 20) throw new AssertionError("成长不发货币");
        life.getPendingEntries().clear();
        if (Set.of(1,7,30,365).contains(i)) System.out.println("已推进 " + i + " 天");
    }
    if (!life.getDiscoveries().containsAll(souvenirs) || grown != 1) throw new AssertionError("全年归档");
    for (boolean received : List.of(false,true)) {
        var angler = new IslandEntity();
        var progress = angler.getLife();
        if (received) List.of("puffer","koi","clown","lantern","snowfish","rainfish","jelly","bluefish").forEach(progress::discover);
        progress.setBiteAt(epoch);
        FishingService.reel(angler, epoch + 1);
        if (angler.getXp() != 5 || progress.getPendingEntries().size() != 1) throw new AssertionError("首次亲钓");
    }
    // 首株任意菜均速熟，再种时恢复对应花种的周期、雨水加速与结算。
    var crops = Map.of("carrot", "daisy", "tomato", "tulip", "pumpkin", "sunflower");
    for (var pair : crops.entrySet()) {
        var field = new IslandEntity();
        var first = field.getFarm();
        var seed = FarmingService.SEEDS.get(pair.getValue());
        FarmingService.plant(field, pair.getKey(), 3, start);
        var crop = first.getBeds().get(0);
        if (crop.readyAt() != epoch + 8000 || crop.starterSeconds() != 8) throw new AssertionError("首种速熟");
        denied(() -> FarmingService.harvest(field, "3", start.plusSeconds(7)));
        FarmingService.harvest(field, "3", start.plusSeconds(8));
        denied(() -> FarmingService.harvest(field, "3", start.plusSeconds(9)));
        if (field.getCoins() != seed.reward() || field.getXp() != seed.xp() || first.getProduce() != 1)
            throw new AssertionError("首收结算");
        denied(() -> KitchenService.vegetableSoup(field));
        var next = start.plusMinutes(2);
        FarmingService.plant(field, pair.getKey(), 3, next);
        FarmingService.plant(field, pair.getValue(), 0, next);
        if (first.getBeds().get(0).readyAt() != field.getPlots().get(0).readyAt() ||
                first.getBeds().get(0).starterSeconds() != null) throw new AssertionError("花菜生长周期");
        FarmingService.harvest(field, "0", next.plusHours(1));
        FarmingService.harvest(field, "3", next.plusHours(1));
        if (field.getCoins() != seed.reward()*3 || field.getXp() != seed.xp()*3 ||
                first.getHarvests() != 2 || field.getLife().getFlowers() != 1) throw new AssertionError("花菜分账");
    }
    var villa = new IslandEntity();
    var home = villa.getLife();
    var farm = villa.getFarm();
    villa.setCoins(5);
    ConstructionService.upgrade(villa, epoch);
    if (home.getHouseLevel() != 2 || villa.getCoins() != 0 || farm.getBeds().size() != 2)
        throw new AssertionError("二阶菜地");
    denied(() -> ConstructionService.upgrade(villa, epoch));
    denied(() -> FarmingService.irrigate(villa, epoch, "2026-12-12"));
    villa.setXp(550);
    villa.setCoins(2160);
    home.setWood(8);
    for (int level = 3; level <= 5; level++) {
        ConstructionService.upgrade(villa, epoch);
        if (home.getHouse() != level || home.getHouseLevel() != level || farm.getBeds().size() != 3)
            throw new AssertionError("房屋升级");
    }
    ConstructionService.build(villa, "garden", epoch);
    ConstructionService.chooseHouse(home, "1");
    if (home.getHouseLevel() != 5 || home.getHouse() != 1 || villa.getCoins() != 0 ||
            home.getWood() != 0 || farm.getBeds().size() != 4) throw new AssertionError("扩建与外观");
    denied(() -> ConstructionService.upgrade(villa, epoch));
    denied(() -> FarmingService.irrigate(villa, epoch, "2026-12-12"));
    var late = start.withHour(23).withMinute(59);
    long night = late.toInstant().toEpochMilli();
    FarmingService.plant(villa, "tomato", 6, late);
    FarmingService.plant(villa, "sunflower", 1, late);
    var flowers = villa.getPlots();
    long before = flowers.get(1).readyAt();
    FarmingService.irrigate(villa, night, "2026-12-12");
    if (farm.getBeds().get(3).readyAt() != night+6000 || flowers.get(1).readyAt() != night+(before-night)*3/4)
        throw new AssertionError("花房共同灌溉");
    denied(() -> FarmingService.irrigate(villa, night+1, "2026-12-12"));
    FarmingService.irrigate(villa, night+60000, "2026-12-13");
    FarmingService.harvest(villa, "6", late.plusMinutes(1));
    KitchenService.vegetableSoup(villa);
    if (home.getBond() != 2 || farm.getProduce() != 0 || villa.getCoins() != 20) throw new AssertionError("厨房");
    long clearNight = java.util.stream.LongStream.range(0, 24 * 30).map(t -> epoch+t*3600000)
        .filter(t -> SeaWeather.night(t) && "clear".equals(SeaWeather.at(t).sky())).findFirst().orElseThrow();
    var stars = new IslandEntity();
    denied(() -> IslandNature.wish(stars, clearNight, "same-day"));
    stars.getLife().setHouseLevel(3);
    IslandNature.wish(stars, clearNight, "same-day");
    stars.getLife().getAreas().add("observatory");
    denied(() -> IslandNature.wish(stars, clearNight, "same-day"));
    if (stars.getCollection().get("diamond") != 1) throw new AssertionError("观星共享日限");
    System.out.println("种植、五阶住宅、外观切换、灌溉跨日与观星日限通过");
    if (!ConstructionService.AREAS.keySet().equals(Set.of("garden", "aquarium", "observatory", "archipelago")))
        throw new AssertionError("永久升级目录");
    var owner = new IslandEntity();
    owner.setCreatedOn(start.toLocalDate());
    owner.setXp(1450);
    owner.setCoins(3000);
    owner.getCollection().put("diamond", 8);
    owner.getOwned().add("boat");
    owner.getPlaced().add("boat");
    var state = owner.getLife();
    state.getLayout().put("mailbox", "-1.17,1.41,37");
    state.getHidden().add("pine1");
    state.setPreviousLayout(new HashMap<>(Map.of("tree1", "-1.89,-0.46,17")));
    state.setPreviousHidden(new ArrayList<>(List.of("pine2")));
    long wetNight = java.util.stream.LongStream.range(0, 24 * 90).map(t -> epoch+t*3600000)
        .filter(t -> SeaWeather.night(t) && "rain".equals(SeaWeather.at(t).sky())).findFirst().orElseThrow();
    denied(() -> IslandNature.wish(owner, wetNight, "wet"));
    denied(() -> VoyageService.start(owner, "archipelago", "voyage", epoch));
    if (FishingService.capacity(state) != 3) throw new AssertionError("初始鱼缸容量");
    for (String id : List.of("spring", "forest")) denied(() -> ConstructionService.build(owner, id, epoch));
    for (String id : ConstructionService.AREAS.keySet()) {
        var command = new LifeDTO(LifeDTO.Type.BUILD, id, null, null, 1L);
        LifeService.apply(owner, command, start);
        denied(() -> LifeService.apply(owner, command, start));
    }
    if (owner.getCoins() != 220 || owner.getCollection().get("diamond") != 3
            || !state.getLayout().equals(Map.of("mailbox", "-1.17,1.41,37"))
            || !state.getPreviousLayout().equals(Map.of("tree1", "-1.89,-0.46,17")))
        throw new AssertionError("升级收费或布局副作用");
    if (!IslandNature.visible(owner, SeaWeather.at(epoch), epoch).contains("otter"))
        throw new AssertionError("空缸扩容后仍应有水獭");
    state.getFish().put("clown", 11);
    for (int i = 0; i < 10; i++) FishingService.display(state, "clown");
    denied(() -> FishingService.display(state, "clown"));
    IslandNature.wish(owner, wetNight, "wet");
    denied(() -> IslandNature.wish(owner, wetNight, "wet"));
    denied(() -> IslandNature.wish(owner, epoch, "noon"));
    VoyageService.start(owner, "archipelago", "voyage", epoch);
    for (String id : List.of("spring", "forest", "aquarium", "observatory", "archipelago")) {
        denied(() -> LayoutService.move(owner, id + ":0,0,0"));
        denied(() -> LayoutService.resetItem(owner, id));
        state.getLayout().put(id, "6,-3,42");
        state.getPreviousLayout().put(id, "-6,-3,90");
        state.getHidden().add(id);
        state.getPreviousHidden().add(id);
    }
    state.getAreas().addAll(List.of("forest", "spring"));
    LayoutService.align(owner);
    var view = SceneView.of("friend", owner, start).life();
    if (!view.layout().equals(Map.of("mailbox", "-1.17,1.41,37")) || !view.hidden().equals(List.of("pine1")))
        throw new AssertionError("好友与相册的可见布置");
    LayoutService.undo(owner);
    if (!state.getLayout().equals(Map.of("tree1", "-1.89,-0.46,17")) || !state.getHidden().equals(List.of("pine2"))
            || !state.getAreas().containsAll(List.of("spring", "forest")) || state.getTank().size() != 10
            || !"archipelago".equals(owner.getVoyage().getRun().getRoute()))
        throw new AssertionError("撤销布置不能改动购买凭据、小鱼或航程");
    System.out.println("升级、鱼缸、水獭、阴雨夜许愿、私人群岛航线、好友与历史撤销通过");
    System.out.println("模拟通过");
}
}
JAVA
"${JAVA_HOME:?请使用 Java 21}/bin/java" --class-path "$classpath" "$temp/VerifyTime.java"
