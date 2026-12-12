# 小岛部署

## 已部署实例

- 应用目录为 `/opt/cyber-island`。Docker Compose 使用 Java 21，内存上限 320 MiB，仅发布到 `127.0.0.1:18083`。
- 数据库在已有 Docker 网络 `lincong-mysql` 上，MySQL 容器名为 `mysql8`。应用账号可读取、新增和更新 `springcloud.cyber_island`，可读取和新增 `springcloud.cyber_island_account`。
- `cyber-island-web.service` 独立运行 Caddy，使用 `/etc/cyber-island/host` 的 `ISLAND_HOST` 和同目录下的 Caddyfile。公网 80 用于证书验证和 HTTPS 跳转，443 提供网页与 API。证书状态留在 `/var/lib/cyber-island-web`，由 Caddy 自动续期。
- 原有 `caddy.service` 在首次部署前已失败。独立实例与它使用相同的 80、443 端口。后续如要启用原服务，先统一反代配置，不能让两套服务同时绑定这些端口。
- 不要提交 `.env`、私钥、存档标识和数据库密码。应用容器不使用 MySQL 管理员账号。

## 从游客版升级

先在原库执行 [账号表脚本](../backend/account.sql)，再为原应用账号授予账号表的 SELECT、INSERT 权限。不需要批量处理原游客存档。用户选择转入时，注册事务会更新对应存档的主键。旧版本不支持登录，回退后已转入的岛要等账号版恢复才能重新访问，请保留两张表。

会话保存在当前实例内，重新发布后用户需要重新登录。生产保持默认 Secure Cookie，反向代理应覆盖客户端地址和协议信息。只在本地 HTTP 开发环境设置 `COOKIE_SECURE=false`。

## 更新现有实例

在项目根目录运行，替换 SSH 目标。发布脚本只更新 Jar，校验 SHA-256 后重建应用容器。启动时有数秒短暂中断。

```bash
./build.sh
./deploy/publish.sh ubuntu@your-server
```

脚本不会修改数据库结构、Caddy 或 Compose 配置。需要回滚时，从上一版提交重新构建并运行同一个发布脚本。首版没有需要回滚的数据迁移。

## 首次安装到同类主机

1. 安装 Docker Compose、Java 21 JRE 镜像、rsync 和支持短期 IP 证书的 Caddy。确认 80 和 443 空闲且公网可达。
2. 在目标库执行 [存档表脚本](../backend/schema.sql) 和 [账号表脚本](../backend/account.sql)。创建专用账号并限制到应用网段和上文列出的表权限。根据实际环境修改 [compose.yaml](compose.yaml) 的网络、库名、主机和账号。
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

发布后另用浏览器检查 HTTPS 和证书，种下小雏菊并刷新，等待 10 秒后收获。初始金币 120，未做其他操作时收获后为 130。
