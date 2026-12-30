#!/usr/bin/env python3
"""Kuko – pár másodperces „Rövid karbantartás” oldal, amíg az automatikus frissítés újraindítja a szervert.
Használat:  karbantartas.py <port>      (az auto_frissit.sh indítja; csak szabványos könyvtár)
Menete: megvárja, hogy a régi szerver elengedje a portot → átveszi, és minden kérésre 503-at ad → az új szerver induláskor
a saját gépről szól neki (POST /karbantartas-vege, lásd `atvesz`), erre azonnal átadja a portot. Ha senki nem szól, 90 mp után magától kilép."""
from __future__ import annotations

import base64
import http.client
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

FEJ = "X-Karbantartas"
LEGFELJEBB = 90
VEGE = "/karbantartas-vege"

LAP = """<!doctype html><html lang="hu"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kuko – rövid karbantartás</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:17px/1.5 system-ui,sans-serif;background:#f6f4ee;color:#1f2925;text-align:center}main{padding:24px;max-width:340px}img{width:112px;border-radius:26px;box-shadow:0 6px 20px rgba(0,0,0,.18)}h1{font-size:1.35rem;margin:20px 0 6px}p{margin:0;color:#5f675f}i{display:block;height:4px;width:132px;margin:22px auto 0;border-radius:4px;overflow:hidden;background:#d9d4c6}i:before{content:"";display:block;height:100%;width:40%;border-radius:4px;background:#26714f;animation:m 1.3s ease-in-out infinite alternate}@keyframes m{to{transform:translateX(150%)}}@media(prefers-reduced-motion:reduce){i:before{animation:none}}@media(prefers-color-scheme:dark){body{background:#131715;color:#ecefe9}p{color:#a3afa7}i{background:#3a4540}i:before{background:#7cc4a0}}</style>
<main role="status"><img src="data:image/png;base64,%IKON%" alt=""><h1>Rövid karbantartás</h1><p>Frissítjük a Kukót, pár másodperc múlva folytathatod. Nem kell semmit tenned, és a haladásod megvan.</p><i></i></main>
<script>setInterval(()=>fetch("/healthz",{cache:"no-store"}).then(r=>r.ok&&location.reload()).catch(()=>{}),1500)</script></html>"""
JSON = '{"ok": false, "karbantartas": true, "hiba": "Rövid karbantartás, pár másodperc múlva folytathatod."}'.encode()


def lap() -> bytes:
    try:
        ikon = base64.b64encode((Path(__file__).resolve().parent / "web" / "ikon-192.png").read_bytes()).decode()
    except OSError:
        ikon = ""
    return LAP.replace("%IKON%", ikon).encode()


class Kezelo(BaseHTTPRequestHandler):
    timeout = 10
    oldal = b""

    def felel(self) -> None:
        try:   # a törzset kiolvassuk, különben a feltöltő kapcsolat megszakadna, és a válasz sem érne célba
            marad = min(int(self.headers.get("Content-Length") or 0), 30_000_000)
        except ValueError:
            marad = 0
        while marad > 0 and (d := self.rfile.read(min(marad, 65536))):
            marad -= len(d)
        # a portot csak ugyanerről a gépről, közvetlenül lehet visszakérni (az alagúton át érkező kérésnek mindig van ilyen fejléce)
        sajat = self.client_address[0] == "127.0.0.1" and not any(self.headers.get(f) for f in ("CF-Connecting-IP", "CF-Ray", "X-Forwarded-For", "Tailscale-Funnel-Request"))
        vege = sajat and self.command == "POST" and self.path == VEGE
        html = self.command in ("GET", "HEAD") and "text/html" in (self.headers.get("Accept") or "")
        t = self.oldal if html else JSON
        self.send_response(503)
        for k, v in (("Content-Type", "text/html; charset=utf-8" if html else "application/json; charset=utf-8"), ("Content-Length", str(len(t))),
                     (FEJ, "1"), ("Retry-After", "5"), ("Cache-Control", "no-store"), ("Connection", "close")):
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(t)
        if vege:
            threading.Thread(target=self.server.shutdown, daemon=True).start()

    do_GET = do_HEAD = do_POST = do_PUT = do_DELETE = felel

    def log_message(self, *_) -> None:
        pass


class Kiszolgalo(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 128

    def handle_error(self, request, client_address) -> None:   # megszakadt kapcsolat: nem hiba
        pass


def atvesz(port: int) -> bool:
    """Az induló szerver hívja, mielőtt elfoglalná a portot: ha ott a karbantartás-oldal fut, elkéri tőle. Igaz, ha az volt ott."""
    k = http.client.HTTPConnection("127.0.0.1", port, timeout=2)
    try:
        k.request("POST", VEGE)
        return k.getresponse().getheader(FEJ) == "1"
    except (OSError, http.client.HTTPException):
        return False
    finally:
        k.close()


def main() -> None:
    port, veg = int(sys.argv[1]), time.monotonic() + LEGFELJEBB
    Kezelo.oldal = lap()
    while True:
        try:
            sz = Kiszolgalo(("0.0.0.0", port), Kezelo)
            break
        except OSError:   # még a régi szerveré a port
            if time.monotonic() > veg:
                return
            time.sleep(.02)
    t = threading.Timer(LEGFELJEBB, sz.shutdown)
    t.daemon = True
    t.start()
    sz.serve_forever(poll_interval=.05)
    sz.server_close()


if __name__ == "__main__":
    main()
