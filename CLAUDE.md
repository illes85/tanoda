# Tanoda – útmutató a felhős Claude-nak

A tulajdonos Illés, **kezdő** a programozásban: magyarul, röviden, szakszó nélkül beszélj vele, és lépésenként terelgesd.

## Munkamód (2026-11-21, Illés döntése)
- Ez a tároló a Tanoda **egyetlen** kódforrása. A kódot **te írod itt, a `main` ágon**; a laptopon (a futtató gépen) az admin-Claude nem ír bele, csak lehúzza és futtatja.
- Illés kísérleti appnak szánja: a laptopon fut, tesztelőknek. A fő, eladható termék a ZöldNapló (másik tároló) – a Tanoda ne vegyen el tőle időt, ne bonyolódjon túl.
- Kis, tesztelhető lépésekben dolgozz; minden lépés végén `git push`. Utána Illés szól az adminnak, az `~/apps/tanoda/frissit.sh`-val lehúzza és újraindítja.

## Szabályok
- **Titok és éles adat soha nem kerül a tárolóba:** `adat/`, `.tts/`, `.admin_token`, `.env`. (A `.gitignore` kizárja, ne módosítsd.)
- Teszt csak külön adattal: `TANODA_ADAT=/tmp/teszt TANODA_PORT=8099 python szerver.py` – az éles adat Illés valódi haladása.
- Ami kóddal eldönthető (ismétlés, XP, sorozat, ellenőrzés), az ne AI-hívás legyen (tokenspórolás).
- Csak standard könyvtár a szerverben (Python), egyetlen oldalas webes felület (`web/index.html`).
- A 3D kabala forrása `maskot/`, build: `maskot/build.sh` (esbuild; a three.js nincs a tárolóban).
- Az AI-t a `claude -p` adja a laptop Claude-belépésével: felhős környezetben nem fut, ott csak a nem-AI részek próbálhatók.

## A laptopon való futás (az admin dolga)
- Kód: `~/apps/tanoda`, adat: `~/apps/tanoda-adat` (a `TANODA_ADAT` a szolgáltatásban), szolgáltatás: `tanoda` (8090, tailnet: :8443).
- A `venv`, `hangmodellek` (és a `../whisper`) szimbolikus hivatkozás az `~/agentek`-re (felolvasás és beszédfelismerés) – a tárolóban nincsenek.
- A `hangkeszito.py` másolat az agent-rendszerből; innentől ez a példány önálló.

## Terv
Illés ötlete: később támogatási / bevételsegítő rendszer – de csak ha látjuk, hogy használja valaki. Nyilvánosságra tétel: egyelőre nincs (a terv az admin `kozos/tanoda-nyilvanossag-terv.md` fájljában van, kérd el Illéstől).
