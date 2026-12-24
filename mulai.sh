#!/bin/sh
# Menyalakan game di Mac atau Linux
cd "$(dirname "$0")" || exit 1
command -v node >/dev/null 2>&1 || { echo "Node.js belum terpasang. Pasang dari https://nodejs.org lalu jalankan lagi."; exit 1; }
exec node server.js --open
