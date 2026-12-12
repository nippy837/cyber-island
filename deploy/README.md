# 小岛部署

## 已部署实例

- 应用目录为 `/opt/cyber-island`。Docker Compose 使用 Java 21，内存上限 320 MiB，仅发布到 `127.0.0.1:18083`。
- 数据库在已有 Docker 网络 `lincong-mysql` 上，MySQL 容器名为 `mysql8`。应用账号可读取、新增和更新 `springcloud.cyber_island`，可读取和新增 `springcloud.cyber_island_account`。
- `cyber-island-web.service` 独立运行 Caddy，使用 `/etc/cyber-island/host` 的 `ISLAND_HOST` 和同目录下的 Caddyfile。公网 80 用于证书验证和 HTTPS 跳转，443 提供网页与 API。证书状态留在 `/var/lib/cyber-island-web`，由 Caddy 自动续期。
- 原有 `caddy.service` 在首次部署前已失败。独立实例与它使用相同的 80、443 端口。后续如要启用原服务，先统一反代配置，不能让两套服务同时绑定这些端口。
- 不要提交 `.env`、私钥、存档标识和数据库密码。应用容器不使用 MySQL 管理员账号。

## 升级已有数据库

**在发布新版 Jar 之前**，备份原库并核对 `cyber_island` 的列和索引。如果原库已支持账号、苹果和待办，只需用具备 ALTER 权限的账号执行一次 [sailing.sql](../backend/sailing.sql)。

- 新增 `xp`、`gull_item`、`gull_ready_at`、`collection`、`invite_code`、`friends` 和唯一索引 `uk_invite_code`。已齐全时跳过。脚本不能重复执行，若只缺部分字段或索引，先核对差异。
- 旧岛保留原余额和进度，新增经验从 0 开始。账号岛首次读取时自动生成登岛码和首件海鸥礼物，无需批量补码。游客预览只核对原存档的版本号，注册选择转入时才把原岛归入新账号。
- 更早的版本若缺少账号表，先执行 [account.sql](../backend/account.sql) 并授予上文表权限。若 `apple_ready_at`、`todos`、`history` 均不存在，先执行一次 [growth.sql](../backend/growth.sql)。只缺部分列时同样先核对差异。

## 更新现有实例

会话保存在当前实例内，重新发布后用户需要重新登录。生产保持默认 Secure Cookie，反向代理应覆盖客户端地址和协议信息。只在本地 HTTP 开发环境设置 `COOKIE_SECURE=false`。

在项目根目录运行，替换 SSH 目标。发布脚本只更新 Jar，校验 SHA-256 后重建应用容器。启动时有数秒短暂中断。

```bash
./build.sh
./deploy/publish.sh ubuntu@your-server
```

脚本不会修改数据库结构、Caddy 或 Compose 配置。需要回滚时，从上一版提交重新构建并运行同一个发布脚本，保留两张表、新列及索引。回滚到允许游客写入的版本会重新开放游客操作。

## 首次安装到同类主机

1. 安装 Docker Compose、Java 21 JRE 镜像、rsync 和支持短期 IP 证书的 Caddy。确认 80 和 443 空闲且公网可达。
2. 新库只执行 [schema.sql](../backend/schema.sql) 和 [account.sql](../backend/account.sql)，跳过 `growth.sql` 和 `sailing.sql`。创建专用账号并限制到应用网段和上文列出的表权限。根据实际环境修改 [compose.yaml](compose.yaml) 的网络、库名、主机和账号。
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

1. 未登录时仅显示游客预览。登录旧账号，确认余额不变、头像下的「我的登岛码」可用。
2. 注册全新小岛，签到、摘一颗苹果、完成一项默认奖励的待办，应有 43 金币、21 经验。拾取海鸥礼物后应有 24 经验。刷新确认背包与待办记录保留。
3. 用已达 3 级且摆好帆船的账号拜访另一座测试岛，确认不能采摘，返航后有最近拜访记录。对方换码后，用旧记录再次出航应被拒绝。
