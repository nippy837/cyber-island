# 小岛部署

## 已部署实例

- 应用目录为 `/opt/cyber-island`。Docker Compose 使用 Java 21，内存上限 320 MiB，仅发布到 `127.0.0.1:18083`。
- 数据库在已有 Docker 网络 `lincong-mysql` 上，MySQL 容器名为 `mysql8`。应用账号可读取、新增和更新 `springcloud.cyber_island`，可读取和新增 `springcloud.cyber_island_account`。仅在 `springcloud.cyber_island_friend` 上需要 SELECT、INSERT、UPDATE、DELETE，用于申请、同意和解除好友。
- `cyber-island-web.service` 独立运行 Caddy，使用 `/etc/cyber-island/host` 的 `ISLAND_HOST` 和同目录下的 Caddyfile。公网 80 用于证书验证和 HTTPS 跳转，443 提供网页与 API。证书状态留在 `/var/lib/cyber-island-web`，由 Caddy 自动续期。
- 原有 `caddy.service` 在首次部署前已失败。独立实例与它使用相同的 80、443 端口。后续如要启用原服务，先统一反代配置，不能让两套服务同时绑定这些端口。
- 不要提交 `.env`、私钥、存档标识和数据库密码。应用容器不使用 MySQL 管理员账号。

## 升级已有数据库

**在发布新版 Jar 之前**，先核对应用当前表结构。

- 已经支持昵称好友的实例，检查 `cyber_island` 是否有 `life` 字段。没有该字段时运行一次 [life.sql](../backend/life.sql)，为已有存档新增默认空对象的 JSON 列。首次读取后才初始化日记和自然环境。无需新表或额外表权限。
- 已有账号、海鸥和出航功能但缺少好友表的实例，还需运行 [friends.sql](../backend/friends.sql)，给应用账号授予上文的好友表权限。好友表的外键引用账号表的小写昵称。原存档中的 `invite_code` 和 `friends` 列无需删除，新版不再读写。旧的访问记录不代表对方同意成为好友。
- 更早的版本若缺少账号表，先运行 [account.sql](../backend/account.sql)。若缺少 `apple_ready_at`、`todos`、`history`，执行 [growth.sql](../backend/growth.sql)。若缺少 `xp`、`gull_item`、`gull_ready_at` 和 `collection`，执行 [sailing.sql](../backend/sailing.sql)。这两个 ALTER 脚本无法重复执行，已有部分字段时只补缺失的列。

## 更新现有实例

登录会话和临时停靠信息保存在当前实例内，重新发布后用户需要重新登录。正式服采用单实例，同岛多人依赖同一进程，不能直接扩为多副本。生产保持默认 Secure Cookie，反向代理应覆盖客户端地址和协议信息。只在本地 HTTP 开发环境设置 `COOKIE_SECURE=false`。

在项目根目录运行，替换 SSH 目标。发布脚本只更新 Jar，校验 SHA-256 后重建应用容器。启动时有数秒短暂中断。

```bash
./build.sh
./deploy/publish.sh ubuntu@your-server
```

脚本不会修改数据库结构、Caddy 或 Compose 配置。需要回滚时，从上一版提交重新构建并运行同一个发布脚本，保留原有表、新列及索引。回滚到允许游客写入的版本会重新开放游客操作。

## 首次安装到同类主机

1. 安装 Docker Compose、Java 21 JRE 镜像、rsync 和支持短期 IP 证书的 Caddy。确认 80 和 443 空闲且公网可达。
2. 新库依次执行 [schema.sql](../backend/schema.sql)、[account.sql](../backend/account.sql) 和 [friends.sql](../backend/friends.sql)，跳过 `growth.sql`、`sailing.sql` 和 `life.sql`。创建专用账号并限制到应用网段和上文列出的表权限。根据实际环境修改 [compose.yaml](compose.yaml) 的网络、库名、主机和账号。
3. 将 compose.yaml 放在 `/opt/cyber-island`，目录权限设为 700。通过服务器密钥管理或同目录权限 600 的 `.env` 注入 `DB_PASSWORD`。运行上方更新命令。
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
