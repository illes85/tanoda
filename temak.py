"""Kuko – témajavaslatok új tanfolyam előtt: mit érdemes tanulni ezután. Teljesen kódból, AI-hívás nélkül (ingyen).
Alapja: (1) amit a tanuló eddig tanult és hogyan ment, (2) pár koppintós válasz (érdeklődés, cél, idő),
(3) a legnépszerűbb tanulási témák gyűjtött listája (2026-12-18-i kutatás: magyar és nyugati top 10). Csak standard könyvtár."""
from __future__ import annotations

import re

ERDEK = {"nyelv": ("🗣️", "Nyelvek"), "digit": ("💻", "Számítógép és AI"), "munka": ("💼", "Munka, karrier"), "penz": ("💰", "Pénzügyek"),
         "ember": ("🤝", "Emberi kapcsolatok"), "elet": ("🌿", "Egészség, életmód"), "alkotas": ("🎨", "Alkotás, zene"), "fejtoro": ("♟️", "Logika, tudomány")}
CEL = {"munka": "Munkához", "vizsga": "Vizsgához", "utazas": "Utazáshoz", "minden": "A mindennapokhoz", "kedv": "A magam örömére"}
IDO = (5, 10, 15, 20)

# id: (jel, cím, kész cél-szöveg, érdeklődések, mire jó, népszerűség 0-10, rokon témák, felismerés a tanfolyam címéből)
TEMAK = {
    "angolvizsga": ("🎓", "Angol nyelvvizsga-felkészítő", "Felkészülni a középfokú angol nyelvvizsgára: olvasás, hallás, írás és beszéd, vizsgafeladatokkal.", "nyelv munka", "vizsga munka", 8, "uzletiangol angol", r"(nyelvvizsg|ielts|toefl).*|angol.*vizsg"),
    "uzletiangol": ("📧", "Angol a munkában", "Magabiztosan írni e-mailt, részt venni megbeszélésen és telefonálni angolul.", "nyelv munka", "munka", 7, "angolvizsga targyalas prezi", r"üzleti angol|angol.*(munk|üzlet|e-?mail)"),
    "angol": ("🇬🇧", "Angol társalgás", "Mindennapi helyzetekben, külföldiekkel folyékonyan elbeszélgetni angolul.", "nyelv", "munka utazas minden", 10, "uzletiangol angolvizsga spanyol nemet", r"angol|english"),
    "nemet": ("🇩🇪", "Német alapok", "Bemutatkozni, ügyet intézni és egyszerű beszélgetést folytatni németül.", "nyelv", "munka utazas", 9, "angol nemetmunka", r"német|deutsch"),
    "nemetmunka": ("🧰", "Német a külföldi munkához", "Németül boldogulni állásinterjún, munkahelyen és hivatalban.", "nyelv munka", "munka", 6, "nemet oneletrajz", r"német.*(munk|állás)"),
    "spanyol": ("🇪🇸", "Spanyol alapok", "Spanyolul rendelni, útbaigazítást kérni és ismerkedni.", "nyelv", "utazas kedv", 7, "olasz francia", r"spanyol"),
    "olasz": ("🇮🇹", "Olasz utazóknak", "Étteremben, szálláson és az utcán olaszul boldogulni egy nyaraláson.", "nyelv", "utazas kedv", 7, "spanyol francia fozes", r"olasz"),
    "francia": ("🇫🇷", "Francia alapok", "Udvariasan megszólalni és egyszerű helyzetekben boldogulni franciául.", "nyelv", "utazas kedv", 5, "spanyol olasz", r"francia"),
    "ai": ("✨", "AI a mindennapokban", "Okosan és biztonságosan használni a ChatGPT-hez és Claude-hoz hasonló segítőket: jó kérések, ellenőrzés, időspórolás.", "digit munka", "munka minden", 10, "excel python kiber", r"\bai\b|mesterséges|chatgpt|claude|prompt"),
    "excel": ("🧮", "Excel a gyakorlatban", "Táblázatot építeni, a fontos függvényeket használni, adatot rendezni és kimutatást készíteni.", "digit munka", "munka minden", 9, "adat ai penz", r"excel|táblázat"),
    "adat": ("📊", "Adatelemzés alapjai", "Adatokból kérdéseket megválaszolni: tisztítás, átlagok, grafikonok, félrevezető számok felismerése.", "digit munka fejtoro", "munka", 6, "excel python", r"adatelemz|adattudom|statiszt|power ?bi|\bsql\b"),
    "python": ("🐍", "Programozás Pythonnal", "Megérteni a programozás alapjait, és kis, hasznos programokat írni Pythonban.", "digit fejtoro", "munka kedv", 8, "adat ai", r"python|programoz|javascript|kódol"),
    "kiber": ("🔐", "Biztonság az interneten", "Felismerni a csalásokat, jó jelszavakat használni és megvédeni az adataimat, pénzemet.", "digit", "minden", 6, "ai penz", r"kiber|adathal|internetes biztons|biztonság az int"),
    "penz": ("💰", "Személyes pénzügyek", "Átlátni a saját pénzügyeimet, tartalékot építeni és elkerülni a drága hiteleket.", "penz", "minden", 9, "befektetes vallalkozas excel", r"pénzügy|költségvet|megtakar"),
    "befektetes": ("📈", "Befektetés érthetően", "Megérteni a kamat, kockázat és infláció szerepét, az állampapír, a kötvény, a részvény és az alapok működését. Általános ismeretek, nem személyes tanácsadás.", "penz fejtoro", "minden", 7, "penz konyveles", r"befektet|tőzsde|részvény"),
    "vallalkozas": ("🚀", "Vállalkozás indítása", "Végiggondolni egy vállalkozási ötletet: kinek segít, mennyibe kerül, hogyan szerez vevőt.", "penz munka", "munka", 7, "marketing konyveles targyalas", r"vállalkoz|startup"),
    "marketing": ("📣", "Online marketing alapok", "Megtalálni a vevőimet, jó hirdetést és bejegyzést írni, és mérni, mi működik.", "munka digit", "munka", 6, "vallalkozas foto ai", r"marketing|hirdetés|közösségi média"),
    "konyveles": ("🧾", "Könyvelési alapfogalmak", "Érteni a bevétel, költség, eredmény, mérleg és számlázás alapjait.", "penz munka", "munka vizsga", 5, "penz excel vallalkozas", r"könyvel|számvitel"),
    "projekt": ("🗂️", "Projektmenedzsment alapok", "Egy feladatot célra, lépésekre, határidőre és felelősökre bontani, és végigvinni.", "munka", "munka", 7, "vezetes ido excel", r"projekt"),
    "vezetes": ("🧑‍💼", "Kezdő vezetőknek", "Feladatot kiadni, visszajelzést adni és csapatot motiválni emberi módon.", "munka ember", "munka", 6, "onismeret projekt targyalas", r"vezető|vezetés|leadership|menedzs"),
    "oneletrajz": ("📄", "Álláskeresés: önéletrajz és interjú", "Jó önéletrajzot írni, és felkészülten válaszolni az állásinterjú gyakori kérdéseire.", "munka", "munka", 6, "prezi uzletiangol targyalas", r"önéletrajz|állásinterj|álláskeres"),
    "prezi": ("🎤", "Magabiztos előadás", "Felépíteni és izgulás ellenére is érthetően elmondani egy előadást.", "munka ember", "munka vizsga", 6, "targyalas onismeret", r"előadás|prezentáci|nyilvános beszéd|retorik"),
    "targyalas": ("🤝", "Tárgyalás és meggyőzés", "Felkészülni egy tárgyalásra, jól érvelni, és olyan megállapodást kötni, ami mindkét félnek jó.", "munka ember penz", "munka minden", 6, "onismeret prezi vezetes", r"tárgyal|meggyőz|alku"),
    "onismeret": ("🧭", "Önismeret, kommunikáció, stresszkezelés", "Jobban érteni magam, nyugodtabban kezelni a stresszt, és tisztelettel, érthetően kommunikálni.", "ember elet", "minden", 7, "ido szokas targyalas", r"önismeret|kommunikác|stressz|érzelm|asszertív|önbizal|soft ?skill"),
    "ido": ("⏳", "Időbeosztás és fókusz", "Eldönteni, mi a fontos, és elterelődés nélkül végigvinni a napi teendőimet.", "munka elet", "munka minden", 6, "szokas projekt", r"időgazd|időbeoszt|produktiv|fókusz|halogat"),
    "szokas": ("🌱", "Jó szokások felépítése", "Kis lépésekben új szokást kialakítani, és megtartani akkor is, ha elfogy a lendület.", "elet ember", "minden", 6, "alvas ido onismeret", r"szokás|motiváci"),
    "alvas": ("🌙", "Jobb alvás", "Megérteni, mitől pihentető az alvás, és kialakítani egy jó esti rutint.", "elet", "minden", 5, "szokas mozgas onismeret", r"alvás"),
    "mozgas": ("🏃", "Mozgás és életmód kezdőknek", "Biztonságosan elkezdeni a rendszeres mozgást, és érteni a pihenés, terhelés alapjait.", "elet", "minden kedv", 7, "taplalkozas alvas szokas", r"fitn|edzés|mozgás|életmód|futás|jóga"),
    "taplalkozas": ("🥗", "Táplálkozás józan ésszel", "Eligazodni a tápanyagok, címkék és tévhitek között, és kiegyensúlyozottan étkezni.", "elet", "minden", 6, "fozes mozgas", r"táplálk|étkez|diéta"),
    "gyerek": ("🧒", "Gyereknevelés: tanulás játékosan", "Segíteni a gyerekemnek a tanulásban veszekedés nélkül: figyelem, dicséret, napirend.", "ember", "minden", 6, "onismeret tanulas", r"gyerek|nevelés|szülő"),
    "tanulas": ("🧠", "Hogyan tanuljak hatékonyan", "Jegyzetelni, ismételni és vizsgára készülni úgy, hogy meg is maradjon.", "fejtoro ember", "vizsga minden", 6, "ido memoria", r"tanulásmód|tanuljak|tanulási"),
    "memoria": ("🧩", "Memóriafejlesztés", "Neveket, számokat és listákat megjegyezni bevált emlékezettechnikákkal.", "fejtoro elet", "vizsga kedv", 5, "tanulas sakk", r"memóri|emlékezet"),
    "fozes": ("🍳", "Főzés alapjai", "Megérteni a legfontosabb főzési technikákat, és recept nélkül is összeütni egy jó vacsorát.", "alkotas elet", "minden kedv", 9, "taplalkozas olasz", r"főz|sütés|szakács|konyha"),
    "zene": ("🎼", "Kottaolvasás és zeneelmélet", "Kottát olvasni, ritmust számolni és érteni, miből épül fel egy dal.", "alkotas", "kedv", 6, "gitar", r"kotta|zeneelm|zongor|szolfézs"),
    "gitar": ("🎸", "Gitár kezdőknek", "Megtanulni az alapakkordokat, a váltásokat és pár dal kíséretét.", "alkotas", "kedv", 6, "zene", r"gitár"),
    "foto": ("📷", "Fotózás telefonnal is", "Jobb képeket készíteni: fény, komponálás, élesség és egyszerű utómunka.", "alkotas", "kedv utazas", 6, "rajz marketing", r"fotó|fényképez"),
    "rajz": ("✏️", "Rajzolás alapjai", "Megfigyelni és lerajzolni a formákat, arányokat, fényt és árnyékot.", "alkotas", "kedv", 6, "foto", r"rajz|festés|illusztr|akvarell"),
    "sakk": ("♟️", "Sakk kezdőknek", "Magabiztosan végigjátszani egy partit: szabályok, megnyitási elvek, egyszerű taktikák.", "fejtoro", "kedv", 6, "logika memoria", r"sakk"),
    "logika": ("🔎", "Logikus gondolkodás", "Felismerni a hibás érveléseket és a félrevezető állításokat, és jobb döntést hozni.", "fejtoro ember", "minden munka", 5, "sakk adat tanulas", r"logik|kritikus gondolk|érvelés"),
    "tortenelem": ("🏛️", "Magyar történelem érdekesen", "Összefüggéseiben átlátni a magyar történelem fordulópontjait.", "fejtoro", "vizsga kedv", 5, "vilag", r"történel"),
    "vilag": ("🔭", "Csillagászat mindenkinek", "Eligazodni az égbolton, és érteni a bolygók, csillagok és galaxisok világát.", "fejtoro", "kedv", 5, "tortenelem logika", r"csillagász|univerzum|űrkutat"),
}
_MINTA = {k: re.compile(v[7]) for k, v in TEMAK.items()}


