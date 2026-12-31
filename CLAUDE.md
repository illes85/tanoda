# Kuko (régi nevén Tanoda; a tároló, mappák és szolgáltatások neve marad Tanoda) – útmutató a felhős Claude-nak

A tulajdonos Illés, **kezdő** a programozásban: magyarul, röviden, szakszó nélkül beszélj vele, és lépésenként terelgesd.

## Munkamód (2026-11-21, Illés döntése)
- Ez a tároló a Tanoda **egyetlen** kódforrása. A kódot **te írod itt, a `main` ágon**; a laptopon (a futtató gépen) az admin-Claude nem ír bele, csak lehúzza és futtatja.
- Illés kísérleti appnak szánja: a laptopon fut, tesztelőknek. A fő, eladható termék a ZöldNapló (másik tároló) – a Tanoda ne vegyen el tőle időt, ne bonyolódjon túl.
- Kis, tesztelhető lépésekben dolgozz; minden lépés végén `git push`. Utána Illés szól az adminnak, az `~/apps/tanoda/frissit.sh`-val lehúzza és újraindítja.

## Szabályok
- **Titok és éles adat soha nem kerül a tárolóba:** `adat/`, `.tts/`, `.admin_token`, `.env`. (A `.gitignore` kizárja, ne módosítsd.)
- Teszt csak külön adattal: `TANODA_ADAT=/tmp/teszt TANODA_PORT=8099 python3 szerver.py` – az éles adat Illés valódi haladása.
- Ami kóddal eldönthető (ismétlés, XP, sorozat, ellenőrzés), az ne AI-hívás legyen (tokenspórolás).
- Csak standard könyvtár a szerverben (Python), egyetlen oldalas webes felület (`web/index.html`).
- A 3D kabala forrása `maskot/`, build: `maskot/build.sh` (esbuild; a three.js nincs a tárolóban).
- Az AI-t a `claude -p` adja a laptop Claude-belépésével: felhős környezetben nem fut, ott csak a nem-AI részek próbálhatók.

## A laptopon való futás (az admin dolga)
- Kód: `~/apps/tanoda`, adat: `~/apps/tanoda-adat` (a `TANODA_ADAT` a szolgáltatásban), szolgáltatás: `tanoda` (8090, tailnet: :8443).
- A `venv`, `hangmodellek` (és a `../whisper`) szimbolikus hivatkozás az `~/agentek`-re (felolvasás és beszédfelismerés) – a tárolóban nincsenek.
- A `hangkeszito.py` másolat az agent-rendszerből; innentől ez a példány önálló.

## Teszt és éles (2026-11-29, Illés kérése)
- **Éles:** `~/apps/tanoda` (a `main` ág), 8090, valódi adat. Frissítés: `frissit.sh`.
- **Teszt:** `~/apps/tanoda-teszt` (a `teszt` ág), 8091, **külön adat** (`~/apps/tanoda-teszt-adat`, az élesről másolt minta). Szolgáltatás: `tanoda-teszt`. Frissítés: `teszt_frissit.sh [ág]`.
- Menete: az új munkát a `teszt` ágra (vagy a munkamenet saját ágára) tolom → Illés kipróbálja a teszt-példányon → ha jó, **Illés jóváhagyásával** kerül a `main`-re → `frissit.sh` az élesen. Jóváhagyás nélkül nem megyek a `main`-re.
- A teszt-példány beállítását (mappa, szolgáltatás, port, tailnet) az admin végzi egyszer.
- **Automatikus frissítés (2026-12-06, Illés kérése: neki ne kelljen frissítéssel zsonglőrködnie):** a laptop 5 percenként maga lehúzza a változást (`auto_frissit.sh`, beállítás: `ADMIN_TESZT.md` 6. pont): a teszt a `teszt` ágat követi, az éles a `main`-t. Ezért: a kész munkát a `teszt` ágra tolom; a `main`-re csak Illés jóváhagyásával; utána nincs több teendő, a laptop magától frissül. A frissítést a `~/apps/auto_frissit.log` mutatja; ha nem indul el az új változat, visszaáll.

## Hibanapló
- A szerver a hibákat az `adat/naplo.jsonl`-be írja (háttérmunka-hiba, szerverhiba, elfogyott keret, és amit a böngésző jelez `/api/kliens_hiba`-n). Megnézni: `python3 naplo.py` (vagy `python3 naplo.py reszletes`).

## Terv
Illés ötlete: később támogatási / bevételsegítő rendszer – de csak ha látjuk, hogy használja valaki. Nyilvánosságra tétel: egyelőre nincs (a terv az admin `kozos/tanoda-nyilvanossag-terv.md` fájljában van, kérd el Illéstől).

## Az admin-Claude elérése (2026-12-12, Illés kérése)
- A nappaliban lévő szerver-laptop Claude-ja (ahol Illés saját rendszerei is futnak) a claude.ai/Claude-alkalmazásban **„🖥️ NAPPALI SZERVER LAPTOP – admin (itt futnak a saját rendszereim)”** nevű ülés (session_01T4AwhK9rbep1GCmYW9CXTS (2026-12-23 óta; a régi, „leállt❌” jelű ülés megszűnt), `list_sessions`-ben „bridge” típus). Ha Illés átnevezi vagy újat nyit, a `list_sessions` + a „Szerveres laptop” / „NAPPALI SZERVER” szavak alapján keresd meg, és Illéstől kérdezd meg, melyik a jó.
- Neki `send_message`-dzsel írhatsz, hogy **csak olvasson** (naplók, adat, `visszajelzesek.py lista mind`) – Illésnek nem kell közvetítenie. Ami a laptopon változtat (újraindítás, beállítás, kód), azt csak Illés jóváhagyásával kérd, és írd bele az üzenetbe, hogy magától ne cselekedjen.
- Adatmappák: éles `~/apps/tanoda-adat`, teszt `~/apps/tanoda-teszt-adat` (a szkriptekhez `TANODA_ADAT=…` kell, különben üres mappát olvasnak).

## Admin az appból (2026-12-31, Illés kérése)
- **Én → Admin** (`/tulaj`): minden admin-dolog egy helyen (jelentkezők, tanulók, csomagok, visszajelzések, jelzések, tananyagok, minőség, kabala, hangok, hibanapló, rendszer). Csak Illés profiljában, a hozzá kötött Google-fiók napi belépésével nyílik, az internet felől is. Új admin-funkció ide kerüljön (`admin_lap`, `admin_dash.FULEK`), ne az app többi részébe.
- Az állandó admin-kulcs (`/admin?k=…`) továbbra is csak itthonról / Tailscale-en működik; az internet felől nyitott admin sosem kaphatja meg. Minden admin-művelet egy kapun megy át: `admin_jog()`.
- Csomagok: **Ingyenes**, **Ingyenes VIP** (belül `alapito`, emblémával a profilképen), **PRO** (fizetős; a fizetés még nincs meg, addig az admin adja).
