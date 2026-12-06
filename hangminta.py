#!/usr/bin/env python3
"""Tanoda – hangminták: ugyanazok a mondatok több hangon / beállításban, egymás mellett meghallgatható oldalon.
Csak a laptopon fut (kell hozzá a Piper a `venv`-ben és az ffmpeg). Éles adatot nem érint.

Használat (a tanoda mappából, a venv Pythonjával):
  venv/bin/python hangminta.py            – Piper: a mostani hangok (alap) + kísérleti, „tagabb" változatok; Kokoro, ha telepítve van
  venv/bin/python hangminta.py piper      – csak a Piper
  venv/bin/python hangminta.py kokoro     – csak a Kokoro (angol, modern hangok)
Eredmény: <adatmappa>/hangminta/index.html – a teszt-példányon: https://<teszt-cím>/hangminta/  (a TANODA_ADAT az adatmappa)

Kokoro (modern, ingyenes, helyben fut; magyarul NEM tud, csak angolul/spanyolul/franciául/olaszul/portugálul):
  venv/bin/pip install kokoro-onnx soundfile
  mkdir -p hangmodellek/kokoro && cd hangmodellek/kokoro
  curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.int8.onnx
  curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin"""
import html
import os
import subprocess
import sys
from pathlib import Path

ITT = Path(__file__).resolve().parent
sys.path.insert(0, str(ITT))
import hangkeszito as hk  # noqa: E402

ADAT = Path(os.environ["TANODA_ADAT"]) if os.environ.get("TANODA_ADAT") else ITT / "adat"
KI = ADAT / "hangminta"
KOKORO = ITT / "hangmodellek" / "kokoro"

MONDATOK = {
    "hu": ["Szia! Ma megtanuljuk, hogyan rendelj kávét angolul. Készen állsz?",
           "Nagyon ügyes vagy! Ez a mondat azt jelenti: szeretnék egy teát, kérem."],
    "en": ["Hello! Today we will learn how to order a coffee. Are you ready?",
           "Well done! This sentence means: I would like a cup of tea, please."],
}

# Kísérleti beállítások: (hangtempó-szorzó [<1 gyorsabb], zaj, hangszínváltozatosság, hangmagasság-szorzó, pluszszűrő)
# A Piper a hangmagasság- és ritmus-változatosságot a „noise" értékekkel adja: nagyobb érték = élénkebb, tagabb hangsáv.
KISERLETI = {
    "tagabb": (1.00, 1.00, 1.30, 1.00, ""),
    "tagabb_elenk": (0.92, 1.00, 1.30, 1.06, "treble=g=2:f=4000"),
    "nagyon_tagabb": (0.96, 1.10, 1.50, 1.04, "treble=g=2:f=4000"),
}
hk.HANGULATOK.update(KISERLETI)

# (nyelv, hang, hangulat, felirat)
PIPER_VALTOZATOK = [
    ("hu", "anna", "", "Anna – alap (a mostani, ha nincs hangulat)"),
    ("hu", "anna", "vidam", "Anna – vidám (a mostani Tanoda-beállítás)"),
    ("hu", "anna", "tagabb", "Anna – tagabb hangsáv"),
    ("hu", "anna", "tagabb_elenk", "Anna – tagabb + élénk"),
    ("hu", "anna", "nagyon_tagabb", "Anna – nagyon tagabb"),
    ("hu", "berta", "", "Berta – alap"),
    ("hu", "berta", "tagabb_elenk", "Berta – tagabb + élénk"),
    ("hu", "imre", "", "Imre – alap"),
    ("hu", "imre", "tagabb_elenk", "Imre – tagabb + élénk"),
    ("en", "lessac", "", "Lessac – alap (a mostani)"),
    ("en", "lessac", "tagabb_elenk", "Lessac – tagabb + élénk"),
    ("en", "amy", "", "Amy – alap"),
    ("en", "ryan", "", "Ryan – alap"),
    ("en", "alba", "", "Alba – alap"),
]
KOKORO_HANGOK = [("af_heart", "Heart (női)"), ("af_bella", "Bella (női)"), ("af_nicole", "Nicole (női, halk)"),
                 ("bf_emma", "Emma (brit női)"), ("am_michael", "Michael (férfi)"), ("bm_george", "George (brit férfi)")]