def tema_id(cim: str) -> str:
    """Melyik ismert témának felel meg egy tanfolyam címe ("" = egyiknek sem)."""
    s = (cim or "").lower()
    if re.search(r"német.*(munk|állás)", s):
        return "nemetmunka"
    return next((k for k, m in _MINTA.items() if m.search(s)), "")


def rovid(cim: str) -> str:
    """Hosszú, felsorolós tanfolyamcímből az első rész, hogy az indoklás egy-két sor legyen."""
    r = re.split(r"[,:(]", cim)[0].strip()
    return r if len(cim) > 28 and len(r) > 3 else cim


def valasz_tisztit(v: dict | None) -> dict:
    v = v if isinstance(v, dict) else {}
    e = v.get("erdek") if isinstance(v.get("erdek"), list) else []
    perc = v.get("perc") if v.get("perc") in IDO and not isinstance(v.get("perc"), bool) else 0
    return {"erdek": [x for x in ERDEK if x in e], "cel": v.get("cel") if isinstance(v.get("cel"), str) and v.get("cel") in CEL else "", "perc": perc}


def _halad(c: dict, leckeszam: int) -> tuple[int, float, float]:
    """(kész leckék, haladás 0-1, átlagos eredmény 0-1; -1 = nincs adat)"""
    kesz = [v for v in (c.get("leckek") or {}).values() if isinstance(v, dict) and v.get("kesz")]
    er = [min(1.0, e["helyes"] / e["osszes"]) for e in (v.get("legjobb") or v.get("eredmeny") or {} for v in kesz) if e.get("osszes")]
    return len(kesz), len(kesz) / leckeszam if leckeszam else 0.0, sum(er) / len(er) if er else -1.0


