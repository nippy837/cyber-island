#!/usr/bin/env bash
# 在第二阶段发布所用的源码签出目录执行。保留一阶段 UI、接口和业务，
# 只让旧版能读写新版存档。用独立目录构建，绝不替换线上包或主构建目录。
set -euo pipefail
cd "$(dirname "$0")/.."
base=e08fddfab454dad532cf68cdaf1c55571e465b33
tmp=$(mktemp -d "${TMPDIR:-/tmp}/island-fallback.XXXXXXXX")
echo "兼容版构建目录 $tmp"
git archive "$base" -- backend frontend build.sh | tar -x -C "$tmp"
java=backend/src/main/java/com/nippy/island
mkdir -p "$tmp/$java/kitchen"
for file in home/model/{Farm,Kitchen}State farming/FarmingService kitchen/KitchenService social/{SceneView,VisitVO}; do
  cp "$java/$file.java" "$tmp/$java/$file.java"
done
# 旧版 SOUP 必须减少一份真实明细。保留原方法签名，防止旧调用方误用汇总计数。
python3 - "$tmp/$java/pet/PetService.java" <<'PY'
import sys
from pathlib import Path

file = Path(sys.argv[1])
source = file.read_text()
start = source.index('    public static void soup(IslandEntity island) {')
end = source.index('    public static void feed', start)
file.write_text(source[:start] + '''    public static void soup(IslandEntity island) {
        com.nippy.island.kitchen.KitchenService.vegetableSoup(island);
    }

''' + source[end:])
PY
cd "$tmp"
./build.sh -Dproject.build.outputTimestamp=2026-12-26T00:00:00Z "$@"
dest="$tmp/phase1-kitchen-compatible.jar"
cp backend/target/cyber-island.jar "$dest"
shasum -a 256 "$dest"
