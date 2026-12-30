#!/usr/bin/env python3
"""A szoba nyers képeiből (szoba_blender.py) a web/szoba/ csomag: körbevágott, tömörített rétegek.
  <darab>.webp a tárgy, a_<darab>.webp az árnyéka, b_<darab>.webp a bolti képe
  szoba.json: melyik darab hol van a tágabb keretben (százalék; az árnyéké a_<darab>); melyseg.json: a rétegek mélységrácsa a térhatáshoz (szoba3d.js)
Futtatás: python szoba_csomagol.py NYERS_MAPPA   (Pillow és numpy kell; a NYERS_MAPPA-ban ott van a melyseg.npz is)"""
import base64
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
BE, KI = Path(sys.argv[1]), Path(__file__).resolve().parent.parent / "web" / "szoba"
KI.mkdir(exist_ok=True); hely = {}


def szomszed(a, jo, n):   # a „jo” pontok értékét n képpontnyira továbbviszi a szomszédokra
    a, jo = a.copy().astype(float), jo.copy()
    for _ in range(n):
        p = np.pad(a * jo[..., None], ((1, 1), (1, 1), (0, 0))); q = np.pad(jo, 1).astype(float); db = q[:-2, 1:-1] + q[2:, 1:-1] + q[1:-1, :-2] + q[1:-1, 2:]
        a = np.where((~jo & (db > 0))[..., None], (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) / np.maximum(db, 1)[..., None], a); jo = jo | (db > 0)
    return a


def folttalan(k):   # ahol a modellben két lap egy síkba esett, koromfekete pötty lett: a környezete színével tölti ki
    a = np.asarray(k).copy(); rossz = (a[..., :3].max(2) < 9) & (a[..., 3] > 250); b = np.asarray(Image.fromarray((rossz * 255).astype("uint8")).filter(ImageFilter.MaxFilter(3))) > 0; print("folt", int(rossz.sum()), end="; ")
    a[..., :3] = np.where(b[..., None], szomszed(a[..., :3], ~b, 14), a[..., :3]); return Image.fromarray(a, "RGBA")


