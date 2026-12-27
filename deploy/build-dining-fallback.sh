#!/usr/bin/env bash
# 回到餐车版界面，同时保留新存档读写和已经接单的餐厅。独立目录构建，不覆盖发布包。
set -euo pipefail
cd "$(dirname "$0")/.."
base=ca0ba4ab4a6af9d1db7786c215faa695579bf059
tmp=$(mktemp -d "${TMPDIR:-/tmp}/island-dining.XXXXXXXX")
git archive "$base" -- frontend build.sh | tar -x -C "$tmp"
mkdir "$tmp/backend"
cp -R backend/src backend/pom.xml "$tmp/backend/"
cd "$tmp"
# 老界面只有两棵树。新苹果、餐厅与订单仍保存在后端，旧版不允许再开新场。
python3 - <<'PY'
from pathlib import Path
garden = Path('frontend/src/garden/GardenPanel.vue')
garden.write_text(garden.read_text().replace('props.island.appleReadyAt)', 'props.island.appleReadyAt.slice(0,12))'))
service = Path('backend/src/main/java/com/nippy/island/life/LifeService.java')
source = service.read_text()
line = 'case OPEN, PAUSE, RESUME_SHIFT, CLOSE, TICK, HELP ->'
assert source.count(line) == 1
service.write_text(source.replace(line, 'case OPEN -> throw invalid("餐厅维护中");\n            case PAUSE, RESUME_SHIFT, CLOSE, TICK, HELP ->'))
PY
./build.sh -Dproject.build.outputTimestamp=2026-12-26T00:00:00Z "$@"
shasum -a 256 "$tmp/backend/target/cyber-island.jar"
