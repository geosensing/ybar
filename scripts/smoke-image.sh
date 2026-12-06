#!/bin/sh
set -eu
JWT_SECRET=$(openssl rand -hex 32)
export JWT_SECRET
container=$(docker run -d -p 127.0.0.1::3001 -e JWT_SECRET ybar:test)
trap 'docker rm -f "$container" >/dev/null' EXIT
port=$(docker port "$container" 3001/tcp | cut -d: -f2)
url="http://127.0.0.1:$port"
curl -fsS --retry 15 --retry-connrefused --retry-all-errors --retry-delay 1 "$url/api/health"
curl -fsS "$url/manifest.webmanifest" | jq -e '.display == "standalone"'
curl -fsS "$url/worker/my-tasks" | grep -q 'id="root"'
