#!/bin/sh
# start.sh — Jalankan TWS Wi-Fi Intercom Server di Termux
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js belum terpasang. Jalankan dulu: pkg install nodejs"
  exit 1
fi
echo "Menyalakan TWS Wi-Fi Intercom (offline, tanpa internet)..."
node server.js
