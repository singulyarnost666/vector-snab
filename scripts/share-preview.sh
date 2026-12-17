#!/bin/bash
set -euo pipefail
PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$PROJECT_ROOT"
command -v node >/dev/null || { echo 'Install Node.js first.'; exit 1; }
PREVIEW_PORT="${PREVIEW_PORT:-5174}"
export PREVIEW_PORT
TUNNEL_BIN="$(command -v cloudflared || true)"
if [ -z "$TUNNEL_BIN" ]; then
  mkdir -p .preview-tools
  TUNNEL_BIN="$PROJECT_ROOT/.preview-tools/cloudflared"
  if [ ! -x "$TUNNEL_BIN" ]; then
    case "$(uname -m)" in
      arm64) RELEASE_ASSET=cloudflared-darwin-arm64.tgz ;;
      x86_64) RELEASE_ASSET=cloudflared-darwin-amd64.tgz ;;
      *) echo 'Unsupported architecture'; exit 1 ;;
    esac
    echo 'Downloading cloudflared from the official Cloudflare GitHub release…'
    curl --fail --location --retry 2 "https://github.com/cloudflare/cloudflared/releases/latest/download/$RELEASE_ASSET" -o .preview-tools/cloudflared.tgz
    tar -xzf .preview-tools/cloudflared.tgz -C .preview-tools cloudflared
    chmod +x "$TUNNEL_BIN"
  fi
fi
node preview-server.mjs &
PREVIEW_PID=$!
cleanup() { kill "$PREVIEW_PID" 2>/dev/null || true; }
trap cleanup EXIT
trap 'exit 130' INT TERM
sleep 1
kill -0 "$PREVIEW_PID" 2>/dev/null || { echo 'Preview failed to start. Try PREVIEW_PORT=5175 npm run share'; exit 1; }
echo 'Share the https://….trycloudflare.com link printed below.'
echo 'Keep this Terminal open. Ctrl+C stops sharing. File edits reload visitors automatically.'
"$TUNNEL_BIN" tunnel --no-autoupdate --url "http://127.0.0.1:$PREVIEW_PORT"
