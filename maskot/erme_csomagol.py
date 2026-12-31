#!/usr/bin/env python3
"""A KUK érme képei és hangjai a webhez.
Képek: erme_blender.py kimenete → web/erme.webp (álló ikon) és web/erme_forgo.webp (48 kocka, 8×6, teljes fordulat).
Hangok: valódi, szabadon használható (CC0) érmecsengések → web/nevetes/erme1–4.mp3 (egy-egy érme koccanása) és ermeki.mp3 (feldobás). Forrás: FSD50K (huggingface.co/datasets/Fhrozen/FSD50k, eredetileg freesound.org), feltöltők: Pogmog, Raventhornn.
Futtatás: python erme_csomagol.py KEP_MAPPA WAV_MAPPA   (Pillow, numpy, ffmpeg kell)"""
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageEnhance
K, W, WEB, R, M = Path(sys.argv[1]), Path(sys.argv[2]), Path(__file__).resolve().parent.parent / "web", 44100, 144
ikon = Image.open(K / "ikon.png").resize((192, 192), Image.LANCZOS)   # kicsiben is olvasható legyen: világosabb, kontrasztosabb
ImageEnhance.Contrast(ImageEnhance.Brightness(ikon).enhance(1.18)).enhance(1.15).save(WEB / "erme.webp", quality=90, method=6)
lap = Image.new("RGBA", (8 * M, 6 * M))
for i in range(48):
    lap.paste(Image.open(K / f"f{i:02d}.png").resize((M, M), Image.LANCZOS), (i % 8 * M, i // 8 * M))
lap.save(WEB / "erme_forgo.webp", quality=86, method=6)
# név: (felvétel, mettől, meddig mp, magasság-szorzó, hangerő dB): lejjebb hangolva telt, csengő, nem sziszeg
for nev, (sz, t0, t1, m, ero) in {"erme1": (393911, .03, .34, .56, -15), "erme2": (393910, .04, .34, .56, -15), "erme3": (393909, .04, .16, .56, -15), "erme4": (393908, .18, .5, .56, -15), "ermeki": (181189, .06, .85, .7, -17)}.items():
    a = np.frombuffer(subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(W / f"{sz}.wav"), "-af", f"atrim={t0}:{t1},asetpts=PTS-STARTPTS,highpass=f=250,aresample={R},asetrate={int(R * m)},aresample={R},treble=g=-4:f=7000", "-f", "f32le", "-ar", str(R), "-ac", "1", "-"], capture_output=True, check=True).stdout, "f4").copy()
    v = len(a) // 3
    a[-v:] *= np.linspace(1, 0, v) ** 1.5
    a = a[np.argmax(np.abs(a) > np.abs(a).max() * .05):]
    a *= 10 ** (ero / 20) / np.sqrt((a[np.abs(a) > np.abs(a).max() * .08] ** 2).mean())
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "f32le", "-ar", str(R), "-ac", "1", "-i", "-", "-af", "alimiter=limit=0.85:level=0", "-b:a", "96k", str(WEB / "nevetes" / f"{nev}.mp3")], input=a.astype("f4").tobytes(), check=True)
    print(nev, round(len(a) / R, 2), "mp")
