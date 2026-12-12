# 小满岛 · 我的赛博小岛

打开网页就能拥有一座 3D 小岛。点花圃种下第一颗小雏菊，10 秒后收获。第一天有 120 枚金币，签到再领 30 枚，刚好可以买下柠檬号帆船。

![小满岛实机画面](docs/island.png)

## 登录与换岛

打开首页，点「登录 / 注册」。也可以通过「设置 → 岛主账号」进入。第一次注册后会直接登岛，后续在其他设备上登录同一账号即可继续玩。

- 账号用 3 至 24 位英文字母、数字或下划线，不区分大小写。密码 8 至 64 个字符。暂不支持自助找回密码，请妥善保存。
- 游客已有进度时，注册默认勾选「将当前游客小岛转入新账号」。整座岛的进度都会保留，包括待办、完成记录和每颗苹果的成熟时间。转入后，原游客凭据无法再访问这座岛。
- 取消勾选时，新账号从 120 枚金币开始，本地游客进度保留。登录已有账号也会保留游客进度。
- 点账号名 → 退出登录，再登录另一个账号即可换岛。同一浏览器中的标签页共享登录状态。共用设备请在离开前退出。
- 登录会话在连续 12 小时不活跃或应用重启后失效。账号进度保存在 MySQL，重新登录即可继续。游客进度依赖当前浏览器的站点数据。

## 玩法

游戏内点「设置 → 玩法说明」即可查看简明指引。

- 点底栏「待办」，写下「读书 20 分钟」，选好奖励再点「＋」。可选 10、15、20、25、30 枚金币。默认只做一次，勾选「每天重复」后按北京时间零点重置。做完点任务左侧的圆圈领金币。
- 每天完成至少一项待办就算打卡。从连续第 2 天起，每天首项额外奖励 5 枚金币。点「待办 → 完成记录」按日期查看近 90 天的奖励。删除待办会保留完成记录。
- 两棵苹果树各有 6 颗果实。点红苹果看它落地，每颗赚 3 枚金币。也可点「种植 → 摘一颗」。每颗苹果摘下后独立生长，60 秒后再次变红，离线也会长。
- 点左上角的橘猫头像修改岛名。点屋前的小猫、灯塔、海鸥或码头看对白。信箱会提醒还有几件待办，点树冠可以问问苹果熟了几颗。
- 从首次存档当天算起，按北京时间计算的头 7 天里，松树、灌木、苹果树和野花会慢慢长高。房屋、灯塔等建筑保持原来的大小。
- 花圃有三个空位，种花免费。小雏菊、郁金香、向日葵分别需要 10、30、60 秒，收获可得 10、15、20 枚金币。离线时照常生长。
- 商店里的帐篷、气球、风车、帆船买下后会自动摆放。背包可以收起和重新摆放，重复摆放不扣金币。
- 左右拖动旋转，双指捏合或滚轮缩放。键盘聚焦小岛后可用左右方向键、加减键和 Home 键。相机保存不含界面的 PNG。
- 当地时间 19 点亮灯，次日 6 点天亮。签到按北京时间零点更新。晴天是岛内设定，不读取位置或真实天气。

## 本地启动

需要 JDK 21、Maven 3.9、Node.js 22.12+ 和 MySQL 8。构建脚本在 macOS 上只对当前进程选择 JDK 21。

