#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

# macOS 上单独选择 Java 21，保留其他项目使用的全局 JDK。
if [[ $(uname -s) == Darwin ]]; then
  export JAVA_HOME="$(/usr/libexec/java_home -v 21)"
fi

npm --prefix frontend ci --no-audit --no-fund
npm --prefix frontend run build
mvn "$@" --no-transfer-progress -f backend/pom.xml clean package
