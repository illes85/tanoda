#!/usr/bin/env bash
# A TESZT-példány frissítése (az admin futtatja a laptopon, a TESZT mappában: ~/apps/tanoda-teszt).
# Használat:  ./teszt_frissit.sh            – a "teszt" ág lehúzása és a tanoda-teszt újraindítása
#             ./teszt_frissit.sh <ágnév>   – egy másik ág kipróbálása
# Az éles példányt (~/apps/tanoda, a main ág) ez NEM érinti – azt a frissit.sh frissíti.
cd "$(dirname "$0")" || exit 1
AG="${1:-teszt}"
git fetch origin "$AG" || { echo "Nincs ilyen ág a GitHubon: $AG"; exit 1; }
git checkout -B "$AG" "origin/$AG" || { echo "Az átváltás nem sikerült – nézd meg: git status"; exit 1; }
systemctl --user restart tanoda-teszt && sleep 3 && systemctl --user is-active tanoda-teszt
