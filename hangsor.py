"""Kuko – a hanggyártás sora. Minden felolvasott mondat egyszer készül el, utána a tárolóból szól; itt dől el, mi készüljön előbb.
Elsőbbség: MOST (valaki épp erre vár) → HAMAROSAN (a lecke következő mondatai, a következő lecke) → RAER (viccek, köszöntések, hangminták előre).
Két gyártó dolgozik: az egyik csak a MOST-ra vár, így a háttérmunka sosem tartja fel a tanulót; a másik mindent visz, kisebb gépidő-elsőbbséggel.
Ugyanaz a mondat akkor is egyszer készül el, ha egyszerre többen kérik. Később egy második gép (HP) is kaphat innen háttérmunkát. Csak standard könyvtár."""
from __future__ import annotations

import heapq
import itertools
import os
import threading
import time
from pathlib import Path

MOST, HAMAROSAN, RAER = 0, 1, 2


def _ek(nev: str, alap: float) -> float:
    try:
        return float(os.environ.get(nev, alap))
    except ValueError:
        return alap


VAR_MAX = _ek("TANODA_HANG_VAR_MP", 45)          # legfeljebb ennyit vár egy most kért hangra; utána a böngésző a készülék saját hangján olvas
VARO_MAX = int(_ek("TANODA_HANG_VARO", 24))      # ennyi kérés várhat egyszerre hangra, hogy a többi oldal közben is gyors maradjon
SOR_MAX = int(_ek("TANODA_HANG_SOR", 4000))      # ennél hosszabb sorba csak a most kért hang fér be


class _Feladat:
    __slots__ = ("elony", "keszit", "vege", "hiba", "kezdve", "t")

    def __init__(self, elony: int, keszit) -> None:  # noqa: ANN001
        self.elony, self.keszit, self.vege, self.hiba, self.kezdve, self.t = elony, keszit, threading.Event(), "", False, time.time()


class HangSor:
    def __init__(self) -> None:
        self.valt = threading.Condition()
        self.kupac: list = []
        self.f: dict[Path, _Feladat] = {}
        self.szam, self.fut, self.varok = itertools.count(), False, 0
        self.db, self.mp, self.lassu, self.hibas = 0, 0.0, 0, 0   # statisztika az indulás óta

    def _indul(self) -> None:
        if not self.fut:
            self.fut = True
            threading.Thread(target=self._gyarto, args=(MOST,), daemon=True, name="hang-most").start()
            threading.Thread(target=self._gyarto, args=(RAER,), daemon=True, name="hang-hatter").start()

    def betesz(self, cel: Path, keszit, elony: int) -> _Feladat | None:  # noqa: ANN001
        """Sorba teszi (ha már ott van, legfeljebb előrébb hozza). None: tele a sor."""
        with self.valt:
            self._indul()
            x = self.f.get(cel)
            if x is None:
                if elony > MOST and len(self.f) >= SOR_MAX:
                    return None
                x = self.f[cel] = _Feladat(elony, keszit)
            elif x.kezdve or x.elony <= elony:
                return x
            else:
                x.elony = elony
                if elony == MOST:
                    x.t = time.time()
            heapq.heappush(self.kupac, (elony, next(self.szam), cel))
            self.valt.notify_all()
            return x

    def ker(self, cel: Path, keszit, elony: int = MOST, var: float | None = None) -> str:  # noqa: ANN001
        """Megvárja, amíg elkészül. "" = kész, különben a hiba vagy „várni kell” szövege."""
        with self.valt:
            if elony == MOST and self.varok >= VARO_MAX:
                self.lassu += 1
                return "most sokan kértek hangot"
            self.varok += elony == MOST
        try:
            x = self.betesz(cel, keszit, elony)
            if x is None:
                return "tele a hanggyártás sora"
            if not x.vege.wait(var if var is not None else VAR_MAX if elony == MOST else None):
                self.lassu += elony == MOST
                return "a hang még készül"
            return x.hiba
        finally:
            with self.valt:
                self.varok -= elony == MOST

    def _kovetkezo(self, meddig: int):  # noqa: ANN202
        with self.valt:
            while True:
                while self.kupac:
                    e, _, cel = self.kupac[0]
                    x = self.f.get(cel)
                    if x is None or x.kezdve or x.elony != e:   # közben elkészült, vagy előrébb került
                        heapq.heappop(self.kupac)
                        continue
                    if e > meddig:
                        break
                    heapq.heappop(self.kupac)
                    x.kezdve = True
                    return cel, x
                self.valt.wait()

    def _gyarto(self, meddig: int) -> None:
        if meddig == RAER:
            try:
                os.setpriority(os.PRIO_PROCESS, threading.get_native_id(), 10)   # Linuxon szálanként állítható; a felolvasó program is örökli
            except (OSError, AttributeError):
                pass
        while True:
            cel, x = self._kovetkezo(meddig)
            t = time.time()
            uj = cel.parent / "keszul" / cel.name   # külön mappában készül, és egyben kerül a helyére: félkész hangot senki nem kaphat
            try:
                uj.parent.mkdir(exist_ok=True)
                if not cel.exists():
                    x.hiba = x.keszit(uj) or ""
                    if not x.hiba:
                        os.replace(uj, cel)
            except Exception as ex:  # noqa: BLE001
                x.hiba = str(ex)[:300] or "ismeretlen hiba"
            finally:
                uj.unlink(missing_ok=True)
            with self.valt:
                self.f.pop(cel, None)
                self.db += 1
                self.mp += time.time() - t
                self.hibas += bool(x.hiba)
            x.vege.set()

    def allapot(self) -> dict:
        with self.valt:
            var = [x.elony for x in self.f.values() if not x.kezdve]
            return {"most": var.count(MOST), "hamarosan": var.count(HAMAROSAN), "raer": var.count(RAER), "kesz": self.db,
                    "atlag": round(self.mp / self.db, 1) if self.db else 0, "lassu": self.lassu, "hibas": self.hibas}


SOR = HangSor()
