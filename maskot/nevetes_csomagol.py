#!/usr/bin/env python3
"""Lexi nevetései: valódi, szabadon használható (CC0) felvételek egyetlen embertől → web/nevetes/*.mp3 + a „ha” ütések ideje (nevetes.json), hogy a kabala teste és szája a hangra mozogjon.
Forrás: FSD50K hangtár (huggingface.co/datasets/Fhrozen/FSD50k, eredetileg freesound.org, „Reitanna” felvételei, CC0 1.0); a számok a felvételek azonosítói.
Futtatás: python nevetes_csomagol.py WAV_MAPPA   (a mappában: <szám>.wav; numpy és ffmpeg kell)"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
BE, KI, R = Path(sys.argv[1]), Path(__file__).resolve().parent.parent / "web" / "nevetes", 24000
HANG = {"kuncog1": 242903, "kuncog2": 241543, "kuncog3": 323702, "puha": 344001, "vidam1": 343940, "vidam2": 351174, "vidam3": 235103, "vidam4": 343867,
        "hahota1": 241512, "hahota2": 241492, "hahota3": 343884, "hahota4": 241536, "hahota5": 343945, "hahota6": 241537}
KI.mkdir(exist_ok=True); ki = {}
for nev, sz in HANG.items():
    a = np.frombuffer(subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(BE / f"{sz}.wav"), "-f", "f32le", "-ar", str(R), "-ac", "1", "-"], capture_output=True, check=True).stdout, "f4")
    N = R // 100; e = np.sqrt(np.convolve(a * a, np.ones(R // 40) / (R // 40), "same")[::N]); e /= e.max(); k = np.where(e > .05)[0]; s, v = max(0, k[0] - 2), min(len(e), k[-1] + 12)
    a = a[s * N:v * N].copy(); e = e[s:v]; f = min(len(a), R // 8); a[-f:] *= np.linspace(1, 0, f); a[:N] *= np.linspace(0, 1, N)
    cs, fel, mx, mn, p = [], True, 0, 1, 0   # a hangerő csúcsai: egy-egy „ha”
    for j, x in enumerate(e):
        if fel:
            if x > mx: mx, p = x, j
            if x < mx * .65 and mx > .12: cs.append([round(p / 100, 2), round(float(mx), 2)]); fel, mn = False, x
        else:
            mn = min(mn, x)
            if x > mn * 1.5 and x > .08: fel, mx, p = True, x, j
    p = subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "f32le", "-ar", str(R), "-ac", "1", "-i", "-", "-af", "highpass=f=90,loudnorm=I=-17:TP=-1.5:LRA=11", "-ar", "44100", "-ac", "1", "-b:a", "64k", str(KI / f"{nev}.mp3")], input=a.astype("<f4").tobytes(), check=True)
    ki[nev] = [round(len(a) / R, 2), cs]
print(json.dumps(ki, separators=(",", ":")))
