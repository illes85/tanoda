"""Kuko – lecke-receptek (módszertan): a tanfolyam tudástípusához, a tanuló szintjéhez és a gyenge pontjaihoz igazított
leckeszerkezet. A típuskeveréket a KÓD számolja ki (nem az AI találgatja), az AI csak kitölti – ez tokent is spórol.
Csak standard könyvtár. Lásd: MODSZERTAN.md."""
from __future__ import annotations

import math
import re

# ----------------------------------------------------------------------------------------- tudástípus
KULCSSZAVAK = {
    "strategia": r"sakk|dáma|go\b|póker|bridzs|stratégi|társasjáték|rejtvény|sudoku|logikai játék",
    "eljaras": r"matek|matematik|számol|algebra|geometri|fizika|kémia|statisztik|programoz|python|javascript|kód|excel|sql|html|képlet|egyenlet|szöveges feladat",
    "keszseg": r"főz|sütés|fotó|gitár|zongor|hangszer|ének|rajzol|festés|varr|kötés|edz|futás|jóga|úszás|kertész|barkács|autóvezet|gépírás|prezentáci|tárgyalás|interjú",
    "onismeret": r"érzelm|szokás|mindful|meditáci|stressz|önbizalom|kommunikáci|önismeret|motiváci|időgazdálkod|produktivit|boldogság|kapcsolat|asszertív",
}
TUDASTIPUS_NEV = {"nyelv": "Nyelvtanulás", "fogalom": "Fogalom, tény", "eljaras": "Eljárás, matek, kód", "keszseg": "Gyakorlati készség",
                  "strategia": "Stratégia, játék", "onismeret": "Önismeret, szokás"}


def tudastipus(c: dict) -> str:
    """A tanfolyam tudástípusa: a terv nyelv-mezőjéből és a cím/cél kulcsszavaiból (kóddal, AI-hívás nélkül)."""
    if c.get("tudastipus") in SULY:   # kézzel írt tanterv megadhatja
        return c["tudastipus"]
    if (c.get("terv") or {}).get("nyelv"):
        return "nyelv"
    szoveg = f'{c.get("cim", "")} {c.get("cel", "")}'.lower()
    for tip, minta in KULCSSZAVAK.items():
        if re.search(minta, szoveg):
            return tip
    return "fogalom"


def szint_kod(szint: str) -> str:
    s = (szint or "").lower()
    if "haladó" in s or "profi" in s:
        return "halado"
    if "alapok megvannak" in s or "közép" in s:
        return "kozep"
    return "kezdo"


# ----------------------------------------------------------------------------------------- típuskeverék
# az egyes tudástípusok alap-súlyai a LEGYÁRTHATÓ gyakorlat-típusokra
SULY = {
    "nyelv":     {"teszt": 1, "ird": 2, "parosit": 1, "rendez": 2, "kitolt": 2, "igazhamis": .5, "hibakereso": 1, "hallgat": 2, "mondd": 1.5, "kakukk": .5},
    "fogalom":   {"teszt": 1.5, "parosit": 2, "igazhamis": 2, "kitolt": 1, "rendez": 1, "ird": 1, "hibakereso": .5, "kakukk": 1.5, "szituacio": .5},
    "eljaras":   {"kitolt": 2, "rendez": 2, "hibakereso": 1, "javit": 2, "teszt": 1, "ird": 2, "igazhamis": .5},
    "keszseg":   {"teszt": 1, "szituacio": 2, "rendez": 2, "javit": 1, "igazhamis": 1, "kitolt": 1, "parosit": 1, "ird": .5},
    "strategia": {"teszt": 1.5, "szituacio": 1.5, "javit": 1, "rendez": 1, "igazhamis": 1, "kakukk": .5},
    "onismeret": {"teszt": 1, "szituacio": 3.5, "naplo": 1.5, "ird": .6, "igazhamis": 1, "parosit": 1, "kakukk": .7},
}
SZINT_SZORZO = {   # kezdőnek több felismerés (vezetett), haladónak több felidézés/alkalmazás
    "kezdo":  {"parosit": 1.3, "igazhamis": 1.3, "teszt": 1.2, "kakukk": 1.2, "ird": .6, "hibakereso": .6, "javit": .7},
    "kozep":  {},
    "halado": {"ird": 1.4, "hibakereso": 1.4, "javit": 1.4, "szituacio": 1.2, "rendez": 1.3, "kitolt": 1.2, "igazhamis": .6, "parosit": .6},
}
ALAK = {"teszt": "teszt", "ird": "ird", "parosit": "parosit", "rendez": "rendez", "igazhamis": "igazhamis", "kitolt": "kitolt",
        "hibakereso": "hibakereso", "hallgat": "hallgat", "mondd": "mondd", "tabla": "tabla", "javit": "javit", "szituacio": "szituacio", "kakukk": "kakukk", "naplo": "naplo"}
