#!/bin/zsh
cd "${0:A:h}" || exit 1
node_bin=$(command -v node || echo /Applications/ChatGPT.app/Contents/Resources/cua_node/bin/node)
export PORT=5173
"$node_bin" server.mjs &
pid=$!
trap 'kill "$pid" 2>/dev/null' EXIT
for i in {1..50}; do
  kill -0 "$pid" 2>/dev/null || exit 1
  if curl -fsS http://127.0.0.1:5173/ -o /dev/null 2>/dev/null; then
    open http://127.0.0.1:5173/
    break
  fi
  sleep 0.1
done
wait "$pid"