def kokoro_elerheto() -> bool:
    try:
        import kokoro_onnx  # noqa: F401
        import soundfile  # noqa: F401
    except ImportError:
        return False
    return (KOKORO / "kokoro-v1.0.int8.onnx").exists() and (KOKORO / "voices-v1.0.bin").exists()


def kokoro_mintak(minta_lista: list) -> None:
    import kokoro_onnx
    import soundfile as sf
    k = kokoro_onnx.Kokoro(str(KOKORO / "kokoro-v1.0.int8.onnx"), str(KOKORO / "voices-v1.0.bin"))
    ffmpeg = hk.ffmpeg_exe()
    for hang, nev in KOKORO_HANGOK:
        for i, mondat in enumerate(MONDATOK["en"]):
            wav, m4a = KI / f"_k_{hang}_{i}.wav", KI / f"kokoro_{hang}_{i}.m4a"
            audio, sr = k.create(mondat, voice=hang, lang="en-gb" if hang.startswith("b") else "en-us")
            sf.write(str(wav), audio, sr)
            p = subprocess.run([ffmpeg, "-loglevel", "error", "-y", "-i", str(wav), "-af", f"adelay=350:all=1,{hk.HANGOSITAS},apad=pad_dur=0.25",
                                "-ar", "48000", "-ac", "1", "-c:a", "aac", "-b:a", "48k", str(m4a)], capture_output=True)
            wav.unlink(missing_ok=True)
            if p.returncode:
                print("Kokoro hiba:", p.stderr.decode(errors="ignore")[-200:])
                continue
            minta_lista.append(("Kokoro (modern)", "en", f"Kokoro – {nev}", i, m4a.name))


def piper_mintak(minta_lista: list) -> None:
    for nyelv, hang, hangulat, felirat in PIPER_VALTOZATOK:
        for i, mondat in enumerate(MONDATOK[nyelv]):
            f = KI / f"piper_{hang}_{hangulat or 'alap'}_{i}.m4a"
            hiba = hk.szintetizal(mondat, hang, f, "m4a", hangulat)
            if hiba:
                print(f"Kihagyva ({felirat}): {hiba}")
                break
            minta_lista.append(("Piper (mostani motor)", nyelv, "Piper – " + felirat, i, f.name))


def oldal(minta_lista: list) -> None:
    csop: dict[str, dict[str, list]] = {}
    for g, nyelv, felirat, i, fajl in minta_lista:
        csop.setdefault(f"{g} – {'magyar' if nyelv == 'hu' else 'angol'}", {}).setdefault(felirat, []).append((i, fajl))
    reszek = []
    for cim, hangok in csop.items():
        sorok = "".join(f"<div class='s'><b>{html.escape(fel)}</b>" + "".join(f"<audio controls preload='none' src='{html.escape(f)}'></audio>" for _, f in sorted(fajlok)) + "</div>"
                        for fel, fajlok in hangok.items())
        reszek.append(f"<h2>{html.escape(cim)}</h2>{sorok}")
    (KI / "index.html").write_text(
        "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'><title>Tanoda – hangminták</title>"
        "<style>body{font-family:system-ui;max-width:760px;margin:16px auto;padding:0 12px;background:#0e1a14;color:#eaf5ee}h2{margin-top:28px}"
        ".s{background:#17281f;border-radius:12px;padding:10px 12px;margin:8px 0}.s b{display:block;margin-bottom:6px}audio{width:48%;min-width:220px}</style>"
        "<h1>🔊 Tanoda – hangminták</h1><p>Hallgasd meg egymás után: az „alap” a mostani hang, a többi kísérleti. Írd fel, melyik tetszik!</p>" + "".join(reszek),
        encoding="utf-8")


def main() -> None:
    mit = sys.argv[1] if len(sys.argv) > 1 else "mind"
    KI.mkdir(parents=True, exist_ok=True)
    mintak: list = []
    if mit in ("mind", "piper"):
        if not hk.PIPER.exists():
            print("A Piper nem található (venv/bin/piper) – a Piper-minták kimaradnak.")
        else:
            piper_mintak(mintak)
    if mit in ("mind", "kokoro"):
        if kokoro_elerheto():
            kokoro_mintak(mintak)
        else:
            print("A Kokoro nincs telepítve (lépések: a fájl elején) – kimarad.")
    oldal(mintak)
    print(f"Kész: {len(mintak)} hangminta. Oldal: {KI / 'index.html'}")


if __name__ == "__main__":
    main()
