#!/usr/bin/env python3
"""Kuko – Rexi (dínókabala) hangminták egy oldalon (a hangok beágyazva, egyetlen HTML-fájl).
Használat (a tanoda mappából, a venv Pythonjával): venv/bin/python rexi_minta.py [kimenet.html]
Kell hozzá: Piper (venv), a magyar hangmodellek (hangmodellek/), ffmpeg."""
import base64
import html
import subprocess
import sys
import tempfile
from pathlib import Path

import hangkeszito as hk

MONDATOK = ["Szia! Én vagyok Rexi, a kis dínód. Ma együtt tanulunk!", "Hurrá, ügyes vagy! Ezt nagyon jól csináltad!", "Jaj, semmi baj! Próbáljuk meg még egyszer!"]
HANGOK = [("imre", "rexi_a", "Pajkos Rexi (a mostani kedvenc)"), ("imre", "rexi_b", "Kis Rexi (a mostani, nagyon magas)"),
          ("imre", "rexi_e", "Pajkos+ – még pörgősebb, kicsit magasabb"), ("imre", "rexi_f", "Bohókás – nagy hanglejtés, hullámzó"),
          ("imre", "rexi_g", "Cirpelős – nagyon magas, gyors"), ("imre", "rexi_h", "Mackó – kerek, meleg, lassabb"),
          ("anna", "rexi_i", "Anna-gyerek – lányos, természetesebb csengés"), ("berta", "rexi_j", "Berta-gyerek – kerekebb, nyugodtabb"),
          ("anna", "rexi_k", "Remegő Anna – vidám, izgő-mozgó"), ("imre", "rexi_l", "Mókus – ultra magas, vicces")]


CSS = '''<title>Rexi hangminták</title><meta name="claude:viewport-fit-sides" content="cover"><meta name="claude:search" content="Rexi, a dínókabala hangmintái: tíz hangváltozat ugyanazzal a három mondattal, egyenként lejátszható hangsávokkal. Hallgasd meg és válaszd ki a kedvencet.">
<style>:root{--bg:#f2f8f4;--fg:#14281d;--kart:#ffffff;--vonal:#c5d9cc;--halvany:#5b7566;--akcent:#1f9d55}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#0f1a14;--fg:#e6f1ea;--kart:#17251d;--vonal:#2c4336;--halvany:#93b0a0;--akcent:#3ecf7b;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#0f1a14;--fg:#e6f1ea;--kart:#17251d;--vonal:#2c4336;--halvany:#93b0a0;--akcent:#3ecf7b;color-scheme:dark}
body{font:16px/1.5 system-ui,sans-serif;max-width:640px;margin:0 auto;padding-block:16px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));background:var(--bg);color:var(--fg)}
h1{font-size:1.5rem;margin:.2em 0;text-wrap:balance}.k{background:var(--kart);border:1px solid var(--vonal);border-radius:14px;padding:12px;margin:10px 0}.k b{display:block}
.j{color:var(--halvany);font-size:12px}audio{display:block;width:100%;margin-top:8px}p{color:var(--halvany);margin:.3em 0 1em}</style>
<h1>Rexi hangminták</h1><p>Mindegyik hangon ugyanaz a három mondat: bemutatkozás, dicséret, vigasztalás. A felső kettő a mostani két kedvenc, a többi új irány.</p>'''


def main() -> None:
    ki = Path(sys.argv[1] if len(sys.argv) > 1 else "rexi_minta.html")
    sorok = []
    with tempfile.TemporaryDirectory() as t:
        for hang, hangulat, nev in HANGOK:
            sz = []
            for i, m in enumerate(MONDATOK):
                f = Path(t) / f"{hangulat}_{i}.m4a"
                hiba = hk.szintetizal(m, hang, f, "m4a", hangulat)
                if hiba:
                    print("HIBA", hangulat, hiba)
                    continue
                mp3 = f.with_suffix(".mp3")
                subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(f), "-c:a", "libmp3lame", "-b:a", "40k", "-ar", "24000", str(mp3)], check=True)   # MP3: minden böngésző és megosztás elfogadja
                sz.append(f'<audio controls preload="none" src="data:audio/mpeg;base64,{base64.b64encode(mp3.read_bytes()).decode()}"></audio>')
            sorok.append(f'<div class="k"><b>{html.escape(nev)}</b><span class="j">{html.escape(hang)}~{hangulat}</span>{"".join(sz)}</div>')
    ki.write_text(CSS + "".join(sorok), encoding="utf-8")
    print("kész:", ki, f"{ki.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
