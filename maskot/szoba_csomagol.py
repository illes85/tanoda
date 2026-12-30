#!/usr/bin/env python3
"""A szoba nyers képeiből (szoba_blender.py) a web/szoba/ csomag: körbevágott, tömörített rétegek + szoba.json (melyik darab hol van, százalékban).
Futtatás: python szoba_csomagol.py NYERS_MAPPA   (Pillow és numpy kell)"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
BE, KI = Path(sys.argv[1]), Path(__file__).resolve().parent.parent / "web" / "szoba"
KI.mkdir(exist_ok=True); hely = {}
for f in sorted(BE.glob("*.png")):
    k = Image.open(f).convert("RGBA"); W, H = k.size
    if f.stem.startswith("fal_"):
        k.save(KI / f"{f.stem}.webp", quality=84, method=6, alpha_quality=80)
        m = k.crop((int(W * .6), 0, W, int(H * .35))); m.thumbnail((260, 260)); m.convert("RGB").save(KI / f"b_{f.stem}.webp", quality=82); continue
    a = np.asarray(k).astype(float); al = a[..., 3] / 255; vil = a[..., :3].max(2) / 255
    targy = np.asarray(Image.fromarray(((al > .97) * 255).astype("uint8")).filter(ImageFilter.MaxFilter(5))) > 0   # a tárgy és a széle; minden más csak árnyék
    arny = (~targy).astype(float)
    al = np.where(targy, al, np.clip(al * (1 - vil) - .03, 0, 1) * .85); a[..., :3] *= targy[..., None]             # az árnyék tiszta fekete, a fal visszfénye nélkül, kicsit lágyabban
    y, x = np.where(np.asarray(k)[..., 3] > 0); r = W * .06                       # a számolt keret szélén elhalványul, hogy ne legyen él
    x0, x1, y0, y1 = x.min(), x.max(), y.min(), y.max(); yy, xx = np.mgrid[0:H, 0:W]
    szel = np.minimum.reduce([np.ones((H, W)) if x0 <= 1 else (xx - x0) / r, np.ones((H, W)) if x1 >= W - 2 else (x1 - xx) / r, np.ones((H, W)) if y0 <= 1 else (yy - y0) / r, np.ones((H, W)) if y1 >= H - 2 else (y1 - yy) / r])
    al = al * (1 - arny) + al * np.clip(szel, 0, 1) * arny
    a[..., 3] = np.clip(al, 0, 1) * 255; k = Image.fromarray(a.astype("uint8"), "RGBA")
    t = Image.fromarray(np.dstack([a[..., :3], a[..., 3] * targy]).astype("uint8"), "RGBA"); y, x = np.where(targy)   # bolti kép: maga a tárgy, árnyék nélkül
    b = [int(x.min()) - 4, int(y.min()) - 4, int(x.max()) + 5, int(y.max()) + 5]
    if f.stem == "fenyfuzer": b[0], b[2] = int(W * .3), int(W * .3 + 2.6 * (b[3] - b[1]))   # a hosszú füzérnek csak egy darabja
    m = t.crop(b); m.thumbnail((260, 260), Image.LANCZOS); m.save(KI / f"b_{f.stem}.webp", quality=84, method=6)
    y, x = np.where(a[..., 3] > 4); b = (int(x.min()), int(y.min()), int(x.max()) + 1, int(y.max()) + 1); k = k.crop(b)
    k.save(KI / f"{f.stem}.webp", quality=84, method=6, alpha_quality=85); hely[f.stem] = [round(v * 100, 2) for v in (b[0] / W + (.055 if f.stem in ("tajkep", "dinonyomat", "csillagterkep") else 0), b[1] / H, (b[2] - b[0]) / W, (b[3] - b[1]) / H)]
(KI / "szoba.json").write_text(json.dumps(hely, separators=(",", ":")))
print({p.name: p.stat().st_size // 1024 for p in sorted(KI.iterdir())})
