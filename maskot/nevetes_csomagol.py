#!/usr/bin/env python3
"""A kabala nevetései három erősségben (kis, közepes, nagy poénhoz): valódi, szabadon használható (CC0) felvételek → web/nevetes/*.mp3 + a „ha” ütések ideje, hogy a kabala teste és szája a hangra mozogjon.
f… = fiús, a „Pajkos” (imre~rexi_a) hanghoz: férfi nevetések ugyanazzal a feljavítással, mint a hangkeszito.py rexi_a hangulata. l… = nőies, Lapihoz és a női alapú hangokhoz.
A Pajkos kb. 160 Hz-en beszél; a nevetés alapmagassága ennek másfél-kétszerese (kis: 200–240, közepes: 230–280, nagy: 250–350 Hz).
Forrás: FSD50K hangtár (huggingface.co/datasets/Fhrozen/FSD50k, eredetileg freesound.org), mind CC0 1.0; a számok a felvételek azonosítói. Feltöltők: Adam_N, esperar, sqeeeek, danielsilveira321, SilentStrikeZ, Eneasz, bwav, YYW, iut_Paris8, Reitanna.
Futtatás: python nevetes_csomagol.py WAV_MAPPA   (a mappában: <szám>.wav; numpy és ffmpeg kell). A kiírt sor az index.html NEV_HANG értéke."""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
BE, KI, R = Path(sys.argv[1]), Path(__file__).resolve().parent.parent / "web" / "nevetes", 24000
# név: (felvétel, mettől, meddig [mp], magasság-szorzó)
HANG = {"fkis1": (166141, .2, .98, 1.15), "fkis2": (170782, 5.3, 5.82, 1.2), "fkis3": (380101, 5.1, 5.82, 1.32),
        "fkoz1": (190627, .08, .95, 1.1), "fkoz2": (191898, 4.4, 5.25, 1.35), "fkoz3": (191898, 5.86, 6.65, 1.4), "fkoz4": (389640, 4.48, 6.05, 1.15),
        "fnagy1": (119459, .04, 2.72, 1.1), "fnagy2": (119459, 2.8, 5.25, 1.1), "fnagy3": (191898, 4.4, 6.65, 1.4), "fnagy4": (203719, 0, 1.75, 1.12), "fnagy5": (351424, .08, 2.0, 1.2), "fnagy6": (345305, .12, 1.75, .8),
        "lkis1": (242903, 0, 99, 1), "lkis2": (241543, 0, 99, .75), "lkis3": (344001, 0, 99, .75),
        "lkoz1": (235103, 0, 99, 1.05), "lkoz2": (343867, 0, 99, 1), "lkoz3": (323702, 0, 99, .78),
        "lnagy1": (241537, 0, 99, .8), "lnagy2": (241512, 0, 99, .7), "lnagy3": (241536, 0, 99, .7)}
ERO = {"kis": -20.0, "koz": -17.5, "nagy": -15.5}   # a hangos részek átlaga (dB): a kis poénra halkan nevet
KI.mkdir(exist_ok=True)
ki = {}


def nyers(be: list[str], szuro: str, adat: bytes | None = None) -> np.ndarray:
    return np.frombuffer(subprocess.run(["ffmpeg", "-loglevel", "error", *be, "-af", szuro, "-f", "f32le", "-ar", str(R), "-ac", "1", "-"], input=adat, capture_output=True, check=True).stdout, "f4").copy()


for nev, (sz, t0, t1, m) in HANG.items():
    a = nyers(["-i", str(BE / f"{sz}.wav")], "highpass=f=80,afftdn=nr=14:nf=-45")[int(t0 * R):int(t1 * R)]
    a = nyers(["-f", "f32le", "-ar", str(R), "-ac", "1", "-i", "-"], f"asetrate={int(R * m)},aresample={R},atempo={m ** -.6:.4f}" + (",treble=g=3:f=4200,acompressor=threshold=-22dB:ratio=3:attack=4:release=80:makeup=3" if nev[0] == "f" else ""), a.tobytes())
    N = R // 100
    e = np.sqrt(np.convolve(a * a, np.ones(R // 40) / (R // 40), "same")[::N]); e /= e.max(); k = np.where(e > .05)[0]; s, v = max(0, k[0] - 2), min(len(e), k[-1] + 10)
    a = a[s * N:v * N].copy(); e = e[s:v]; f = min(len(a) // 3, R // 8); a[-f:] *= np.linspace(1, 0, f); a[:N] *= np.linspace(0, 1, N)
    a *= 10 ** (ERO[nev[1:-1]] / 20) / np.sqrt((a[np.abs(a) > np.abs(a).max() * .05] ** 2).mean())
    cs, fel, mx, mn, p = [], True, 0, 1, 0   # a hangerő csúcsai: egy-egy „ha”
    for j, x in enumerate(e):
        if fel:
            if x > mx: mx, p = x, j
            if x < mx * .65 and mx > .12: cs.append([round(p / 100, 2), round(float(mx), 2)]); fel, mn = False, x
        else:
            mn = min(mn, x)
            if x > mn * 1.5 and x > .08: fel, mx, p = True, x, j
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "f32le", "-ar", str(R), "-ac", "1", "-i", "-", "-af", "alimiter=limit=0.9:level=0", "-ar", "44100", "-ac", "1", "-b:a", "80k", str(KI / f"{nev}.mp3")], input=a.astype("f4").tobytes(), check=True)
    ki[nev] = [round(len(a) / R, 2), cs]
print(json.dumps(ki, separators=(",", ":")))
