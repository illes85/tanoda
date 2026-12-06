# Tanoda – teendők és ötletek (későbbre)

## 1. Nehézség-visszajelzés felhasználása (adatgyűjtés után)
- **Állapot:** a lecke végén a tanuló „Túl könnyű / Pont jó / Túl nehéz" gombbal jelez; a szerver a lecke adataiba (`leckek[idx].nehezseg` = `konnyu` | `jo` | `nehez`) és a hibanaplóba (`naplo.jsonl`, esemény: `nehezseg`) menti. Még semmit nem állít automatikusan.
- **Mikor érdemes elővenni:** ha összegyűlt legalább pár tucat jelzés (több tanulótól, több tanfolyamról).
- **Lehetséges lépések:** (a) összesítés az admin-dashboardon tanfolyamonként; (b) a következő lecke generálásánál nehézségi útmutatás a promptba (pl. „az utolsó 3 lecke túl könnyű volt → emelj a szinten"); (c) kóddal, AI nélkül: két egymás utáni „túl könnyű/nehéz" után javaslat a tanfolyam szintjének módosítására.
- A beosztás és az ellenőrzés maradjon kóddal (tokenspórolás).

## 2. Hanganyag előre legyártása (nincs néma fennakadás)
- **Probléma:** a felolvasás a lecke megnyitásakor készül (`/api/tts`), így az elején szünet van; a tesztelők szerint az elején ráadásul sok az olvasnivaló.
- **Ötlet:** amikor a laptopnak van szabad kapacitása, a következő lecke(-ék) hanganyagát is a háttérben legyártja, ahogy most a következő lecke szövegét (`lecke_kesz` végén `munka_indit("lecke", …)`). A hang cache-ben (`.tts/`) már a lecke megnyitása előtt ott lehet.
- **Mélyebben átgondolandó:** mennyi hely/idő kell (piper, nyelvenként); mikor „van kapacitás" (nincs más háttérmunka, nem vendég-keret terhére); mennyi szöveget kell a lecke elején elolvasni (rövidebb bevezető, hangos bevezetés, fokozatos felfedés).

## 3. Természetesebb hangok (2026-12-06)
- **Állapot:** a `hangminta.py` (laptopon futtatandó) ugyanazokat a mondatokat leolvassa a mostani Piper-hangokkal (alap és kísérleti „tagabb hangsáv" beállításokkal) és Kokoróval (angol, modern). Az eredmény a teszt-példányon a `/hangminta/` címen hallgatható végig. Útmutató a fájl elején.
- **Magyar:** a keresés alapján nincs új ingyenes magyar hang (a Kokoro és a Chatterbox nem tud magyarul) → a magyarnál marad a Piper (Anna / Berta / Imre), a „tagabb hangsáv" beállítással finomítva, ha tetszik a minta.
- **Kokoro kiegészítés:** csak akkor építsük be a Tanoda felolvasásába, ha a minták alapján tényleg jobb. Külön folyamatként hívjuk (mint a Piper-t), a szerver marad standard könyvtáras.
- **Kipróbálás hangszínváltozatra:** a `noise` / `noise_w` értékek adják a Piper hangmagasság- és ritmus-változatosságát; a `KISERLETI` szótár a `hangminta.py`-ban.

## 4. Hang-kísérlet a teszt-példányon (2026-12-06)
- A teszt-példányon (vagy `TANODA_HANGKISERLET=1`-gyel) minden lecke más hangot és „turbózást" (beszéd-hangulat) kap, a `HANG_KISERLET` listából (`szerver.py`); a hang neve után a `~hangulat` jelzi. A változat leckénként állandó.
- Minden második lecke végén 3 szempont szerint lehet értékelni (érthető / természetes / élénk, 1–3). Mentés: `adat/hangertekek.jsonl`; összesítő: `python3 hangertek.py [angol|magyar]`.
- Ha elég adat gyűlt (változatonként legalább ~10 értékelés): a nyertes változatok kerülnek alapértelmezettnek, a lista szűkül.
- **Kiértékelés időzítése:** 2026-12-13 (egy hét múlva) – `python3 hangertek.py` a teszt-adaton; döntés a nyertes hangokról. Ha addig kevés az értékelés, hosszabbítani vagy a változatok számát csökkenteni.

## 5. Mindig 1 lecke előre (2026-12-06) – KÉSZ a teszt ágon
- `elore_biztosit(cid)` (szerver.py): a sorban következő, még nem kész lecke mellett a rákövetkező is megíródik, a hangjával együtt (a hangot a `lecke_keszit` végén az `elorenderel` gyártja a gyorsítótárba). Egyszerre egy lecke készül, és mindig csak 1-gyel előrébb.
- Hívódik: lecke elkészülte után, lecke befejezése után, a leckelista megnyitásakor. Vendégnél a keret erejéig.
- **Webre tétel – nyitott döntés:** az AI-t (`claude -p`) és a hanggyártást (Piper/Kokoro) a laptop végzi. Ha a weben futó szerver nem a laptopon van (a Nethely FTP-s tárhely statikus oldalra jó, Pythont nem futtat), akkor az elkészült leckéket és a hangfájlokat is át kellene vinni a webes szerverre. Egyszerűbb: a szerver marad a laptopon, és biztonságos alagúton (pl. Tailscale Funnel / Cloudflare Tunnel) érhető el kívülről; így a hangok már ott vannak, ahol kiszolgálják őket. Döntés kell, mielőtt ezt megépítjük.
