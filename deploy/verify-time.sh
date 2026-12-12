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
"${JAVA_HOME:?请使用 Java 21}/bin/jshell" --class-path "$classpath" -s - <<'JAVA' | tee "$temp/output"
import java.time.*;
import com.nippy.island.home.model.*;
import com.nippy.island.nature.*;
import com.nippy.island.goal.GoalService;
import com.nippy.island.fishing.FishingService;
import com.nippy.island.farming.FarmingService;
{
    var start = ZonedDateTime.of(2026, 12, 12, 12, 0, 0, 0, ZoneId.of("Asia/Shanghai"));
    long epoch = start.toInstant().toEpochMilli();
    for (int interval : List.of(12, 24, 168)) {
        var island = new IslandEntity();
        island.setCreatedOn(start.toLocalDate());
        for (int hours = 0; hours <= 168; hours += interval) {
            IslandNature.advance(island, epoch + hours * 3600000L);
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
    GoalService.addGoal(life, "年度阅读", "study,365", epoch);
    String goal = life.getGoals().getFirst().id();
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
        GoalService.checkGoal(island, goal, now.toLocalDate().toString(), time);
        if (island.getXp() - xp != 15 + Math.min(5, (i - 1) / 7)) throw new AssertionError("每日收益");
        if (island.getCollection().get("diamond") != i / 7) throw new AssertionError("每周钻石");
        life.getPendingEntries().clear();
        if (Set.of(1,7,30,365).contains(i)) System.out.println("已推进 " + i + " 天");
    }
    if (!life.getDiscoveries().containsAll(souvenirs) || !life.getGoals().isEmpty()
            || life.getArchivedGoals() != 1 || life.getCompletedGoal() == null) throw new AssertionError("全年归档");
    for (boolean received : List.of(false,true)) {
        var angler = new IslandEntity();
        var progress = angler.getLife();
        if (received) List.of("puffer","koi","clown","lantern","snowfish","rainfish","jelly","bluefish").forEach(progress::discover);
        progress.setBiteAt(epoch);
        FishingService.reel(angler, epoch + 1);
        if (angler.getXp() != 5 || progress.getPendingEntries().size() != 1) throw new AssertionError("首次亲钓");
    }
    System.out.println("模拟通过");
}
/exit
JAVA
grep -qx '模拟通过' "$temp/output"
