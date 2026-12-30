"""Kuko – túlterhelés elleni védelem: kérésszám-korlát, egyidejű kérések korlátja, böngésző-biztonsági fejlécek. Csak standard könyvtár.
Csak az internet felől jövő kérésekre vonatkozik (házi hálózat / tailnet szabad), kivéve az egyidejű kapcsolatok felső határát."""
from __future__ import annotations

import os
import threading
import time
from collections import deque
from http.server import ThreadingHTTPServer


def _ek(nev: str, alap: int) -> int:
    try:
        return int(os.environ.get(nev, alap))
    except ValueError:
        return alap


CIM_PERC = _ek("TANODA_CIM_PERC", 400)            # egy internetcímről percenként ennyi kérés (egy lecke kb. 30-60)
OSSZ_PERC = _ek("TANODA_OSSZ_PERC", 2000)         # mindenkitől együtt percenként
HANG_10PERC = _ek("TANODA_HANG_10PERC", 500)      # egy tanuló felolvasás-kérései 10 percenként
BESZED_10PERC = _ek("TANODA_BESZED_10PERC", 40)   # egy tanuló rámondásai 10 percenként
EGYSZERRE = _ek("TANODA_EGYSZERRE", 64)           # ennyi kérést szolgál ki egyszerre a gép

CSP = ("default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; "
       "font-src 'self' data:; connect-src 'self' data: blob:; worker-src 'self' blob:; frame-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'")
FEJLECEK = (("Content-Security-Policy", CSP), ("Referrer-Policy", "no-referrer"), ("Permissions-Policy", "camera=(self), geolocation=(), payment=(), microphone=(self)"))


class Korlat:
    """Csúszó ablakos számláló: kulcsonként legfeljebb n esemény ablak másodperc alatt."""

    def __init__(self) -> None:
        self.zar, self.t = threading.Lock(), {}

    def mehet(self, kulcs: str, n: int, ablak: float = 60) -> bool:
        if n <= 0:
            return True
        most = time.monotonic()
        with self.zar:
            q, _ = self.t.setdefault(kulcs, (deque(), ablak))
            while q and most - q[0] > ablak:
                q.popleft()
            if len(q) >= n:
                return False
            q.append(most)
            return True

    def takarit(self) -> None:
        most = time.monotonic()
        with self.zar:
            for k in [k for k, (q, ablak) in self.t.items() if not q or most - q[-1] > ablak]:
                del self.t[k]


KORLAT = Korlat()

_TELE = "A Kuko most nagyon elfoglalt. Próbáld újra pár másodperc múlva.".encode()
_VALASZ = (b"HTTP/1.0 503 Service Unavailable\r\nContent-Type: text/plain; charset=utf-8\r\nRetry-After: 5\r\nCache-Control: no-store\r\nContent-Length: "
           + str(len(_TELE)).encode() + b"\r\nConnection: close\r\n\r\n" + _TELE)


class Kiszolgalo(ThreadingHTTPServer):
    """Egyszerre legfeljebb EGYSZERRE kérés fut; a többi azonnal „most tele vagyunk” választ kap, így a gép nem fullad le."""
    daemon_threads = True
    request_queue_size = 128

    def __init__(self, *a, **k) -> None:
        self.hely = threading.BoundedSemaphore(EGYSZERRE)
        super().__init__(*a, **k)

    def process_request(self, request, client_address):
        if not self.hely.acquire(blocking=False):
            try:
                request.settimeout(1)
                request.sendall(_VALASZ)
            except OSError:
                pass
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, client_address)
        except BaseException:
            self.hely.release()
            raise

    def process_request_thread(self, request, client_address):
        try:
            super().process_request_thread(request, client_address)
        finally:
            self.hely.release()

    def handle_error(self, request, client_address):   # megszakadt / lassú kapcsolat: nem hiba
        import sys
        if not isinstance(sys.exc_info()[1], (ConnectionError, TimeoutError)):
            super().handle_error(request, client_address)
