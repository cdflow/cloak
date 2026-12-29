#!/bin/sh
set -e
cd "$(dirname "$0")"; APP=$(pwd); V=37.2.0; F="electron-v$V-linux-x64.zip"
U="https://github.com/electron/electron/releases/download/v$V"
[ "$(uname -m)" = x86_64 ] || { echo "Нужна архитектура x86_64"; exit 1; }
if [ ! -x electron/electron ]; then
  curl -fL -o "$F" "$U/$F"
  curl -fsSL "$U/SHASUMS256.txt" | grep "[ *]$F\$" | sha256sum -c -
  mkdir -p electron; python3 -m zipfile -e "$F" electron; rm "$F"
  chmod +x electron/electron electron/chrome_crashpad_handler
fi
MISS=$(ldd electron/electron | awk '/not found/{print $1}')
[ -z "$MISS" ] || { echo "Не хватает библиотек: $MISS (см. README)"; exit 1; }
FLAGS=""
if [ "$(cat /proc/sys/kernel/apparmor_restrict_unprivileged_userns 2>/dev/null)" = 1 ]; then FLAGS=--no-sandbox; echo "Внимание: запуск будет без песочницы (--no-sandbox)"; else
  echo "Если окно не откроется из-за SUID sandbox: sudo chown root electron/chrome-sandbox && sudo chmod 4755 electron/chrome-sandbox"; fi
mkdir -p "$HOME/.local/bin"
printf '#!/bin/sh\nexec "%s/electron/electron" "%s" %s "$@"\n' "$APP" "$APP" "$FLAGS" > "$HOME/.local/bin/cloak"
chmod +x "$HOME/.local/bin/cloak"
echo "Готово. Запуск: cloak"