for f in sorted(BE.glob("*.png")):
    k = Image.open(f).convert("RGBA"); W, H = k.size
    if f.stem.startswith("fal_") or f.stem in ("tajkep", "csillagterkep", "dinonyomat"): k = folttalan(k)
    if f.stem.startswith("fal_"):
        k.save(KI / f"{f.stem}.webp", quality=84, method=6, alpha_quality=80)
        m = k.crop((int(W * .6), 0, W, int(H * .35))); m.thumbnail((260, 260)); m.convert("RGB").save(KI / f"b_{f.stem}.webp", quality=82); continue
    a = np.asarray(k).astype(float); al = a[..., 3] / 255; vil = a[..., :3].max(2) / 255
    tomor = al > .97; targy = np.asarray(Image.fromarray((tomor * 255).astype("uint8")).filter(ImageFilter.MaxFilter(3))) > 0; szin = szomszed(a[..., :3], tomor, 2)   # a tárgy és egy képpontnyi széle; minden más csak árnyék
    fed = np.clip(al * vil / np.maximum(szin.max(2) / 255, .04), 0, 1)                                              # a szélső képpontokból mennyi a tárgy (a többi az árnyéka)
    a[..., :3] = np.where((targy & ~tomor)[..., None], szin, a[..., :3])
    arny = (~targy).astype(float)
    al = np.where(tomor, al, np.where(targy, fed, np.clip(al * (1 - vil) - .03, 0, 1) * .85)); a[..., :3] *= targy[..., None]   # az árnyék tiszta fekete, a fal visszfénye nélkül, kicsit lágyabban
    y, x = np.where(np.asarray(k)[..., 3] > 0); r = W * .06                       # a számolt keret szélén elhalványul, hogy ne legyen él
    x0, x1, y0, y1 = x.min(), x.max(), y.min(), y.max(); yy, xx = np.mgrid[0:H, 0:W]
    szel = np.minimum.reduce([np.ones((H, W)) if x0 <= 1 else (xx - x0) / r, np.ones((H, W)) if x1 >= W - 2 else (x1 - xx) / r, np.ones((H, W)) if y0 <= 1 else (yy - y0) / r, np.ones((H, W)) if y1 >= H - 2 else (y1 - yy) / r])
    al = al * (1 - arny) + al * np.clip(szel, 0, 1) * arny
    a[..., 3] = np.clip(al, 0, 1) * 255; k = Image.fromarray(a.astype("uint8"), "RGBA")
    t = Image.fromarray(np.dstack([a[..., :3], a[..., 3] * targy]).astype("uint8"), "RGBA"); y, x = np.where(targy)   # bolti kép: maga a tárgy, árnyék nélkül
    b = [int(x.min()) - 4, int(y.min()) - 4, int(x.max()) + 5, int(y.max()) + 5]
    if f.stem == "fenyfuzer": b[0], b[2] = int(W * .3), int(W * .3 + 2.6 * (b[3] - b[1]))   # a hosszú füzérnek csak egy darabja
    m = t.crop(b); m.thumbnail((260, 260), Image.LANCZOS); m.save(KI / f"b_{f.stem}.webp", quality=84, method=6)
    for elo, resz, kicsi in (("", targy, 1), ("a_", ~targy, 2)):   # a tárgy és az árnyéka külön kép: térben az árnyék a falon és a padlón marad
        q = np.dstack([a[..., :3], a[..., 3] * resz])
        if elo: q[..., 3] = szomszed(q[..., 3:], ~np.asarray(Image.fromarray((targy * 255).astype("uint8")).filter(ImageFilter.MaxFilter(3))).astype(bool), 34)[..., 0]; q[..., :3] = 0   # az árnyék a tárgy széle alá is benyúlik, hogy elfordulva ne maradjon rés
        q = q.astype("uint8"); y, x = np.where(q[..., 3] > 4)
        if len(x) < 400: continue
        b = (int(x.min()), int(y.min()), int(x.max()) + 1, int(y.max()) + 1); kk = Image.fromarray(q, "RGBA").crop(b)
        if kicsi > 1: kk = kk.resize((max(2, kk.width // kicsi), max(2, kk.height // kicsi)), Image.LANCZOS)
        kk.save(KI / f"{elo}{f.stem}.webp", quality=84, method=6, alpha_quality=85); hely[elo + f.stem] = [round(v * 100, 2) for v in (b[0] / W, b[1] / H, (b[2] - b[0]) / W, (b[3] - b[1]) / H)]


def kitolt(m):   # ahol nincs mért pont, a legközelebbi mért szomszédé
    m = m.copy()
    while (ures := m == 0).any():
        p = np.pad(m, 1); sz = np.stack([p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]]); db = (sz > 0).sum(0); uj = sz.sum(0) / np.maximum(db, 1); m = np.where(ures & (db > 0), uj, m)
    return m


M = dict(np.load(BE / "melyseg.npz")); racs = {}; TELI = {n: kitolt(m) for n, m in M.items()}
for nev, (x, y, w, h) in [("fal", (0, 0, 100, 100)), *hely.items()]:
    m = TELI["fal" if nev.startswith("a_") else nev]; n = len(m); c, l = (100, 100) if nev == "fal" else (min(56, max(6, round(v * 1.3))) for v in (w, h))
    u = np.clip((x + w * np.arange(c + 1) / c) / 100 * n - .5, 0, n - 1); v = np.clip((y + h * np.arange(l + 1) / l) / 100 * n - .5, 0, n - 1)
    a, b = np.floor(u).astype(int), np.floor(v).astype(int); a1, b1 = np.minimum(a + 1, n - 1), np.minimum(b + 1, n - 1); fu, fv = u - a, (v - b)[:, None]
    d = (m[b][:, a] * (1 - fu) + m[b][:, a1] * fu) * (1 - fv) + (m[b1][:, a] * (1 - fu) + m[b1][:, a1] * fu) * fv
    racs[nev] = [c, l, base64.b64encode(np.round(d * 5000).astype("<u2").tobytes()).decode()]   # 0,2 mm pontosság
(KI / "melyseg.json").write_text(json.dumps(racs, separators=(",", ":")))
(KI / "szoba.json").write_text(json.dumps(hely, separators=(",", ":")))
print({p.name: p.stat().st_size // 1024 for p in sorted(KI.iterdir())})
