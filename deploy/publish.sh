#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

# 仅更新已经初始化过的小岛实例。先传临时文件，校验通过后再切换。
host=${1:?请传入 SSH 目标，例如 ubuntu@your-server}
jar=backend/target/cyber-island.jar
checksum=$(shasum -a 256 "$jar" | cut -d ' ' -f 1)
rsync -a --no-whole-file "$jar" "$host:/opt/cyber-island/cyber-island.jar"
ssh "$host" bash -se -- "$checksum" <<'REMOTE'
set -euo pipefail
cd /opt/cyber-island
echo "$1  cyber-island.jar" | sha256sum --check -
chmod 644 cyber-island.jar
docker compose up -d --pull never --force-recreate
curl -fsS --retry 20 --retry-delay 1 --retry-all-errors http://127.0.0.1:18083/ -o /dev/null
REMOTE
