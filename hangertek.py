#!/usr/bin/env python3
"""Kuko – a hang-kísérlet értékelései (adat/hangertekek.jsonl): hangonként átlag, darabszám és a leggyakoribb jelzők.
Használat (a tanoda mappából): python3 hangertek.py [angol|magyar]   (TANODA_ADAT-tal külön adatmappa adható)
Új értékelés: összbenyomás 1 (rossz) – 5 (nagyon jó) + pozitív/negatív jelzők, nyelvenként. A régi (érthető/természetes/élénk) sorok külön szakaszban.
Kevés adatból (pár értékelés / hang) még ne vonj le következtetést."""
import json
import os
import sys
from collections import Counter, defaultdict
from pathlib import Path

ADAT = Path(os.environ["TANODA_ADAT"]) if os.environ.get("TANODA_ADAT") else Path(__file__).resolve().parent / "adat"
POZ = {"Kellemes", "Pörgős", "Vidám", "Barátságos", "Természetes", "Érthető", "Kifejező", "Nyugtató"}
K = ("ertheto", "termeszetes", "elenk", "hangtipus")   # régi értékelés (1–3); hangtipus nélküli régi sornál a közepes (2) számít


def main() -> None:
    nyelv = {"angol": "en", "magyar": "hu"}.get(sys.argv[1] if len(sys.argv) > 1 else "", "")
    try:
        sorok = [json.loads(s) for s in (ADAT / "hangertekek.jsonl").read_text(encoding="utf-8").splitlines() if s.strip()]
    except OSError:
        sys.exit("Még nincs értékelés.")
    uj = [x for x in sorok if "altalanos" in x]
    regi = [x for x in sorok if "altalanos" not in x]
    for ny in ([nyelv] if nyelv else ["en", "hu"]):
        nev = "angol" if ny == "en" else "magyar"
        csop: dict[str, list] = defaultdict(list)
        for x in uj:
            if x.get("nyelv") == ny:
                csop[x["hang"]].append(x)
        if csop:
            print(f"== {nev} hangok ==  (hang~hangulat: db | összbenyomás 1–5 | 👍 gyakori jó jelzők | 👎 gyakori zavaró jelzők)")
            for hang, l in sorted(csop.items(), key=lambda kv: -sum(x["altalanos"] for x in kv[1]) / len(kv[1])):
                c = Counter(t for x in l for t in x.get("cimkek", []))
                jo = ", ".join(f"{t} {n}" for t, n in c.most_common() if t in POZ)[:60]
                rossz = ", ".join(f"{t} {n}" for t, n in c.most_common() if t not in POZ)[:60]
                print(f"  {hang:22} {len(l):3} db | {sum(x['altalanos'] for x in l) / len(l):.1f} | 👍 {jo or '-'} | 👎 {rossz or '-'}")
        cr: dict[str, list] = defaultdict(list)
        for x in regi:
            if x.get(ny):
                cr[x[ny]].append(x)
        if cr:
            print(f"-- {nev} hangok, régi értékelés (1–3: érthető / természetes / élénk / hangtípus) --")
            for hang, l in sorted(cr.items(), key=lambda kv: -sum(sum(x.get(k, 2) for k in K) for x in kv[1]) / len(kv[1]) / len(K)):
                a = [sum(x.get(k, 2) for x in l) / len(l) for k in K]
                print(f"  {hang:22} {len(l):3} db | " + " / ".join(f"{v:.1f}" for v in a))


if __name__ == "__main__":
    main()
