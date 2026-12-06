#!/usr/bin/env bash
# Automatikus frissítés a laptopon (systemd időzítő hívja 5 percenként) – senkinek nem kell kézzel semmit futtatnia.
# Használat:  auto_frissit.sh teszt   → ~/apps/tanoda-teszt, a "teszt" ág, szolgáltatás: tanoda-teszt, port 8091
#             auto_frissit.sh eles    → ~/apps/tanoda, a "main" ág, szolgáltatás: tanoda, port 8090
# Mit tesz: ha a GitHubon új kód van az ágon → lehúzza, újraindítja a szolgáltatást, ellenőrzi (/healthz);
#   ha az újraindítás után nem válaszol, visszaáll az előző változatra. Ha éppen fut háttérmunka (lecke-készítés), vár a következő körig.
# Napló: ~/apps/auto_frissit.log
set -u
MIT="${1:-}"
case "$MIT" in
  teszt) MAPPA="${TANODA_AUTO_MAPPA:-$HOME/apps/tanoda-teszt}"; AG=teszt; SZOLG=tanoda-teszt; PORT=8091 ;;
  eles)  MAPPA="${TANODA_AUTO_MAPPA:-$HOME/apps/tanoda}";       AG=main;  SZOLG=tanoda;       PORT=8090 ;;
  *) echo "Használat: $0 teszt|eles"; exit 2 ;;
esac
SYSTEMCTL="${TANODA_SYSTEMCTL:-systemctl --user}"
NAPLO="${TANODA_AUTO_NAPLO:-$HOME/apps/auto_frissit.log}"
naplo() { echo "$(date '+%F %T') [$MIT] $*" >> "$NAPLO"; }
cd "$MAPPA" || { naplo "nincs ilyen mappa: $MAPPA"; exit 1; }

git fetch -q origin "$AG" 2>>"$NAPLO" || { naplo "a GitHub nem érhető el"; exit 0; }
REGI=$(git rev-parse HEAD); UJ=$(git rev-parse "origin/$AG")
[ "$REGI" = "$UJ" ] && exit 0                      # nincs újdonság
ROSSZ="$(dirname "$NAPLO")/.auto_rossz_$MIT"
[ "$(cat "$ROSSZ" 2>/dev/null)" = "$UJ" ] && exit 0   # ez a változat már nem indult el: nem próbálkozunk vele újra, amíg új kód nem jön
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then naplo "helyi változás van a mappában, a frissítést kihagyom (git status)"; exit 0; fi
MUNKA=$(curl -fs -m 5 "http://127.0.0.1:$PORT/healthz" | sed -n 's/.*"munka": *\([0-9]*\).*/\1/p')
if [ -n "$MUNKA" ] && [ "$MUNKA" -gt 0 ]; then naplo "fut $MUNKA háttérmunka, a frissítés a következő körre marad"; exit 0; fi

VALT=$(git diff --name-only "$REGI" "$UJ")
git checkout -q -B "$AG" "origin/$AG" || { naplo "az átváltás nem sikerült"; exit 1; }
echo "$VALT" | grep -qE '^(hangkeszito|kokoro_hang)\.py$' && rm -f "$MAPPA"/.tts/* 2>/dev/null   # a hangfájlok újrakészülnek az új beállítással
$SYSTEMCTL restart "$SZOLG"
# „él” = bármilyen HTTP-válasz jön (a régi kód a /healthz-ra „belépés szükséges”-t felel, az is élő szervert jelent)
ok=0; for i in 1 2 3 4 5 6 7 8; do sleep 2; K=$(curl -s -m 4 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/healthz"); [ "$K" != "000" ] && { ok=1; break; }; done
if [ "$ok" = 1 ]; then naplo "frissítve: ${REGI:0:7} → ${UJ:0:7}"; else
  naplo "HIBA: az új változat (${UJ:0:7}) nem indult el, visszaállok erre: ${REGI:0:7}"
  echo "$UJ" > "$ROSSZ"; git checkout -q -B "$AG" "$REGI"; $SYSTEMCTL restart "$SZOLG"
fi
