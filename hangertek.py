#!/usr/bin/env python3
"""Tanoda – a hang-kísérlet értékelései (adat/hangertekek.jsonl): változatonként átlag és darabszám.
Használat (a tanoda mappából): python3 hangertek.py [angol|magyar]   (TANODA_ADAT-tal külön adatmappa adható)
Az értékek 1 (gyenge) – 3 (kiváló). Kevés adatból (pár értékelés / változat) még ne vonj le következtetést."""
import json
import os
import sys
from collections import defaultdict
from pathlib import Path

ADAT = Path(os.environ["TANODA_ADAT"]) if os.environ.get("TANODA_ADAT") else Path(__file__).resolve().parent / "adat"


K = ("ertheto", "termeszetes", "elenk", "hangtipus")   # a régebbi értékelésekben nincs hangtipus: ott a közepes (2) számít


def main() -> None:
    nyelv = {"angol": "en", "magyar": "hu"}.get(sys.argv[1] if len(sys.argv) > 1 else "", "")
    try:
        sorok = [json.loads(s) for s in (ADAT / "hangertekek.jsonl").read_text(encoding="utf-8").splitlines() if s.strip()]
    except OSError:
        sys.exit("Még nincs értékelés.")
    for ny in ([nyelv] if nyelv else ["en", "hu"]):
        csop: dict[str, list] = defaultdict(list)
        for x in sorok:
            csop[x[ny]].append(x)
        print(f"== {'angol' if ny == 'en' else 'magyar'} hangok ==  (hang~hangulat: db | érthető / természetes / élénk / hangtípus | átlag)")
        for hang, l in sorted(csop.items(), key=lambda kv: -sum(sum(x.get(k, 2) for k in K) for x in kv[1]) / len(kv[1]) / len(K)):
            a = [sum(x.get(k, 2) for x in l) / len(l) for k in K]
            print(f"  {hang:22} {len(l):3} db | " + " / ".join(f"{v:.1f}" for v in a) + f" | {sum(a) / len(a):.2f}")


if __name__ == "__main__":
    main()