1. 新库依次运行 [存档表脚本](backend/schema.sql) 和 [账号表脚本](backend/account.sql)，无需执行 `growth.sql`。已有存档表缺少苹果和待办字段时，先按[升级说明](deploy/README.md)执行一次 [growth.sql](backend/growth.sql)。应用仅需存档表的 SELECT、INSERT、UPDATE 和账号表的 SELECT、INSERT 权限。
2. 在终端设置 `DB_URL`、`DB_USER`、`DB_PASSWORD`。使用本地开发账号，数据库密码由终端静默读取。
3. 在项目根目录构建并启动，打开 [本地小岛](http://localhost:8080)。

```bash
export DB_URL='jdbc:mysql://localhost:3306/springcloud?connectionTimeZone=Asia/Shanghai'
export DB_USER=cyber_island_app
# 仅限本机的 HTTP 联调，线上默认开启 Secure
export COOKIE_SECURE=false
read -rs DB_PASSWORD
export DB_PASSWORD
./build.sh
java -jar backend/target/cyber-island.jar
```

只改前端时，保留 Java 进程并另开终端运行 `npm --prefix frontend run dev`。Vite 把同源的 `/api` 请求代理到本机 8080。生产构建把 Vue 产物打入同一个 Spring Boot Jar。

## 代码入口

| 位置 | 用途 |
| --- | --- |
| [AccountForm.vue](frontend/src/AccountForm.vue) | 注册、登录和游客岛转入选项 |
| [AccountService.java](backend/src/main/java/com/nippy/island/AccountService.java) | 账号校验、密码摘要和游客岛迁移事务 |
| [App.vue](frontend/src/App.vue) | 操作栏、对话框、键盘与触摸事件 |
| [TodoPanel.vue](frontend/src/TodoPanel.vue) | 待办清单、打卡日历与完成记录 |
| [island.js](frontend/src/island.js) | 浏览器匿名标识、服务端时钟校准、冲突后重新读取 |
| [world](frontend/src/world) | Three.js 程序化建模、岸线着色器、相机、灯光与动效 |
| [IslandService.java](backend/src/main/java/com/nippy/island/IslandService.java) | 花果成熟、签到、待办奖励和存档规则 |
| [IslandMapper.java](backend/src/main/java/com/nippy/island/IslandMapper.java) | MyBatis-Plus Lambda 查询和带版本条件的更新 |
| [部署说明](deploy/README.md) | 发布、检查与回滚 |

## 接口与数据

游客使用 `X-Island-Id` 携带浏览器生成的 UUID v4。登录后，服务端根据 HttpOnly 会话识别账号，不接受客户端指定账号岛。游客存档与账号存档使用不同格式的标识。不要把游客标识、会话或密码放进 URL 和日志。

先读 `GET /api/island`。每个 POST 都需带上最近响应的 `X-Island-Context` 请求头。账号变化时旧操作会被拒绝。响应头 `X-Island-Account` 仅在已登录时返回。接口在同一个 Java 进程内处理，没有下游 RPC。

| 接口 | 行为 |
| --- | --- |
| `POST /api/island/register` | username、password、importGuest、revision，成功后直接登录 |
| `POST /api/island/login` | username、password，返回该账号当前小岛 |
| `POST /api/island/logout` | 注销本浏览器会话，返回游客小岛 |
| `GET /api/island` | 获取岛名、天数、金币、花圃、装饰、版本号、签到状态和服务器时间 |
| `POST /api/island/action` | 提交一次操作，返回保存后的完整状态 |

每次操作使用上次读取的 `revision`。新游客首次提交为 0。下面的请求会添加一项每天重复、奖励 20 枚金币的待办。

```json
{"type":"ADD_TODO","value":"读书 20 分钟","daily":true,"reward":20,"revision":0}
```

| type | value |
| --- | --- |
| RENAME | 1 至 10 个字符的岛名 |
| CHECK_IN | 可以省略 |
| PLANT | daisy、tulip、sunflower |
| HARVEST | 字符串 0、1、2，对应从左到右三个花圃 |
| PICK_APPLE | 字符串 `"0"` 至 `"11"`，对应 `appleReadyAt` 的下标 |
| ADD_TODO | 1 至 50 个字符的标题。另可传 `daily`（默认 false）和 `reward`（默认 10，可选 10、15、20、25、30） |
| COMPLETE_TODO、DELETE_TODO | 待办编号 `todos[].id`，分别用于完成和删除 |
| BUY、TOGGLE | tent、balloons、windmill、boat |

响应中的 `appleReadyAt` 是 12 颗苹果各自的成熟时间戳（毫秒），小于等于 `serverTime` 时可摘。`todos` 最多 50 项，`done` 表示当前是否完成。`today` 是北京时间日期，`streak` 是连续打卡天数。`history` 按完成时间倒序返回近 90 天最多 4500 条记录，`reward` 已包含 `bonus`。

服务器决定时间、价格和收益。并发首次写入由主键约束保护，后续写入需匹配存档版本。版本冲突返回 409，页面同步后再由玩家决定是否继续。参数错误返回 400，登录失败返回 401，注册和登录共用每来源每分钟 15 次的限制，超限返回 429，存储错误返回 500。

## 界面与验证

参照 [apple-design-skill](https://github.com/dickwu/apple-design-skill/tree/244c4464ceac61de5aedbf5e406fe4734bade999) 实现。控件使用系统字体、Lucide 图标和手绘 SVG。玻璃材质只用于浮动操作层（`materials.md › Liquid Glass`）。移动端按 44 像素点击区域设计（`buttons.md › Best practices`）。支持系统减少动态效果（`motion.md › Best practices`）和浅深配色。三维场景、海浪和昼夜变化是本项目的设计选择。

首版用该 Skill 的 contrast 脚本核对了 14 组文字配色。浅色最小值 5.31:1，深色最小值 5.76:1。无 WebGL 2 时显示静态全景，种植和背包仍可通过底栏操作。已在独立 Chrome 的桌面和手机尺寸下检查交互，未做真机帧率测试。
