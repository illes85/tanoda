"""Kuko – a hanggyártás sora. Minden felolvasott mondat egyszer készül el, utána a tárolóból szól; itt dől el, mi készüljön előbb.
Elsőbbség: MOST (valaki épp erre vár) → HAMAROSAN (a lecke következő mondatai, a következő lecke) → RAER (viccek, köszöntések, hangminták előre).
Két gyártó dolgozik: az egyik csak a MOST-ra vár, így a háttérmunka sosem tartja fel a tanulót; a másik mindent visz, kisebb gépidő-elsőbbséggel.
Ugyanaz a mondat akkor is egyszer készül el, ha egyszerre többen kérik – akkor is, ha az éles és a teszt oldal közös hangtárat használ (TANODA_TTS):
a fájlzár miatt a másik példány megvárja a készülő hangot, és a háttérmunkát egyszerre csak az egyik példány végzi. Egy második gép (hang_segito.py, pl. a HP) is elviheti a háttérmunkát: ha eltűnik, a munka magától visszakerül ide. Csak standard könyvtár."""
from __future__ import annotations

import heapq
import itertools
import os
import secrets
import threading
import time
from contextlib import contextmanager, nullcontext
from pathlib import Path

try:
    import fcntl
except ImportError:   # Windowson nincs; ott nincs két példány sem
    fcntl = None

MOST, HAMAROSAN, RAER = 0, 1, 2


def _ek(nev: str, alap: float) -> float:
    try:
        return float(os.environ.get(nev, alap))
    except ValueError:
        return alap


VAR_MAX = _ek("TANODA_HANG_VAR_MP", 45)          # legfeljebb ennyit vár egy most kért hangra; utána a böngésző a készülék saját hangján olvas
VARO_MAX = int(_ek("TANODA_HANG_VARO", 24))      # ennyi kérés várhat egyszerre hangra, hogy a többi oldal közben is gyors maradjon
KINN_MAX = _ek("TANODA_HANG_KINN_MP", 120)        # ennyi ideig lehet egy hang a segítő gépnél; utána a laptop készíti el
SOR_MAX = int(_ek("TANODA_HANG_SOR", 4000))      # ennél hosszabb sorba csak a most kért hang fér be


@contextmanager
def zar(f: Path, varjon: bool = True):  # noqa: ANN201
    """Zár két külön futó példány (éles, teszt) között. Igazat ad, ha megkapta; a folyamat leállásakor magától elenged."""
    if fcntl is None:
        yield True
        return
    with open(f, "a") as h:
        try:
            fcntl.flock(h, fcntl.LOCK_EX | (0 if varjon else fcntl.LOCK_NB))
        except OSError:
            yield False
            return
        yield True


class _Feladat:
    __slots__ = ("elony", "keszit", "vege", "hiba", "kezdve", "t", "kinn", "helyben")

    def __init__(self, elony: int, keszit) -> None:  # noqa: ANN001
        self.elony, self.keszit, self.vege, self.hiba, self.kezdve, self.t = elony, keszit, threading.Event(), "", False, time.time()
        self.kinn, self.helyben = "", False   # a segítő gépnél van-e (azonosító), és hogy csak itt készülhet-e


