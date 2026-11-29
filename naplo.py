#!/usr/bin/env python3
"""Tanoda – hibanapló megnézése (admin és admin-Claude számára).
Használat (a tanoda mappából):
  python3 naplo.py            – az utolsó 30 esemény, tömören
  python3 naplo.py 100        – az utolsó 100
  python3 naplo.py reszletes  – az utolsó 10, a hibakövetéssel együtt
Az adat: adat/naplo.jsonl (TANODA_ADAT-tal külön adatmappa adható). Kérdezz rá: melyik felhasználónál, mikor, mi a hiba."""
import json
import os
import sys
from pathlib import Path

ADAT = Path(os.environ["TANODA_ADAT"]) if os.environ.get("TANODA_ADAT") else Path(__file__).resolve().parent / "adat"


def main() -> None:
    a = sys.argv[1:]
    reszletes = "reszletes" in a
    n = next((int(x) for x in a if x.isdigit()), 10 if reszletes else 30)
    try:
        sorok = (ADAT / "naplo.jsonl").read_text(encoding="utf-8").splitlines()
    except OSError:
        sys.exit("Még nincs napló (nem történt hiba, vagy még nem futott az új verzió).")
    for s in sorok[-n:]:
        try:
            x = json.loads(s)
        except ValueError:
            continue
        print(f'{x.get("ido")} {x.get("user") or "-"} {x.get("esemeny")} {x.get("utvonal") or x.get("munka") or x.get("hol") or ""}: {x.get("hiba", "")}')
        if reszletes and x.get("nyom"):
            print("   " + str(x["nyom"]).replace("\n", "\n   "))


if __name__ == "__main__":
    main()
