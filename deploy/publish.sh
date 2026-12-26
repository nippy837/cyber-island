#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

# 仅更新数据库已经就绪且新旧包可共用表结构的单实例。
host=${1:?请传入 SSH 目标，例如 ubuntu@your-server}
jar=backend/target/cyber-island.jar
checksum=$(shasum -a 256 "$jar" | cut -d ' ' -f1)
version=$(git rev-parse --short=12 HEAD)
expected=${EXPECTED_CURRENT_SHA256:-any}
[[ $expected == any || $expected =~ ^[a-f0-9]{64}$ ]] || exit 2
# 若旧包无法解码新存档，可预先放好同业务版本的读写兼容包。仍然保留原包。
recovery=${RECOVERY_SHA256:-}
[[ -z $recovery || $recovery =~ ^[a-f0-9]{64}$ ]] || exit 2
incoming="candidate-$version-$$.jar"
ssh "$host" "cd /opt/cyber-island && test ! -e $incoming && cp -p cyber-island.jar $incoming"
if ! rsync -a --ignore-times --no-whole-file "$jar" "$host:/opt/cyber-island/$incoming"; then
  ssh "$host" "cd /opt/cyber-island && rm -f '$incoming'"
  exit 1
fi
ssh "$host" bash -se -- "$version" "$checksum" "$incoming" "$expected" "${recovery:-original}" <<'REMOTE'
set -euo pipefail
cd /opt/cyber-island
version=$1
incoming=$3
trap 'rm -f "$incoming"' EXIT
exec 9>.publish.lock
flock -n 9 || { echo '已有发布进行中'; exit 1; }
echo "$2  $incoming" | sha256sum -c -
old=$(sha256sum cyber-island.jar | cut -d ' ' -f1)
if [[ $4 != any && $old != "$4" ]]; then echo '运行包已变化，停止切换'; exit 1; fi
backup="cyber-island-${old:0:16}.jar"
if [[ ! -e "$backup" ]]; then cp -p cyber-island.jar "$backup"; fi
echo "$old  $backup" | sha256sum -c -
if [[ $5 != original ]]; then
  backup="backups/compatible-$5.jar"
  echo "$5  $backup" | sha256sum -c -
fi
record() {
  printf '%s %s %s %s %s\n' "$(date -u +%FT%TZ)" "$version" "$1" "$old" "$2" >> releases.log
}
restart_and_check() {
  docker compose up -d --pull never --force-recreate --no-deps island || return 1
  curl -fs --max-time 4 --retry 30 --retry-delay 1 --retry-all-errors http://127.0.0.1:18083/api/island |
    python3 -c 'import sys,json; d=json.load(sys.stdin); sys.exit(0 if len(d["plots"]) == 3 and "life" in d else 1)' || return 1
  curl -fs --max-time 4 http://127.0.0.1:18083/ -o /dev/null
}
chmod 644 "$incoming"
record switching "$2"
mv "$incoming" cyber-island.jar
if restart_and_check; then
  record ready "$2"
  echo "已发布 $version"
else
  record failed "$2"
  echo '业务检查失败，正在恢复旧包' >&2
  cp -p "$backup" "$incoming"
  mv "$incoming" cyber-island.jar
  restart_and_check || { record recovery_failed "$old"; exit 1; }
  record restored "$(sha256sum cyber-island.jar | cut -d " " -f1)"
  echo '已恢复旧包' >&2
  exit 1
fi
REMOTE
