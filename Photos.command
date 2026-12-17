#!/bin/zsh
cd "${0:A:h}" || exit 1
node_bin=$(command -v node || echo /Applications/ChatGPT.app/Contents/Resources/cua_node/bin/node)
"$node_bin" scripts/security-images.mjs
