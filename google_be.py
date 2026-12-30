"""Kuko – belépés Google-fiókkal, csak standard könyvtárral, Google-szkript és titkos kulcs nélkül (OpenID Connect, response_type=id_token, form_post).
A Google-től csak nevet és egy azonosítót kérünk (openid profile), e-mail-címet nem. Az azonosítónak is csak az aláírt lenyomatát tároljuk."""
from __future__ import annotations

import base64
import hashlib
import json
import os
import threading
import time
import urllib.request
from urllib.parse import urlencode

# Az ügyfél-azonosító nem titok (a belépéskor a böngészőben is látszik), ezért lehet a tárolóban. Üresen a Google-gomb sehol nem látszik.
UGYFEL = os.environ.get("TANODA_GOOGLE_ID", "871768896629-rfa463js1vgaf6s2s1s6nt592h65jdn3.apps.googleusercontent.com").strip()
CIMEK = [x.strip() for x in os.environ.get("TANODA_GOOGLE_CIMEK", "kukoteszt.szilab.hu,kuko.szilab.hu").split(",") if x.strip()]
SEMA = "https"
BELEP_URL = "https://accounts.google.com/o/oauth2/v2/auth"
KULCS_URL = "https://www.googleapis.com/oauth2/v3/certs"
KIADOK = ("https://accounts.google.com", "accounts.google.com")
_ZAR, _KULCSOK, _LETOLTVE = threading.Lock(), {}, 0.0
_SHA256_FEJ = bytes.fromhex("3031300d060960864801650304020105000420")


def van(cim: str) -> bool:
    return bool(UGYFEL) and cim in CIMEK


def vissza_cim(cim: str) -> str:
    return f"{SEMA}://{cim}/google/vissza"


def belepo_url(cim: str, allapot: str, nonce: str) -> str:
    return BELEP_URL + "?" + urlencode({"client_id": UGYFEL, "redirect_uri": vissza_cim(cim), "response_type": "id_token", "response_mode": "form_post",
                                        "scope": "openid profile", "state": allapot, "nonce": nonce, "prompt": "select_account", "hl": "hu"})


def _b64(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def _kulcs(kid: str) -> tuple[int, int] | None:
    """A Google nyilvános kulcsa; 6 óráig megjegyezzük, ismeretlen kulcsnál (kulcscsere) percenként legfeljebb egyszer újra lekérjük."""
    global _LETOLTVE
    with _ZAR:
        kor = time.time() - _LETOLTVE
        if kor > 21600 or (kid not in _KULCSOK and kor > 60):
            with urllib.request.urlopen(KULCS_URL, timeout=8) as r:
                lista = json.loads(r.read(200_000))["keys"]
            _KULCSOK.clear()
            _KULCSOK.update({k["kid"]: (int.from_bytes(_b64(k["n"]), "big"), int.from_bytes(_b64(k["e"]), "big")) for k in lista if k.get("kty") == "RSA"})
            _LETOLTVE = time.time()
        return _KULCSOK.get(kid)


def ellenoriz(jegy: str, nonce: str) -> dict:
    """A Google aláírt belépési jegyének ellenőrzése. Vissza: {sub, nev}; hibánál ValueError."""
    try:
        fej_s, test_s, al_s = jegy.split(".")
        fej, test, al = json.loads(_b64(fej_s)), json.loads(_b64(test_s)), _b64(al_s)
        if fej.get("alg") != "RS256":
            raise ValueError("ismeretlen aláírás")
        kulcs = _kulcs(str(fej.get("kid")))
        if not kulcs:
            raise ValueError("ismeretlen kulcs")
        n, e = kulcs
        h = (n.bit_length() + 7) // 8
        vart = b"\x00\x01" + b"\xff" * (h - 3 - len(_SHA256_FEJ) - 32) + b"\x00" + _SHA256_FEJ + hashlib.sha256(f"{fej_s}.{test_s}".encode()).digest()
        if h < 256 or len(al) != h or pow(int.from_bytes(al, "big"), e, n).to_bytes(h, "big") != vart:
            raise ValueError("hibás aláírás")
        most = time.time()
        if test.get("iss") not in KIADOK or test.get("aud") != UGYFEL or test.get("azp", UGYFEL) != UGYFEL:
            raise ValueError("nem nekünk szól")
        if float(test["exp"]) < most - 60 or not most - 900 < float(test["iat"]) < most + 300:
            raise ValueError("lejárt")
        if not nonce or test.get("nonce") != nonce:
            raise ValueError("nem ehhez a belépéshez tartozik")
        sub = test.get("sub")
        if not isinstance(sub, str) or not 0 < len(sub) <= 255:
            raise ValueError("nincs azonosító")
    except ValueError:
        raise
    except Exception as ex:
        raise ValueError(f"olvashatatlan jegy ({type(ex).__name__})") from ex
    nev = " ".join(str(test.get("given_name") or test.get("name") or "").split())[:24]
    return {"sub": sub, "nev": nev}
