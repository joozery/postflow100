#!/usr/bin/env bash
# Run MongoDB and Redis from ./.tools (macOS / Linux, no Docker, nothing installed system-wide).
# Usage: scripts/local-services.sh [start|stop|status]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TOOLS="$ROOT/.tools"; DATA="$TOOLS/data"
MONGO_VERSION="${MONGO_VERSION:-8.0.15}"
mkdir -p "$DATA/mongo" "$DATA/redis" "$TOOLS/log"

fetch() {
  if [ ! -x "$TOOLS/mongodb/bin/mongod" ]; then
    [ "$(uname -s)" = Darwin ] || { echo "Install mongod yourself on this OS" >&2; exit 1; }
    arch=$([ "$(uname -m)" = arm64 ] && echo arm64 || echo x86_64)
    curl -fL "https://fastdl.mongodb.org/osx/mongodb-macos-$arch-$MONGO_VERSION.tgz" -o "$TOOLS/mongo.tgz"
    mkdir -p "$TOOLS/mongodb" && tar -xzf "$TOOLS/mongo.tgz" -C "$TOOLS/mongodb" --strip-components 1
    rm "$TOOLS/mongo.tgz"
  fi
  if [ ! -x "$TOOLS/redis/src/redis-server" ]; then
    curl -fL https://download.redis.io/redis-stable.tar.gz -o "$TOOLS/redis.tgz"
    mkdir -p "$TOOLS/redis" && tar -xzf "$TOOLS/redis.tgz" -C "$TOOLS/redis" --strip-components 1
    rm "$TOOLS/redis.tgz"
    # The path of this repository may contain spaces, which Redis' Makefile cannot handle.
    build="$(mktemp -d)"; cp -R "$TOOLS/redis/." "$build/"
    make -C "$build/src" -j4 redis-server redis-cli MALLOC=libc >"$TOOLS/log/redis-build.log" 2>&1
    cp "$build/src/redis-server" "$build/src/redis-cli" "$TOOLS/redis/src/"
    rm -rf "$build"
  fi
}

case "${1:-start}" in
  start)
    fetch
    if ! "$TOOLS/redis/src/redis-cli" -p 6379 ping >/dev/null 2>&1; then
      "$TOOLS/redis/src/redis-server" --port 6379 --bind 127.0.0.1 --dir "$DATA/redis" \
        --appendonly yes --daemonize yes --logfile "$TOOLS/log/redis.log" --pidfile "$TOOLS/redis.pid"
    fi
    if ! { [ -f "$TOOLS/mongod.pid" ] && kill -0 "$(cat "$TOOLS/mongod.pid")" 2>/dev/null; }; then
      nohup "$TOOLS/mongodb/bin/mongod" --dbpath "$DATA/mongo" --bind_ip 127.0.0.1 --port 27017 \
        >"$TOOLS/log/mongod.log" 2>&1 &
      echo $! >"$TOOLS/mongod.pid"
    fi
    echo "MongoDB 127.0.0.1:27017, Redis 127.0.0.1:6379" ;;
  stop)
    [ -f "$TOOLS/mongod.pid" ] && kill "$(cat "$TOOLS/mongod.pid")" 2>/dev/null || true
    rm -f "$TOOLS/mongod.pid"
    "$TOOLS/redis/src/redis-cli" -p 6379 shutdown >/dev/null 2>&1 || true ;;
  status)
    lsof -nP -iTCP:27017 -iTCP:6379 -sTCP:LISTEN || echo "not running" ;;
esac
