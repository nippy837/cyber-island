# 小满岛 · 我的赛博小岛

打开网页就能拥有一座 3D 小岛。点花圃种下第一颗小雏菊，10 秒后收获。第一天有 120 枚金币，签到再领 30 枚，刚好可以买下柠檬号帆船。

![小满岛实机画面](docs/island.png)

## 玩法

- 点左上角的橘猫头像修改岛名、查看收获记录。点屋前的小猫，听听它在想什么。
- 花圃有三个空位，种花免费。小雏菊、郁金香、向日葵分别需要 10、30、60 秒，收获可得 10、15、20 枚金币。离线时照常生长。
- 商店里的帐篷、气球、风车、帆船买下后会自动摆放。背包可以收起和重新摆放，重复摆放不扣金币。
- 左右拖动旋转，双指捏合或滚轮缩放。键盘聚焦小岛后可用左右方向键、加减键和 Home 键。相机保存不含界面的 PNG。
- 当地时间 19 点亮灯，次日 6 点天亮。签到按北京时间零点更新。晴天是岛内设定，不读取位置或真实天气。

**进度保存在 MySQL，进入存档的匿名标识保存在当前浏览器。** 首次操作才写入数据库。清除网站数据、更换浏览器或设备会进入新岛。没有账号找回机制，请保留当前站点数据，不要分享存档标识。

## 本地启动

需要 JDK 21、Maven 3.9、Node.js 22.12+ 和 MySQL 8。构建脚本在 macOS 上只对当前进程选择 JDK 21。

1. 在本地空库中运行 [backend/schema.sql](backend/schema.sql)。给应用账号授予这张表的 SELECT、INSERT、UPDATE 权限。
2. 在终端设置 `DB_URL`、`DB_USER`、`DB_PASSWORD`。使用本地开发账号，数据库密码由终端静默读取。
3. 在项目根目录构建并启动，打开 [本地小岛](http://localhost:8080)。

```bash
export DB_URL='jdbc:mysql://localhost:3306/springcloud?connectionTimeZone=Asia/Shanghai'
export DB_USER=cyber_island_app
read -rs DB_PASSWORD
export DB_PASSWORD
./build.sh
java -jar backend/target/cyber-island.jar
```

只改前端时，保留 Java 进程并另开终端运行 `npm --prefix frontend run dev`。Vite 把同源的 `/api` 请求代理到本机 8080。生产构建把 Vue 产物打入同一个 Spring Boot Jar。

## 代码入口

| 位置 | 用途 |
| --- | --- |
| [App.vue](frontend/src/App.vue) | 操作栏、对话框、键盘与触摸事件 |
| [island.js](frontend/src/island.js) | 浏览器匿名标识、服务端时钟校准、冲突后重新读取 |
| [world](frontend/src/world) | Three.js 程序化建模、岸线着色器、相机、灯光与动效 |
| [IslandService.java](backend/src/main/java/com/nippy/island/IslandService.java) | 花期、价格、签到、收获和存档规则 |
| [IslandMapper.java](backend/src/main/java/com/nippy/island/IslandMapper.java) | MyBatis-Plus Lambda 查询和带版本条件的更新 |
| [部署说明](deploy/README.md) | 发布、检查与回滚 |

## 接口与数据

浏览器在 HTTPS 或 localhost 下生成 UUID v4，通过请求头 `X-Island-Id` 发送。它相当于进岛凭据，请勿放进 URL 或日志。接口由同一个 Java 进程提供，没有下游 RPC。

| 接口 | 行为 |
| --- | --- |
| `GET /api/island` | 获取岛名、天数、金币、花圃、装饰、版本号、签到状态和服务器时间 |
| `POST /api/island/action` | 提交一次操作，返回保存后的完整状态 |

请求示例使用上次读取的 `revision`。首次提交为 0。

```json
{"type":"PLANT","value":"daisy","revision":0}
```

| type | value |
| --- | --- |
| RENAME | 1 至 10 个字符的岛名 |
| CHECK_IN | 可以省略 |
| PLANT | daisy、tulip、sunflower |
| HARVEST | 字符串 0、1、2，对应从左到右三个花圃 |
| BUY、TOGGLE | tent、balloons、windmill、boat |

服务器决定时间、价格和收益。并发首次写入由主键约束保护，后续写入需匹配存档版本。版本冲突返回 409，页面同步后再由玩家决定是否继续。参数错误返回 400，存储错误返回 500。

## 界面与验证

参照 [apple-design-skill](https://github.com/dickwu/apple-design-skill/tree/244c4464ceac61de5aedbf5e406fe4734bade999) 实现。控件使用系统字体、Lucide 图标和手绘 SVG。玻璃材质只用于浮动操作层（`materials.md › Liquid Glass`）。移动端按 44 像素点击区域设计（`buttons.md › Best practices`）。支持系统减少动态效果（`motion.md › Best practices`）和浅深配色。三维场景、海浪和昼夜变化是本项目的设计选择。

首版用该 Skill 的 contrast 脚本核对了 14 组文字配色。浅色最小值 5.31:1，深色最小值 5.76:1。无 WebGL 2 时显示静态全景，种植和背包仍可通过底栏操作。已在独立 Chrome 的桌面和手机尺寸下检查交互，未做真机帧率测试。