VAZ = {
    "nyelv": "Bevezető: 3-5 mintamondat jelentéssel, kiejtési/használati tippel. A gyakorlatok íve: felismerés → átalakítás/kitöltés → saját mondat. Használj valós helyzeteket (étterem, bemutatkozás…).",
    "fogalom": "Bevezető: induljon egy rövid történettel vagy ok-okozati példával, és abból jöjjön a fogalom. A gyakorlatok íve: besorolás/párosítás → összekapcsolás → igaz/hamis és mérlegelés.",
    "eljaras": "Bevezető: egy KIDOLGOZOTT példa lépésről lépésre. A gyakorlatok íve: hiányos példa (kitöltés, lépéssorrend) → hibás megoldás megkeresése → önálló, új adatokkal.",
    "keszseg": "Bevezető: a cél és a kulcslépések egy konkrét helyzetben. A gyakorlatok íve: helyzetfeladatok („mit tennél?”, a legjobb döntés) → lépések sorrendje → gyakori hibák felismerése. A végén adj egy kis valós-életbeli kihívást a magyarázatban.",
    "strategia": "Bevezető: egy minta vagy elv, ábrával. A gyakorlatok íve: állás/minta felismerése → a legjobb lépés kiválasztása → a hiba megtalálása.",
    "onismeret": "Bevezető: egy ismerős, hétköznapi helyzet. A gyakorlatok íve: a helyzet felismerése → szituáció-választás („mit tennél?”, képregényszerűen: egy szereplő mond valamit, a döntésnek következménye van) → napló (a tanuló a SAJÁT életéből ír, nincs jó vagy rossz válasz). A lecke végére adj „minifeladat”-ot a mai napra.",
}


def _kerekit(sulyok: dict[str, float], db: int) -> dict[str, int]:
    """A súlyokból pontosan db gyakorlat (legnagyobb maradék módszer), minden szereplő típusból legalább 1, ha belefér."""
    osszeg = sum(sulyok.values()) or 1
    nyers = {k: db * v / osszeg for k, v in sulyok.items()}
    ki = {k: int(x) for k, x in nyers.items()}
    marad = sorted(nyers, key=lambda k: nyers[k] - ki[k], reverse=True)
    for k in marad[: db - sum(ki.values())]:
        ki[k] += 1
    return {k: v for k, v in ki.items() if v > 0}


def keverek(c: dict, db: int, en: bool, sakk: bool = False) -> dict[str, int]:
    tip = tudastipus(c)
    suly = dict(SULY[tip])
    if isinstance(c.get("suly"), dict) and c["suly"]:   # kézzel írt tanterv saját keveréke
        suly = {k: float(v) for k, v in c["suly"].items() if k in ALAK and isinstance(v, (int, float)) and v > 0} or suly
    if tip == "nyelv" and not en:
        suly.pop("hallgat", None)
        suly.pop("mondd", None)
    if tip == "strategia" and sakk:
        suly = {"tabla": 5, "teszt": 1, "szituacio": 1, "igazhamis": 1, "javit": .5}
    sz = SZINT_SZORZO[szint_kod(c.get("szint", ""))]
    suly = {k: v * sz.get(k, 1) for k, v in suly.items()}
    return _kerekit(suly, db)


def recept_szoveg(c: dict, idx: int, db: int, en: bool, vannak_gyenge: bool) -> str:
    """A leckepromptba kerülő szakasz: lecke-ív, pontos típuskeverék, szintfüggő vezetés, meglepetés-gyakorlat."""
    tip = tudastipus(c)
    sakk = tip == "strategia" and "sakk" in f'{c.get("cim", "")} {c.get("cel", "")}'.lower()
    kev = keverek(c, db, en, sakk)
    sk = szint_kod(c.get("szint", ""))
    sor = [f"LECKE-RECEPT ({TUDASTIPUS_NEV[tip]}): {VAZ[tip]}",
           "Pontos gyakorlat-keverék (a sorrend legyen könnyűtől nehezebbig, a típusokat keverd, ne csoportosítsd őket): "
           + ", ".join(f"{v}× {ALAK[k]}" for k, v in sorted(kev.items(), key=lambda x: -x[1])) + "."]
    if sk == "kezdo":
        sor.append("Szint: kezdő – adj vezetést: a bevezetőben minden új fogalomhoz egy konkrét példa, az első gyakorlatok legyenek könnyű, magabiztosságot építő felismerések.")
    elif sk == "halado":
        sor.append("Szint: haladó – a bevezető legyen rövid és sűrű (legfeljebb ~80 szó), a gyakorlatok alkalmazások, vegyes helyzetek és hibakeresések; kevés segítség.")
    else:
        sor.append("Szint: alapok megvannak – rövid felfrissítés a bevezetőben, utána fokozatosan nehezedő alkalmazások.")
    if vannak_gyenge:
        sor.append("A gyengén ismert elemeket legalább 2 gyakorlatban hozd vissza, de MÁS fajta kérdéssel/típussal, mint ahogy korábban szerepeltek (ugyanaz a tudás, új formában).")
    if idx % 5 == 4:   # minden 5. lecke: meglepetés
        sor.append("MEGLEPETÉS ebben a leckében: legyen benne egy váratlan, játékos gyakorlat (pl. egy kakukk – „Melyik NEM illik a sorba?” –, vagy egy gyors „igaz vagy hamis” kör hibás állításokkal), hogy ne legyen egyforma a lecke.")
    return "\n".join(sor)


# ----------------------------------------------------------------------------------------- mérés
def valtozatossag(gyakorlatok: list[dict]) -> dict:
    """Egy tanfolyam gyakorlatainak változatossága: típusonkénti darabszám, hány különböző típus, legnagyobb arány, 0–100 pont (normált entrópia)."""
    db: dict[str, int] = {}
    for g in gyakorlatok:
        t = g.get("tipus")
        if t:
            db[t] = db.get(t, 0) + 1
    n = sum(db.values())
    if not n:
        return {"n": 0, "tipusok": {}, "kulonbozo": 0, "max_arany": 0, "pont": 0}
    h = -sum((v / n) * math.log(v / n) for v in db.values())
    return {"n": n, "tipusok": db, "kulonbozo": len(db), "max_arany": round(100 * max(db.values()) / n),
            "pont": min(100, round(100 * h / math.log(8)))}
