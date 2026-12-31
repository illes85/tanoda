#!/usr/bin/env python3
"""A kabala rövid nyögései („ühm!”, „ááá!”, „ah-ah”), amikor mászás közben megbökik és leesik: valódi, szabadon használható (CC0) felvételek → web/nevetes/ny*.mp3
nyf… = mélyebb, a „Pajkos” hanghoz (kb. 210–290 Hz); nyl… = magasabb, Lapihoz és a női alapú hangokhoz. 1–6: rövid nyögés a bökésre; a1–a4: rövid „ááá!” felkiáltás, lefelé csúszva; p1–p3: a földet érés utáni hang.
Forrás: FSD50K hangtár (huggingface.co/datasets/Fhrozen/FSD50k, eredetileg freesound.org), CC0 1.0, feltöltők: FunWithSound, EricSueiro, jrssandoval, hello_flowers; a számok a felvételek azonosítói.
Futtatás: python nyoges_csomagol.py WAV_MAPPA   (a mappában: <szám>.wav; numpy és ffmpeg kell)"""
import subprocess
import sys
from pathlib import Path

import numpy as np
BE, KI, R = Path(sys.argv[1]), Path(__file__).resolve().parent.parent / "web" / "nevetes", 24000
# név: (felvétel, saját alapmagassága Hz, kívánt magasság a mély készletben[, mettől, meddig mp])
HANG = {"1": (416635, 313, 235), "2": (416636, 457, 290), "3": (416637, 355, 250), "4": (416638, 316, 220), "5": (416660, 372, 260), "6": (416680, 340, 230),
        "p1": (416678, 432, 270), "p2": (416679, 350, 245), "p3": (416659, 372, 240),
        "a1": (220818, 390, 300, .02, .72), "a2": (68136, 347, 280, .1, .6), "a3": (34283, 480, 310, .02, .58), "a4": (416678, 432, 300, .05, .3)}


def ff(be: list[str], szuro: str, ki: list[str], adat: bytes | None = None) -> bytes:
    return subprocess.run(["ffmpeg", "-loglevel", "error", "-y", *be, "-af", szuro, *ki], input=adat, capture_output=True, check=True).stdout


NYERS = ["-f", "f32le", "-ar", str(R), "-ac", "1"]
for nev, (sz, f, cel, *mettol) in HANG.items():
    t0, t1 = mettol or (0, 99)
    for k, szorzo in (("f", cel / f), ("l", cel / f * 1.32)):
        a = np.frombuffer(ff(["-i", str(BE / f"{sz}.wav")], f"atrim={t0}:{t1},asetpts=PTS-STARTPTS,highpass=f=80,afftdn=nr=14:nf=-45,aresample={R},asetrate={int(R * szorzo)},aresample={R},atempo={szorzo ** -.5:.4f},{'lowpass=f=5200' if nev[0] == 'a' else 'treble=g=3:f=3800'}", [*NYERS, "-"]), "f4").copy()
        N = R // 100
        e = np.sqrt(np.convolve(a * a, np.ones(R // 50) / (R // 50), "same")[::N])
        j = np.where(e > e.max() * .07)[0]
        a = a[max(0, j[0] - 1) * N:(j[-1] + 6) * N].copy()   # azonnal szóljon: az elejéről minden csend lekerül
        v = min(len(a) // 3, R // 14)
        a[-v:] *= np.linspace(1, 0, v); a[:N // 2] *= np.linspace(0, 1, N // 2)
        # a felkiáltás halkabb, hogy ne legyen ijesztő
        a *= 10 ** ((-19 if nev[0] == "a" else -17) / 20) / np.sqrt((a[np.abs(a) > np.abs(a).max() * .05] ** 2).mean())
        ff([*NYERS, "-i", "-"], "alimiter=limit=0.9:level=0", ["-ar", "44100", "-ac", "1", "-b:a", "80k", str(KI / f"ny{k}{nev}.mp3")], a.astype("f4").tobytes())
        print(f"ny{k}{nev}", round(len(a) / R, 2), "mp")
