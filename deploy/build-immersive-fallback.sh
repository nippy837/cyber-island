#!/usr/bin/env bash
# 回退烹饪界面时仍需读写新订单、切片和装盘记录。直接复用上一版已验签的静态目录。
set -euo pipefail
cd "$(dirname "$0")/.."
original=${1:?请传入上线前的完整应用包}
expected=${2:?请传入该包的 SHA-256}
[[ $expected =~ ^[0-9a-f]{64}$ && $(shasum -a 256 "$original" | cut -d ' ' -f1) == "$expected" ]]
shift 2
tmp=$(mktemp -d "${TMPDIR:-/tmp}/island-immersive.XXXXXXXX")
mkdir -p "$tmp/backend" "$tmp/frontend/src"
cp -R backend/src backend/pom.xml "$tmp/backend/"
cp -R frontend/src/decor "$tmp/frontend/src/"
python3 - "$original" "$tmp/frontend/dist" <<'PY'
from pathlib import Path
import sys, zipfile, shutil
dest=Path(sys.argv[2]).resolve()
prefix="BOOT-INF/classes/static/"
with zipfile.ZipFile(sys.argv[1]) as jar:
    for entry in jar.infolist():
        if entry.is_dir() or not entry.filename.startswith(prefix):
            continue
        name=(dest / entry.filename[len(prefix):]).resolve()
        if dest not in name.parents:
            raise ValueError("静态资源路径越界")
        name.parent.mkdir(exist_ok=True,parents=True)
        with jar.open(entry) as src, name.open("xb") as dst:
            shutil.copyfileobj(src,dst)
if not (dest/"index.html").is_file():
    raise ValueError("缺少原版界面")
PY
mvn "$@" --no-transfer-progress -f "$tmp/backend/pom.xml" package
shasum -a 256 "$tmp/backend/target/cyber-island.jar"
