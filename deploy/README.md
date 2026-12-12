# 小岛部署

## 已部署实例

- 应用目录为 `/opt/cyber-island`。Docker Compose 使用 Java 21，内存上限 320 MiB，仅发布到 `127.0.0.1:18083`。
- 数据库在已有 Docker 网络 `lincong-mysql` 上，MySQL 容器名为 `mysql8`。只授权下表列出的业务权限。
- `cyber-island-web.service` 独立运行 Caddy，使用 `/etc/cyber-island/host` 的 `ISLAND_HOST` 和同目录下的 Caddyfile。公网 80 用于证书验证和 HTTPS 跳转，443 提供网页与 API。证书状态留在 `/var/lib/cyber-island-web`，由 Caddy 自动续期。
- 原有 `caddy.service` 在首次部署前已失败。独立实例与它使用相同的 80、443 端口。后续如要启用原服务，先统一反代配置，不能让两套服务同时绑定这些端口。
- 不要提交 `.env`、私钥、存档标识和数据库密码。应用容器不使用 MySQL 管理员账号。

## 升级已有数据库

| 应用表 | 所需权限 |
| --- | --- |
| cyber_island、cyber_island_inventory、cyber_island_layout、cyber_island_wallet | SELECT、INSERT、UPDATE |
| cyber_island_account、cyber_island_diary、cyber_island_todo_record、cyber_island_wallet_log | SELECT、INSERT |
| cyber_island_friend、cyber_island_todo | SELECT、INSERT、UPDATE、DELETE |
| cyber_island_visit | INSERT |

从原有单表 JSON 存档版本升级需要迁移数据。新建库直接走「首次安装」。迁移前先在独立空库演练，正式切换前暂停旧应用的写入。

1. 备份旧 Jar 和数据库。保持原账号表与好友表不变。预先建立独立空候选库，迁移进程需对原存档有读取权限，对候选库有建表和读写权限。应用本身无需管理权限。
2. 从仓库根目录加载 [migrate_storage.py](migrate_storage.py)，传入已经选中候选库的 PyMySQL 连接和源库名，调用 `migrate(connection, source)`。源库必须已包含旧版 life、todos、history、collection 等字段。此脚本面向个人小岛小规模迁移，执行中对每条记录回读核验。连接由运行环境在进程内建立，不要保存明文口令。
3. 检查返回的九张表行数，包括可能为零的流水和互动表。旧日记按原有文本模板推断分类，正文和发生时间不变。旧余额作为期初余额。迁移只创建候选表，不会切换应用。
4. 在写入暂停期间用一条 MySQL `RENAME TABLE` 把旧 cyber_island 改为备份表，同时将候选库全部九张业务表移入正式库。核对表权限，启动新包，验证余额、日记、任务、布局及 HTTPS。确认后再清理本次演练用的临时库和授权。
5. 若开放流量前验证失败，停应用，反向移动九张表并恢复旧表名，再切回同版备份 Jar。已产生新写入时需先保留并核对增量，避免直接覆盖进度。

## 启用私有背景音乐

已经完成领域拆表的小岛升级到本版无需执行 SQL。出行搭配随小岛生活进度保存，新增服饰沿用背包表。音频文件和小型播放设置单独存放在服务器磁盘上，更新 Jar 不会清空音乐。

1. 在应用目录运行 `sudo install -d -m 0700 -o 10001 -g 10001 /opt/cyber-island/music`。使用新版 [compose.yaml](compose.yaml) 将目录挂到 `/app/music` 并指定 `MUSIC_DIR`。容器其余应用文件系统保持只读。
2. 同步 [Caddyfile](Caddyfile)，校验后重启独立的 `cyber-island-web.service`。仅音乐上传 POST 允许 13 MiB 的 multipart 请求，单曲上限 12 MiB，其他请求仍限 8 KB。CSP 的 media-src 允许本站和 blob 音频。
3. 将这个私有目录纳入数据库之外的备份，保留文件权限。不要把它映射为静态站点。按每个账号一首歌预留磁盘空间，更换期间还会短暂保存候选文件。

## 更新现有实例

登录会话和临时停靠信息保存在当前实例内，重新发布后用户需要重新登录。正式服采用单实例，同岛多人依赖同一进程，不能直接扩为多副本。生产保持默认 Secure Cookie，反向代理应覆盖客户端地址和协议信息。只在本地 HTTP 开发环境设置 `COOKIE_SECURE=false`。

在项目根目录运行，替换 SSH 目标。发布脚本只更新 Jar，校验 SHA-256 后重建应用容器。启动时有数秒短暂中断。

```bash
./build.sh
./deploy/publish.sh ubuntu@your-server
```

脚本不会修改数据库结构、Caddy 或 Compose 配置。仅在表结构一致时可直接回滚 Jar。跨本次数据迁移的回滚按上方步骤处理。

## 首次安装到同类主机

1. 安装 Docker Compose、Java 21 JRE 镜像、rsync 和支持短期 IP 证书的 Caddy。确认 80 和 443 空闲且公网可达。
2. 新库依次执行 [schema.sql](../backend/schema.sql)、[account.sql](../backend/account.sql) 和 [friends.sql](../backend/friends.sql)，跳过 `growth.sql`、`sailing.sql` 和 `life.sql`。创建专用账号并限制到应用网段和上文列出的表权限。根据实际环境修改 [compose.yaml](compose.yaml) 的网络、库名、主机和账号。
3. 将 compose.yaml 放在 `/opt/cyber-island`，目录权限设为 700。通过服务器密钥管理或同目录权限 600 的 `.env` 注入 `DB_PASSWORD`。按上方音乐配置创建可写目录，再运行更新命令。
4. 将 [Caddyfile](Caddyfile) 放在 `/etc/cyber-island`，同目录新建 `host`，内容为 `ISLAND_HOST=你的公网IP`。将 [服务文件](cyber-island-web.service) 装到 `/etc/systemd/system`，运行 `sudo systemctl daemon-reload` 和 `sudo systemctl enable --now cyber-island-web`。使用已有反向代理时，直接将独立站点反代至本机 18083，跳过独立 Caddy 服务。

## 检查

在服务器上查看运行状态。日志只记录操作类型、版本与耗时，业务异常向前端返回中文提示。

```bash
cd /opt/cyber-island
docker compose ps
docker compose logs --tail 50
systemctl status cyber-island-web --no-pager
curl -fsS http://127.0.0.1:18083/ -o /dev/null
```

发布后检查 HTTPS 和证书，再用测试账号验证。

1. 未登录时仅显示游客预览。登录旧账号，确认余额不变、底栏「好友」能打开并显示当前账号昵称。
2. 注册全新小岛，签到、摘一颗苹果、完成一项默认奖励的待办，应有 43 金币、21 经验。拾取海鸥礼物后应有 24 经验。刷新确认背包与待办记录保留。
3. 用两个测试账号按昵称互加，检查未同意时不能登岛。用已达 3 级且摆好帆船的账号从好友列表拜访，确认不能采摘，能返航。移除好友后，两边的列表均应更新，再次出航应被拒绝。
4. 4 级时检查小人锁定，5 级保存搭配，核对同岛头像和穿戴。上传大于 8 KB 的音频，调整音量，换号后应无法读取原账号的文件，切回原账号可以恢复并删除。