class HangSor:
    def __init__(self) -> None:
        self.valt = threading.Condition()
        self.kupac: list = []
        self.f: dict[Path, _Feladat] = {}
        self.szam, self.fut, self.varok = itertools.count(), False, 0
        self.db, self.mp, self.lassu, self.hibas = 0, 0.0, 0, 0   # statisztika az indulás óta
        self.kinn: dict[str, tuple[Path, float]] = {}   # a segítő gépnél lévő hangok: azonosító → (fájl, mikor adtuk ki)
        self.segito: dict = {}   # {"nev", "t", "db"}: a segítő gép utolsó jelentkezése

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
            elif x.kinn and elony == MOST:   # most kell, de a segítő gépnél van: visszavesszük, hogy ne rajta múljon
                self._vissza(x.kinn, MOST)
                x.t = time.time()
                return x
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

    def _vissza(self, az: str, elony: int | None = None) -> None:
        """A segítő gépnél lévő munkát visszateszi a helyi sorba. (A zár alatt hívandó.)"""
        cel, _ = self.kinn.pop(az)
        x = self.f.get(cel)
        if x and x.kinn == az:
            x.kinn, x.kezdve, x.helyben = "", False, True
            x.elony = x.elony if elony is None else elony
            heapq.heappush(self.kupac, (x.elony, next(self.szam), cel))
            self.valt.notify_all()

    def _lejart(self) -> None:
        for az in [az for az, (_, t) in self.kinn.items() if time.time() - t > KINN_MAX]:
            self._vissza(az)

    def kiad(self, gep: str) -> dict | None:
        """Háttérmunka a segítő gépnek (soha nem olyan, amire épp várnak). None: most nincs."""
        with self.valt:
            self._lejart()
            self.segito = {"nev": gep, "t": time.time(), "db": self.segito.get("db", 0)}
            jo = [k for k in self.kupac if k[0] > MOST and (x := self.f.get(k[2])) and not x.kezdve and not x.helyben and x.elony == k[0] and hasattr(x.keszit, "munka") and not k[2].exists()]
            if not jo:
                return None
            cel = min(jo)[2]
            x, az = self.f[cel], secrets.token_hex(8)
            x.kezdve, x.kinn = True, az
            self.kinn[az] = (cel, time.time())
            return {"az": az, **x.keszit.munka}

    def atvesz(self, az: str, adat: bytes) -> bool:
        """A segítő gép kész hangja (üres: nem sikerült, akkor a laptop készíti el). Hamis: már nem várjuk."""
        with self.valt:
            if az not in self.kinn:
                return False
            if len(adat) < 200 or adat[4:8] != b"ftyp":
                self._vissza(az)
                return False
            cel, _ = self.kinn.pop(az)
            x = self.f.pop(cel, None)
            self.segito["db"] = self.segito.get("db", 0) + 1
        try:
            uj = cel.parent / "keszul" / f"{cel.stem}.{az}.m4a"
            uj.parent.mkdir(exist_ok=True)
            uj.write_bytes(adat)
            os.replace(uj, cel)
        except OSError as ex:
            if x:
                x.hiba = str(ex)[:300]
        if x:
            x.vege.set()
        return True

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
                self.valt.wait(5 if self.kinn else None)
                self._lejart()

    def _gyarto(self, meddig: int) -> None:
        if meddig == RAER:
            try:
                os.setpriority(os.PRIO_PROCESS, threading.get_native_id(), 10)   # Linuxon szálanként állítható; a felolvasó program is örökli
            except (OSError, AttributeError):
                pass
        while True:
            cel, x = self._kovetkezo(meddig)
            t = time.time()
            keszul = cel.parent / "keszul"
            uj = keszul / f"{cel.stem}.{os.getpid()}.m4a"   # külön mappában készül, és egyben kerül a helyére: félkész hangot senki nem kaphat
            try:
                keszul.mkdir(exist_ok=True)
                with zar(keszul / "hatter.zar", False) if x.elony == RAER and not cel.exists() else nullcontext(True) as mehet:
                    if not mehet:   # a háttérmunkát épp a másik példány végzi: visszateszi, és közben a sürgősebbet előreengedi
                        with self.valt:
                            x.kezdve = False
                            heapq.heappush(self.kupac, (x.elony, next(self.szam), cel))
                            self.valt.wait(1)
                        continue
                    if not cel.exists():
                        with zar(keszul / f"{cel.stem[:2]}.zar"):
                            if not cel.exists():   # amíg a zárra várt, a másik példány elkészíthette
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
                    "atlag": round(self.mp / self.db, 1) if self.db else 0, "lassu": self.lassu, "hibas": self.hibas, "kinn": len(self.kinn), "segito": dict(self.segito)}


SOR = HangSor()
