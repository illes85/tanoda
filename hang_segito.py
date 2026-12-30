#!/usr/bin/env python3
"""Kuko – segítő gép a hanggyártáshoz (pl. az otthoni HP). A laptoptól kéri a háttérben készülő mondatokat, itt felolvassa, és visszaküldi.
Csak akkor segít, amikor fut; ha kikapcsolják a gépet, a laptop mindent maga készít el. A laptopon semmit nem módosít, csak kész hangot küld.

Telepítés (Windows vagy Linux, Python 3.10+; egy üres mappában, ahová ezt a fájlt bemásoltad):
    python -m venv venv
    venv\\Scripts\\python -m pip install piper-tts==1.8.0 kokoro-onnx==0.4.7 soundfile imageio-ffmpeg      (Linuxon: venv/bin/python)
    venv\\Scripts\\python hang_segito.py http://A-LAPTOP-TAILSCALE-NEVE:8090
Első indításkor kéri a kulcsot (a laptopon az adatmappa segito_kulcs fájlja), és letölti a hangmodelleket (kb. 650 MB). Leállítás: Ctrl+C."""
from __future__ import annotations

import getpass
import importlib
import json
import os
import platform
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ITT = Path(__file__).resolve().parent
PROGRAM = ("hangkeszito.py", "kokoro_hang.py")


class Laptop:
    def __init__(self, cim: str, kulcs: str) -> None:
        self.cim, self.kulcs = cim.rstrip("/"), kulcs

    def ker(self, ut: str, adat: bytes | None = None):  # noqa: ANN201
        return urllib.request.urlopen(urllib.request.Request(self.cim + ut, adat, {"X-Segito": self.kulcs, "Content-Type": "application/octet-stream"}), timeout=60)

    def json(self, ut: str, adat: bytes | None = None) -> dict:
        with self.ker(ut, adat) as r:
            return json.loads(r.read())

    def letolt(self) -> str:
        """A hangkészítő program (mindig friss) és a hiányzó hangmodellek. Visszaadja a program ujjlenyomatát."""
        l = self.json("/segito/lista")
        for nev, meret in l["fajlok"].items():
            f = (ITT / nev).resolve()
            if ITT not in f.parents or nev == Path(__file__).name or (nev not in PROGRAM and f.exists() and f.stat().st_size == meret):
                continue
            f.parent.mkdir(parents=True, exist_ok=True)
            if meret > 5_000_000:
                print(f"letöltés: {nev} ({meret // 1_000_000} MB)", flush=True)
            uj = f.with_name(f.name + ".uj")
            with self.ker("/segito/fajl?n=" + urllib.parse.quote(nev)) as r, open(uj, "wb") as ki:
                while (d := r.read(1 << 20)):
                    ki.write(d)
            if uj.stat().st_size != meret:
                uj.unlink()
                raise OSError(f"félbeszakadt letöltés: {nev}")
            os.replace(uj, f)
        return l["ujj"]


def hangkeszito_be():  # noqa: ANN201
    """A laptop hangkészítő programja, az itteni telepítés útvonalaival."""
    if str(ITT) not in sys.path:
        sys.path.insert(0, str(ITT))
    import hangkeszito
    importlib.reload(hangkeszito)
    bin_ = Path(sys.executable).parent
    hangkeszito.PIPER = bin_ / ("piper.exe" if os.name == "nt" else "piper")
    hangkeszito.KOKORO_PY = Path(sys.executable)
    return hangkeszito


def main() -> None:
    cim = sys.argv[1] if len(sys.argv) > 1 else sys.exit(__doc__)
    kf = ITT / "segito_kulcs.txt"
    kulcs = kf.read_text().strip() if kf.exists() else getpass.getpass("A segítő kulcsa (gépeléskor nem látszik): ").strip()
    lap, gep = Laptop(cim, kulcs), urllib.parse.quote(platform.node() or "segítő gép")
    ujj, hk, db, zar = "", None, 0, threading.Lock()
    szal = int(os.environ.get("SEGITO_SZAL", max(1, min(4, (os.cpu_count() or 2) // 2))))

    def egy(m: dict) -> None:
        nonlocal db
        with tempfile.TemporaryDirectory() as t:
            ki = Path(t) / "hang.m4a"
            try:
                hiba = hk.szintetizal(m["szoveg"], m["hang"], ki, "m4a", m["hangulat"])
            except Exception as ex:  # noqa: BLE001
                hiba = str(ex)
            lap.json("/segito/kesz?az=" + m["az"], b"" if hiba else ki.read_bytes())
        with zar:
            db += not hiba
        print(f"hiba, a laptop készíti el: {hiba[:150]}" if hiba else f"{db}. kész: {m['szoveg'][:60]}", flush=True)

    print(f"Segítő gép indul ({szal} szálon): {cim}", flush=True)
    while True:
        try:
            if hk is None:
                ujj = lap.letolt()
                hk = hangkeszito_be()
                kf.write_text(kulcs)
                print("Kész, várom a munkát.", flush=True)
            munkak = []
            while len(munkak) < szal:
                v = lap.json("/segito/munka?gep=" + gep, b"")
                if v["ujj"] != ujj:   # a laptopon változott a hangkészítő: előbb frissít (a kiadott munka magától visszakerül)
                    hk = None
                    break
                if not v["munka"]:
                    break
                munkak.append(v["munka"])
            if hk is None:
                continue
            if munkak:
                tempo = munkak[0]["tempo"]
                hk._alap_tempo = lambda: tempo
                sz = [threading.Thread(target=egy, args=(m,)) for m in munkak]
                [x.start() for x in sz]
                [x.join() for x in sz]
            else:
                time.sleep(float(os.environ.get("SEGITO_SZUNET", "15")))
        except urllib.error.HTTPError as e:
            if e.code == 404:
                sys.exit("A laptop nem fogadta el a kulcsot. Nézd meg, jó-e, és töröld a segito_kulcs.txt fájlt, ha régi.")
            time.sleep(20)
        except (OSError, ValueError) as e:
            print(f"A laptop most nem érhető el ({str(e)[:80]}), később újra próbálom.", flush=True)
            time.sleep(float(os.environ.get("SEGITO_SZUNET", "30")))


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("Leállítva.")
