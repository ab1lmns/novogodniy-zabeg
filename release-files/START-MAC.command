#!/bin/bash
cd "$(dirname "$0")"
clear
echo "=== НОВОГОДНИЙ ЗАБЕГ ==="
if ! command -v node >/dev/null 2>&1; then
  echo ""
  echo "Нужно один раз установить Node.js (бесплатно)."
  echo "Сейчас откроется сайт — скачайте версию LTS, установите и запустите игру снова."
  open "https://nodejs.org/"
  read -p "Нажмите Enter, чтобы закрыть…"
  exit 1
fi
node server.cjs --tunnel
read -p "Игра остановлена. Нажмите Enter, чтобы закрыть…"
