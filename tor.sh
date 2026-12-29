#!/bin/sh
set -e
D="$HOME/.cloak"; T="$D/tor/tor"; PID="$D/tor.pid"; BASE=https://dist.torproject.org/torbrowser
die(){ echo "Ошибка: $*" >&2; exit 1; }
get(){
  [ "$(uname -m)" = x86_64 ] || die "только x86_64, иначе поставьте пакет tor"
  V=${TOR_VERSION:-$(curl -fsSL $BASE/ | grep -oE 'href="[0-9]+\.[0-9]+(\.[0-9]+)?/"' | cut -d'"' -f2 | tr -d / | sort -V | tail -1)}
  F="tor-expert-bundle-linux-x86_64-$V.tar.gz"; TMP=$(mktemp -d)
  curl -fL -o "$TMP/$F" "$BASE/$V/$F"
  curl -fsSL "$BASE/$V/sha256sums-signed-build.txt" | grep " $F\$" > "$TMP/sum" || die "нет контрольной суммы"
  (cd "$TMP" && sha256sum -c sum) || die "сумма не совпала"
  rm -rf "$D/tor"; mkdir -p "$D/tor"; tar -xzf "$TMP/$F" -C "$D/tor"; rm -rf "$TMP"; echo "Tor $V установлен"
}
running(){ [ -f "$PID" ] && kill -0 "$(cat "$PID")" 2>/dev/null; }
start(){
  running && { echo "Уже запущен"; return; }
  [ -x "$T/tor" ] || get
  mkdir -p "$D/data"; chmod 700 "$D/data"
  LD_LIBRARY_PATH="$T" nohup "$T/tor" --SocksPort 9250 --DataDirectory "$D/data" > "$D/tor.log" 2>&1 &
  echo $! > "$PID"; echo "Tor запускается, SOCKS5 127.0.0.1:9250, журнал $D/tor.log"
}
stop(){ running && kill "$(cat "$PID")"; rm -f "$PID"; echo "Остановлен"; }
case "$1" in
  get) get;; start) start;; stop) stop;; restart) stop; sleep 2; start;;
  status) running && curl -s --socks5-hostname 127.0.0.1:9250 https://check.torproject.org/api/ip || echo "Не запущен или нет связи";;
  *) echo "Команды: get start stop restart status";;
esac
