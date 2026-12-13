#!/usr/bin/env bash
# Starts the Hugo development server with drafts and live reload.
#   scripts/serve.sh               in the foreground (stop with Ctrl+C)
#   scripts/serve.sh --background  in the background, log in /tmp/hugo-server.log (used by the dev container)
# Environment: HUGO_POLL=1 watches files by polling, for bind-mounted folders where file events
# do not arrive (some Docker setups on Windows and macOS).
set -euo pipefail
cd "$(dirname "$0")/.."

args=(server --bind 0.0.0.0 --port 1313 --baseURL "http://localhost:1313/" --appendPort=false
      --buildDrafts --disableFastRender --noHTTPCache)
if [ "${HUGO_POLL:-0}" = "1" ]; then args+=(--poll 700ms); fi

if [ "${1:-}" = "--background" ]; then
  if (exec 3<>/dev/tcp/127.0.0.1/1313) 2>/dev/null; then
    echo "Port 1313 is already in use, the server is probably running."
    exit 0
  fi
  nohup hugo "${args[@]}" > /tmp/hugo-server.log 2>&1 &
  echo "Hugo server started in the background (log: /tmp/hugo-server.log)."
  exit 0
fi

exec hugo "${args[@]}"
