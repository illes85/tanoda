#!/usr/bin/env bash
# Friss kód lehúzása a GitHubról és a Tanoda újraindítása (az admin futtatja a laptopon).
cd "$(dirname "$0")" || exit 1
git pull --ff-only origin main || { echo "A lehúzás nem sikerült (helyi változás van?) – nézd meg: git status"; exit 1; }
systemctl --user restart tanoda && sleep 3 && systemctl --user is-active tanoda
