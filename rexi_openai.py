#!/usr/bin/env python3
"""Kuko – Rexi hangminták az OpenAI beszédgenerátorával (gpt-4o-mini-tts): ugyanaz a három mondat többféle hangon és stílusban, egy oldalon.
Használat: OPENAI_API_KEY=... python3 rexi_openai.py [kimenet.html]   (csak standard könyvtár; a felhős környezetben a kulcsot a hálózati proxy adja hozzá, ott bármilyen álkulcs jó)
Költség: kb. 1,5 cent / perc hang; a teljes minta pár cent. A végleges hang: `python3 rexi_openai.py veglegesit <hang> <stílus-azonosító>` készíti el Rexi összes mondatát fájlba (web/rexi/)."""
import base64
import html
import json
import os
import sys
import urllib.request
from pathlib import Path

MODELL = "gpt-4o-mini-tts"
MONDATOK = ["Szia! Én vagyok Rexi, a kis dínód. Ma együtt tanulunk!", "Hurrá, ügyes vagy! Ezt nagyon jól csináltad!", "Jaj, semmi baj! Próbáljuk meg még egyszer!"]
ALAP = "Magyarul beszélj, tisztán, természetes magyar kiejtéssel. Te Rexi vagy, egy kicsi, aranyos dínó egy tanulóapp kabalája. "
STILUSOK = {   # azonosító: (OpenAI-hang, stílusutasítás, megnevezés)
    "a": ("coral", ALAP + "Hangod magas, cuki, gyerekesen vidám és pajkos, mint egy rajzfilmfigura. Lelkes, mosolygós, hullámzó hanglejtéssel.", "Vidám rajzfilm-dínó"),
    "b": ("shimmer", ALAP + "Nagyon kicsi, édes, kedves hang, kicsit szégyenlős és meghatóan lelkes. Lágy, bátorító, mint egy kisgyerek.", "Szégyenlős kisdínó"),
    "c": ("nova", ALAP + "Pörgős, energikus, bohókás kis hős. Gyors, ugrabugráló ritmus, sok nevetős színezet a hangban, szinte kuncog közben.", "Pörgős bohóc"),
    "d": ("fable", ALAP + "Barátságos, meleg, kicsit mackós és nyugodt, de játékos. Mint egy kedves mesehős, aki szívesen segít.", "Mackós mesehős"),
    "e": ("ash", ALAP + "Vicces, kicsit ügyetlen és nagyon szeretnivaló kis szörnyecske. Magasabb hang, bájos bakugrásokkal a hanglejtésben.", "Ügyetlen szörnyecske"),
    "f": ("sage", ALAP + "Okoskodó, lelkes kis tanár-dínó, aki imád mindent megmagyarázni. Élénk, tiszta, büszke hang.", "Okos kis tanár"),
    "g": ("coral", ALAP + "Suttogósan kedves, titkolózó, huncut hang, mintha egy titkot mesélne. Vidám és bizalmas.", "Huncut súgó"),
    "h": ("alloy", ALAP + "Kisfiús, bátor, lelkes kalandor hang. Lendületes, derűs, mosolygós.", "Bátor kalandor"),
}


def beszed(szoveg: str, hang: str, utasitas: str) -> bytes:
    kulcs = os.environ.get("OPENAI_API_KEY", "x")
    k = urllib.request.Request("https://api.openai.com/v1/audio/speech", json.dumps({"model": MODELL, "voice": hang, "input": szoveg, "instructions": utasitas,
                               "response_format": "mp3"}).encode(), {"Authorization": "Bearer " + kulcs, "Content-Type": "application/json"})
    with urllib.request.urlopen(k, timeout=120) as r:
        return r.read()


def minta(ki: Path) -> None:
    sorok = []
    for az, (hang, utas, nev) in STILUSOK.items():
        sz = "".join(f'<audio controls preload="none" src="data:audio/mpeg;base64,{base64.b64encode(beszed(m, hang, utas)).decode()}"></audio>' for m in MONDATOK)
        sorok.append(f'<div class="k"><b>{az.upper()}) {html.escape(nev)}</b><span class="j">{hang}</span>{sz}</div>')
    css = Path(__file__).with_name("rexi_minta.py").read_text(encoding="utf-8").split("CSS = '''")[1].split("'''")[0]
    ki.write_text(css.replace("a felső kettő a mostani két kedvenc, a többi új irány.", "") + "".join(sorok), encoding="utf-8")
    print("kész:", ki)


def main() -> None:
    if len(sys.argv) > 1 and sys.argv[1] == "veglegesit":
        sys.exit("A végleges hangfájlok készítése a hang kiválasztása után készül el.")
    minta(Path(sys.argv[1] if len(sys.argv) > 1 else "rexi_openai_minta.html"))


if __name__ == "__main__":
    main()