def javaslatok(celok: list[dict], leckeszamok: dict[str, int], katalogus: list[dict], valasz: dict | None = None, max_db: int = 12, uj_mehet: bool = True) -> list[dict]:
    """Rangsorolt javaslatok: {tip: folytat|kesz|uj, …, miert}. celok = a tanuló tanfolyamai."""
    v = valasz_tisztit(valasz)
    ki, megvan, rokon = [], set(), {}
    for c in celok:
        t = tema_id(c.get("cim", ""))
        megvan.add(t)
        db, arany, atlag = _halad(c, leckeszamok.get(c["id"], 0))
        if arany >= 1 and db:   # végigvitte: a saját ösvényét hosszabbíthatja tovább
            szo = "Végigvitted, és nagyon jól ment. Kérhetsz egy nehezebb szakaszt." if atlag >= .8 else "Végigvitted. Egy új szakasz megerősíti, ami még bizonytalan." if 0 <= atlag < .6 else "Végigvitted. Kérhetsz hozzá új szakaszt."
            ki.append({"tip": "folytat", "cid": c["id"], "jel": c.get("emoji", "📘"), "cim": c.get("cim", ""), "miert": szo, "pont": 40})
        for r in (TEMAK[t][6].split() if t else []):
            p = 5.0 if db >= 3 and atlag >= .75 else 3.0 if db >= 1 else 1.5
            if p > rokon.get(r, (0, "", 0))[0]:
                rokon[r] = (p, c.get("cim", ""), atlag if db >= 3 else -1)
    kat = {}
    for x in katalogus:
        t = tema_id(x.get("cim", ""))
        if t and not x.get("felveve"):
            kat.setdefault(t, x)
    for i, (k, (jel, cim, cel, erd, mire, nep, _r, _m)) in enumerate(TEMAK.items()):
        if k in megvan:
            continue
        kozos = [e for e in v["erdek"] if e in erd.split()]
        jo_cel = bool(v["cel"]) and v["cel"] in mire.split()
        pont = nep * .35 + (6 if kozos else 0) + (1 if len(kozos) > 1 else 0) + (4 if jo_cel else 0) + rokon.get(k, (0,))[0] + (1.5 if k in kat else 0) + (30 if k in kat and not uj_mehet else 0) - i * .001
        if k in rokon and rokon[k][2] >= .75:
            miert = f"Jól megy neked: {rovid(rokon[k][1])}. Ez jól kiegészíti."
        elif k in rokon and rokon[k][0] >= 3:
            miert = f"Jól illik ahhoz, amit már tanulsz: {rovid(rokon[k][1])}."
        elif kozos or jo_cel:
            miert = "Ezt jelölted: " + " · ".join([ERDEK[e][1] for e in kozos] + ([CEL[v["cel"]]] if jo_cel else [])) + "."
        else:
            miert = ("Népszerű. " if nep >= 8 else "") + cel.split(":")[0].split(". ")[0].rstrip(".") + "."
        s = {"tip": "uj", "tema": k, "jel": jel, "cim": cim, "cel": cel, "miert": miert, "pont": pont}
        if k in kat:
            x = kat[k]
            s.update(tip="kesz", kid=x["kid"], cim=x["cim"], jel=x.get("emoji") or jel, lecke=x.get("lecke_ossz", 0), perc=x.get("perc", 10))
        ki.append(s)
    ki.sort(key=lambda x: -x["pont"])
    # változatosság: az első hármasban ne legyen kettőnél több azonos fajta, ha nem csak egy dolog érdekli
    if len(v["erdek"]) != 1:
        elso, tobbi, db = [], [], {}
        for x in ki:
            f = TEMAK[x["tema"]][3].split()[0] if x.get("tema") else "folytat"
            if len(elso) < 6 and db.get(f, 0) < 2:
                elso.append(x)
                db[f] = db.get(f, 0) + 1
            else:
                tobbi.append(x)
        ki = elso + tobbi
    return [{a: b for a, b in x.items() if a != "pont"} for x in ki[:max_db]]


def kerdesek() -> dict:
    return {"erdek": [{"id": k, "jel": a, "nev": b} for k, (a, b) in ERDEK.items()], "cel": [{"id": k, "nev": b} for k, b in CEL.items()], "perc": list(IDO)}
