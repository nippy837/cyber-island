# 小岛部署

**沉浸厨房版本升级**　无需 DDL。首次启用协作操作请先阅读[备份和兼容回退步骤](../docs/kitchen.md#发布与回退)，用 `build-immersive-fallback.sh` 和发布前的完整程序包构建兼容界面。旧后端无法直接解码新存档。下面两个历史版本的补偿及迁移操作只用于尚未做过对应升级的实例。

## 海面精简与顾客模型升级

从已支持餐厅的版本升级时无需 DDL。保留四项原始能力编号，停止受理温泉与森林的购买。详见[去向与验收](../docs/coast-audit.md)。下方餐厅首次上线的兼容包用于旧厨房向餐厅的过渡，不适用于本次补偿后的回退。

1. 在隔离环境执行下方发布前验收、跨版本照片与好友访问检查。用关闭网络的新建临时 MySQL 8 实例执行 `python3 -B deploy/verify-facilities.py --isolated --socket "$TEST_SOCKET"`。脚本校验本机 socket，创建并清理随机测试库，覆盖版本冲突、重复执行与中途失败。
2. 保留应用原包及摘要。为受影响的数据建立一致性备份，验证可读性并限制访问权限。检查在线操作，选择空闲窗口。切换时会话和未转存的试玩会失效。
3. 通过已有安全连接方式在进程内创建选中了小岛库的独立 PyMySQL 连接，使用默认元组游标与 UTF-8，不要共用其他事务。将 `deploy` 加入模块路径，导入 [refund_facilities.reconcile](refund_facilities.py)。执行 `plan = reconcile(db)` 只读试算。逐项核对拥有标记、已发流水、补偿总额和布置数。切勿凭坐标、日记或照片认定付款。
4. 用下方带 `EXPECTED_CURRENT_SHA256` 的发布脚本切换。确认首页、静态资源和 API 正常，在线 `rules.areas` 仅包含 `garden`、`aquarium`、`observatory`、`archipelago`。补偿前可恢复刚才的原包。
5. 复查试算与之前完全相同后，调用 `reconcile(db, apply=True, expected=plan, backup=path)`。传入私有目录中**不存在**的新文件路径。脚本以 0600 权限保存岛内编号、版本、权益、四组布置数据、余额与待退项目并回读核验。计划摘要、版本或余额有变则中止，查明差异后重新试算。切勿绕过比对或覆盖旧备份。
6. 提交后再次试算应为零。核对流水、余额、日记、版本、未撤销的权益、原有鱼和照片。流水是已返还的凭据，保留它们。补偿后不再启用能重新出售这两个项目的包。如需撤回美术改动，保留本版服务端和入口，单独构建兼容前端并重新验收。数据纠错按岛核对新版本和后续收支，按差额追加更正，勿用全库回灌覆盖玩家进度。

## 海边餐厅发布与回退

本次沿用 `farm.kitchen` 和 `apple_ready_at`。旧苹果的 12 个位置保持原编号，新增 6 个位置在读取时补齐。已部署实例无需重建表。发布前对小岛业务表做一致性快照并验证压缩包，保留线上应用包及其 SHA-256。参见[定价、模拟和隔离库回归](../docs/dining-economy.md)。

1. 在餐厅版本源码下执行 `./deploy/build-dining-fallback.sh`，脚本在独立目录构建第二阶段界面和兼容新存档的服务端。该包禁止新开场，已接订单保留在存档里，恢复餐厅版后可以继续。用隔离库和 `verify-kitchen.py --isolated --fallback-port 18088 --dining-fallback` 验证切换前后库存、相册和任务。
2. 将验证过的兼容包放到服务器应用目录下的 `backups/compatible-<完整 SHA256>.jar`。发布时将 `EXPECTED_CURRENT_SHA256` 设为当前包摘要，`RECOVERY_SHA256` 设为兼容包摘要，再运行 `./deploy/publish.sh <SSH 目标>`。脚本会同时保留运行中的原包。
3. 需要手动回退界面时，先确认没有并发发布，核对兼容包摘要，将其复制到临时文件后原子替换应用包，仅重建 island 容器并检查首页与试玩接口。避免直接使用不识别订单的原包或以全库回灌覆盖上线后的进度。兼容包与新包共享服务端核心逻辑，服务端缺陷仍需修复并重新验证。

## 已部署实例

- 应用目录为 `/opt/cyber-island`。Docker Compose 使用 Java 21，内存上限 320 MiB，仅发布到 `127.0.0.1:18083`。
- 数据库在已有 Docker 网络 `lincong-mysql` 上，MySQL 容器名为 `mysql8`。新库只授权下表列出的业务权限。
- `cyber-island-web.service` 独立运行 Caddy，使用 `/etc/cyber-island/host` 的 `ISLAND_HOST` 和同目录下的 Caddyfile。公网 80 用于证书验证和 HTTPS 跳转，443 提供网页与 API。证书状态留在 `/var/lib/cyber-island-web`，由 Caddy 自动续期。
- 原有 `caddy.service` 在首次部署前已失败。独立实例与它使用相同的 80、443 端口。后续如要启用原服务，先统一反代配置，不能让两套服务同时绑定这些端口。
- 不要提交 `.env`、私钥、存档标识和数据库密码。应用容器不使用 MySQL 管理员账号。

## 升级已有数据库

| 应用表 | 所需权限 |
| --- | --- |
| cyber_island、cyber_island_inventory、cyber_island_layout、cyber_island_wallet | SELECT、INSERT、UPDATE |
| cyber_island_account、cyber_island_diary、cyber_island_wallet_log | SELECT、INSERT |
| cyber_island_friend | SELECT、INSERT、UPDATE、DELETE |
| cyber_island_visit、cyber_island_album、cyber_island_goal_archive | SELECT、INSERT |
| cyber_island_log | INSERT |

### 群岛与好友偷菜

已有小猫造型与航程的实例只需新增一列。先做一致性备份，覆盖 cyber_island 及关联的布局、背包、钱包和相册。核验压缩文件和校验值后，在目标库检查字段。

```sql
SELECT data_type, is_nullable FROM information_schema.columns
WHERE table_schema = DATABASE() AND table_name = 'cyber_island' AND column_name = 'crop_shares';
```

查不到时执行一次 [crop_shares.sql](../backend/crop_shares.sql)。MySQL 8 即时 DDL 会独立提交，建议将会话 lock_wait_timeout 设为 5 秒。遇到锁等待或服务器拒绝即时加列时先排查，不自动改为拷贝表。确认字段为可空 JSON，存量记录可读后再换包。新库已在 schema.sql 中包含该列。布局继续按世界坐标读写，无须批量改老存档。

回滚时保留该列。旧包看不到已分走的金币，已经发生分成时直接用旧版收获会多发金币。若需回退，先暂停相关写入，核对尚未收获的分成和钱包流水，再选择保留分成逻辑的修复包。避免用整表回灌覆盖发布后进度。

### 小猫外观、收藏和航程

适用于已有菜园版本。先查询列，再按需执行 [cat_look.sql](../backend/cat_look.sql) 和 [voyage.sql](../backend/voyage.sql)。三条 ALTER 在 MySQL 8 上使用 `ALGORITHM=INSTANT`，DDL 会独立提交。遇到锁等待或某列已存在时，重新查询，只加缺失的列。全新建库使用下方建表脚本即可。

```sql
SELECT table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = DATABASE()
  AND ((table_name = 'cyber_island' AND column_name IN ('cat_look','cat_styles','voyage'))
    OR (table_name = 'cyber_island_album' AND column_name = 'cat_look'));
```

发布前确认四行均为可空 JSON。原有用户首次读取时沿用已存的毛色、花纹、耳朵、尾巴和瞳色，补齐其余参数。旧相册按照片中的历史外观渲染。新照片只保存当时的外观，收藏列表和未结算航程仅岛主可见。无需清空老岛、更新价格或重复执行小屋差价补偿。

回滚到菜园版时保留新增列。旧包能继续读写原字段，期间新造型与进行中的航程在旧界面不可见。恢复新包后可继续。发布前后分别复核原岛屿和相册行数，并核对一次账号读档、试玩和访客模式。

### 菜园与小屋

1. **先加列**　已分表的旧实例在发布前执行 [garden.sql](../backend/garden.sql)。先查 `information_schema.columns`，只执行缺失列对应的语句。MySQL 8 使用 `ALGORITHM=INSTANT`，分别增加可空的 `cyber_island.farm` 和 `cyber_island_album.beds`。DDL 会独立提交，遇到超时先核对状态。新库的建表脚本已含这两列。
2. **验证旧存档**　原花圃仍是三块。首次加载时根据房屋最高等级和原菜园扩建记录推导地块数量，第一次写入才填充新字段。旧照片可以照常回放。无需重置余额或更改应用授权。
3. **发布并记录时间**　按下方步骤发布。记录首次上线新价格的容器启动时间，转换为 Unix 毫秒并固定保存。回滚时保留两个新字段，旧包能继续读写原有数据。回滚期间暂停换价补偿，核对新增升级记录后再决定如何处理。
4. **核算差价**　使用独立的 PyMySQL 维护连接，关闭自动提交。仅核对切换前的二、三级小屋旧价支出。分钱包之前没有明细的岛，依据对应的自动建造日记核算。二级退 145 金币和 1 木材，三级再退 120 金币和 1 木材。四、五级价格和原菜园价格未变。

```python
from deploy.refund_cottage import reconcile

totals = reconcile(connection, first_start_ms)  # 只试算，返回 islands、coins、wood 三项
```

核对三项汇总后，将核准的字典作为 `expected` 调用 `reconcile(connection, first_start_ms, apply=True, expected=approved)`。汇总发生变化会整批回滚。余额、木材、版本、收支明细和日记在一个事务内更新。凭「小屋升级差价返还」流水去重，执行后用原时间再试算，三项均应为 0。不要把首次切换时间换成以后某次重启的时间。

### 更早版本的兼容处理

**账号注册时间**　新库使用 [account.sql](../backend/account.sql)。若已有账号表的 `created_at` 是 `TIMESTAMP`，先备份存档标识摘要和原始时间戳，再用独立连接执行一次 [account_time.sql](../backend/account_time.sql)。脚本在北京时间会话中将历史值转成 `DATETIME`，无需再加 8 小时。新账号由数据库按北京时间生成注册时间，应用无需重启。

直接查 `created_at` 即可看到北京时间。用 `NOW()`、`CURDATE()` 统计注册量或用 `UNIX_TIMESTAMP(created_at)` 核对时间时，先将查询会话设为 `+08:00`。每个账号在迁移前后的时间戳应完全一致。若需回退，在同一时区将该列改回 `TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP`。小岛创建日和账号注册时间含义不同，游客转入账号时保留原岛的创建日。

**旧版待办**　保留原有的 `cyber_island_todo`、`cyber_island_todo_record` 两张表、主表的 `last_task_on`、`streak` 两个字段和原有授权，以便回滚旧包。新版不再读写这些数据。新库只需上表列出的 12 张表。

尚未启用排障日志的实例，执行一次 [log.sql](../backend/log.sql)，仅给应用账号增加 `cyber_island_log` 的 INSERT 权限。新库的 [schema.sql](../backend/schema.sql) 已包含此表。上线后按下方「排查请求」核对真实入库。回退 Jar 时保留日志表。

较早版本如缺少纪念树或相册表，发布前按需执行 [goal_archive.sql](../backend/goal_archive.sql) 和 [album.sql](../backend/album.sql)。给应用账号增加这两张表的 SELECT 和 INSERT，以及到访表的 SELECT。新版本启动时会查询这三张表。无需搬迁原有存档，回退应用时保留新增表和权限。

以下步骤仅用于从单表 JSON 存档升级。已分表的实例请跳过，新库直接走「首次安装」。迁移前先在独立空库演练，正式切换前暂停旧应用的写入。

1. 备份旧 Jar 和数据库。保持原账号表与好友表不变。预先建立独立空候选库，迁移进程需对原存档有读取权限，对候选库有建表和读写权限。应用本身无需管理权限。
2. 从仓库根目录加载 [migrate_storage.py](migrate_storage.py)，传入已经选中候选库的 PyMySQL 连接和源库名，调用 `migrate(connection, source)`。源库必须已包含旧版 life、collection 等字段。旧版待办和完成记录保留在源表备份中，不写入候选库。此脚本面向个人小岛小规模迁移，执行中对每条记录回读核验。连接由运行环境在进程内建立，不要保存明文口令。
3. 检查返回的十张表行数，包括可能为零的流水和互动表。旧日记按原有文本模板推断分类，正文和发生时间不变。旧余额作为期初余额。迁移只创建候选表，不会切换应用。
4. 在写入暂停期间用一条 MySQL `RENAME TABLE` 把旧 cyber_island 改为备份表，同时将候选库全部十张业务表移入正式库。核对表权限，启动新包，验证余额、日记、纪念树、布局及 HTTPS。确认后再清理本次演练用的临时库和授权。
5. 若开放流量前验证失败，停应用，反向移动十张表并恢复旧表名，再切回同版备份 Jar。已产生新写入时需先保留并核对增量，避免直接覆盖进度。

## 启用私有背景音乐

开启音乐功能本身无需新增数据表。出行搭配随小岛生活进度保存，新增服饰沿用背包表。音频文件和小型播放设置单独存放在服务器磁盘上，更新 Jar 不会清空音乐。

1. 在应用目录运行 `sudo install -d -m 0700 -o 10001 -g 10001 /opt/cyber-island/music`。使用新版 [compose.yaml](compose.yaml) 将目录挂到 `/app/music` 并指定 `MUSIC_DIR`。容器其余应用文件系统保持只读。
2. 同步 [Caddyfile](Caddyfile)，校验后重启独立的 `cyber-island-web.service`。仅音乐上传 POST 允许 13 MiB 的 multipart 请求，单曲上限 12 MiB，其他请求仍限 8 KB。CSP 的 media-src 允许本站和 blob 音频。
3. 将这个私有目录纳入数据库之外的备份，保留文件权限。不要把它映射为静态站点。按每个账号一首歌预留磁盘空间，更换期间还会短暂保存候选文件。

## 更新现有实例

登录会话、未注册的试玩和临时停靠信息保存在当前实例内。发布后用户需要重新登录。试玩一小时无请求或应用重启即失效，注册转存完成的岛不受影响。正式服采用单实例，同岛多人依赖同一进程，不能直接扩为多副本。生产保持默认 Secure Cookie，反向代理应覆盖客户端地址和协议信息。只在本地 HTTP 开发环境设置 `COOKIE_SECURE=false`。

在项目根目录运行，替换 SSH 目标。先确认在线版本符合预期，再传入当前包的 SHA-256，防止覆盖他人的发布。启动时有数秒短暂中断。

**首次升级到协作厨房**　表结构没有变化，但老程序无法读取写入了 `job.work` 等字段的存档。先做一致性快照，用旧版静态资源和当前后端构建兼容包，在隔离库验证两版交替读档。在服务器放好兼容包，发布时必须同时指定 `RECOVERY_SHA256`。命令和手动恢复步骤见[协作厨房发布说明](../docs/kitchen.md#发布与回退)。下面的简化命令仅适用于旧包能继续读取新存档的情况。

```bash
./build.sh
ssh ubuntu@your-server 'sha256sum /opt/cyber-island/cyber-island.jar'
EXPECTED_CURRENT_SHA256='已核对的64位校验值' ./deploy/publish.sh ubuntu@your-server
```

脚本需要服务器安装 rsync、flock、curl 和 Python 3。脚本加锁后校验新包、现网包和备份，替换 Jar 并重建应用。首页或小岛接口检查失败会自动尝试恢复旧包并重新检查。服务器应用目录内的 `releases.log` 记录提交、状态和校验值。出现 `recovery_failed` 时需立即检查应用日志与数据库权限。脚本不会修改数据库结构、Caddy 或 Compose 配置。仅在表结构一致时可直接回滚 Jar。跨单表存档迁移的回滚按上方步骤处理。

## 首次安装到同类主机

1. 安装 Docker Compose、Java 21 JRE 镜像、rsync 和支持短期 IP 证书的 Caddy。确认 80 和 443 空闲且公网可达。
2. 新库依次执行 [schema.sql](../backend/schema.sql)、[account.sql](../backend/account.sql) 和 [friends.sql](../backend/friends.sql)，跳过 `growth.sql`、`sailing.sql` 和 `life.sql`。创建专用账号并限制到应用网段和上文列出的表权限。根据实际环境修改 [compose.yaml](compose.yaml) 的网络、库名、主机和账号。
3. 将 compose.yaml 放在 `/opt/cyber-island`，目录权限设为 700。通过服务器密钥管理或同目录权限 600 的 `.env` 注入 `DB_PASSWORD`。按上方音乐配置创建可写目录。首次安装用 rsync 将构建好的 Jar 放到应用目录，命名为 cyber-island.jar 并设为 644，运行 `docker compose up -d island`。之后使用更新脚本。
4. 将 [Caddyfile](Caddyfile) 放在 `/etc/cyber-island`，同目录新建 `host`，内容为 `ISLAND_HOST=你的公网IP`。将 [服务文件](cyber-island-web.service) 装到 `/etc/systemd/system`，运行 `sudo systemctl daemon-reload` 和 `sudo systemctl enable --now cyber-island-web`。使用已有反向代理时，直接将独立站点反代至本机 18083，跳过独立 Caddy 服务。

## 发布前验收

先执行 `./build.sh`。时间模拟从 Jar 加载 Java 21 领域代码。镜头和动作测试使用前端安装的 Three.js。这三项不连接数据库。带 --isolated 的检查只能在连接独立测试库的本机实例上运行，账号和接口用例会注册临时用户并写入测试数据。实例监听 127.0.0.1:8080，使用 HTTP 时设置 COOKIE_SECURE=false。界面检查需要本地 Chrome 和可由 Node 加载的 Playwright。

```bash
./deploy/verify-time.sh
node deploy/verify-camera.mjs
node deploy/verify-layout.mjs
node deploy/verify-path.mjs --stress
node deploy/verify-world.cjs --isolated
node deploy/verify-motion.mjs
node deploy/verify-guests.mjs
python3 -B deploy/verify.py --isolated
node deploy/verify-outfit.cjs --isolated
node deploy/verify-ui.cjs --isolated
node deploy/verify-companion.cjs --isolated
# 安装了 Playwright WebKit 时也可检查触摸布局与键盘缩放
node deploy/verify-companion.cjs --isolated --webkit
```

群岛触控测试使用本机 Chrome。可将 ISLAND_PREVIEW 指向空目录以保留截图。寻路压力测试覆盖 5000 次合法摆放。好友双方的并发结算和布局存档另用 `python3 -B deploy/verify-harbor.py --isolated`。它需要 PyMySQL、可写的临时 MySQL 实例和连接同一测试库的后端。脚本只访问回环地址，默认 API 端口 8080，数据库端口 33389，可通过 --port 和 --db-port 调整。临时库名为 lightfresh，使用隔离实例的本机 root 空密码连接，切勿对日常实例使用这个配置。

外观与航程验收走本机试玩，检查混搭、跨页保留草稿、收藏、重载、触控缩放、邀请小鱼、投喂和移动鱼缸。Chrome 用例还会让主画布失去 WebGL 上下文再恢复，验证减少动态时能重新绘制。换机型验证时应记录浏览器、设备像素比、画质档、实际画布分辨率和采样时长。模拟手机视口只反映布局和输入兼容性。验收后清理独立测试实例与测试库。正式发布使用已验收的同一份 Jar。

### 实测帧间隔

全解锁对照单独使用 `node deploy/measure-frames.cjs --isolated --world --unlocked`。这会通过 [verify-coast.py](verify-coast.py) 在本机 8080 注册新测试岛，并仅在 127.0.0.1:33389 的 `lightfresh` 临时库内为该岛准备资源。旧包加 `--baseline`，端口 18089、测试库 `before1227`。测试凭据由父进程通过管道接收，不要单独保存准备脚本的输出。分别搭配默认档、`--fine`、`--soft`、`--phone`，采集全景、家园和美食岛各 6 秒。也可追加 `--repeat` 做连续切换。结束后清理这两套一次性环境。

关闭其他渲染任务后依次执行。原始 JSON 写到标准输出，进度写到标准错误。使用本机隔离实例的匿名首页和独立浏览器上下文，不需要登录。

```bash
node deploy/measure-frames.cjs --isolated
node deploy/measure-frames.cjs --isolated --fine
node deploy/measure-frames.cjs --isolated --phone
node deploy/measure-frames.cjs --isolated --phone --soft
node deploy/measure-frames.cjs --isolated --phone --webkit
node deploy/measure-frames.cjs --isolated --phone --cpu4
node deploy/measure-frames.cjs --isolated --world
node deploy/measure-frames.cjs --isolated --world --phone --soft
node deploy/measure-frames.cjs --isolated --repeat
```

`--world` 分别测家园、全景、美食岛、木桥和跟猫，可搭配 --webkit、--fine 等选项。每个视角稳定后采样约 5.5 秒。`--repeat` 预热后做 12 轮四个视角切换，通过环境变量 ISLAND_ROUNDS 可指定 1 到 120 轮。记录初始、每六轮和末轮的 JS 堆、每帧绘制次数、三角形和 WebGL 资源计数。旧版对照用 `--baseline`，需在本机 18089 端口启动旧包。

默认测试中，全岛、跟猫、室内和猫咪近景在稳定后各采样 8 秒。衣橱蓬松造型采样 4.8 秒，停下操作后再测 2.2 秒。脚本按画布记录主帧缓冲的颜色清屏，排除离屏通道。FPS 表示每秒提交的画面数，P95 是按帧间隔从小到大排列的第 95 百分位，单位为毫秒。衣橱闲置应停止绘制，背后的主场景主动降频。`--cpu4` 使用 Chrome 调试协议模拟 CPU 四倍降速。设备发热、续航、系统合成和屏幕实际显示帧率需另测。

## 排查请求

应用保留控制台输出。每个进入 Spring 的 `/api` 请求（含注册登录、同岛同步、音乐及异常）返回服务端生成的 `X-Request-Id`。使用有查询权限的维护账号，按浏览器网络面板中响应头的编号检索。日志时间为北京时间，后台提交可能稍晚于响应。

```sql
SELECT logged_at, event_kind, log_level, route, action_type, revision,
       http_status, elapsed_ms, error_code, error_type, message, stack_trace
FROM cyber_island_log
WHERE request_id = '替换为响应头中的 X-Request-Id'
ORDER BY logged_at, id;
```

不知道请求编号时，可以先按报错时间找。

```sql
SELECT logged_at, request_id, logger_name, route, action_type,
       http_status, error_type, message
FROM cyber_island_log
WHERE log_level = 'ERROR'
ORDER BY logged_at DESC, id DESC
LIMIT 50;
```

- `REQUEST` 每个接口请求一条，`APP` 包含应用与框架日志，同一请求可关联多条事件。`HISTORY` 为启用日志表时从旧容器找回的历史事件，旧版本没有请求号。静态资源正常访问、浏览器控制台和反向代理日志不在接口日志范围内。
- `account_key` 为已认证岛屿内部随机编号的 SHA-256 前 24 位十六进制字符。未认证请求和登录失败不记录账号。只保留路由模板、枚举、状态和异常位置等诊断信息，动态内容经过筛选，不存请求正文、密码、会话或异常消息原文。
- 业务事务失败后仍可查看请求结果。写入器只占一个后台线程，短暂失败会保留原编号并退避重试。每批最多 64 条，队列最多 4096 条。长时间不可写导致队列满时，溢出事件仅留在控制台。进程异常退出、连接池不可用或启动未完成时可能缺少日志。检查 Docker 输出中的「日志入库失败」或「缓冲已满」。
- 接口日志不采样，也没有自动删除。前台同岛同步每 4 秒一次，持续在线 1 小时约 900 条同步记录。定期查看表占用，按需要导出归档。

## 检查

在服务器上查看运行状态。业务异常向前端返回中文提示。

```bash
cd /opt/cyber-island
docker compose ps
docker compose logs --tail 50
systemctl status cyber-island-web --no-pager
curl -fsS http://127.0.0.1:18083/ -o /dev/null
```

发布后检查 HTTPS 和证书。以下账号和存档操作在隔离实例中验证。

1. 未登录先试玩，种菜、摘苹果、进屋摸猫、收获、升级、煮汤。刷新保留进度，注册新账号后检查地块、余额、等级和衣橱。另开会话登录旧账号，核对原进度、升级差价和「生活 → 好友」。
2. 注册新岛，签到后并发采摘同一颗苹果。采摘只结算一次，应有 32 金币、11 经验。拾取海鸥礼物后应有 14 经验。刷新确认余额、经验和背包内容，检查「生活 → 纪念树」中的树龄。
3. 用两个测试账号按昵称互加，检查未同意时不能登岛。用已达 3 级且摆好帆船的账号从好友列表拜访，确认能从成熟的花或菜分取一次金币、不能再取同一株、不能收苹果，能返航。移除好友后，两边的列表均应更新，再次出航应被拒绝。
4. 4 级时检查小人锁定，5 级保存搭配，核对同岛头像和穿戴。上传大于 8 KB 的音频，调整音量，换号后应无法读取原账号的文件，切回原账号可以恢复并删除。
