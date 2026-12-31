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

## 4. Hang-kísérlet a teszt-példányon (2026-12-06, átalakítva 2026-12-07 Illés kérésére)
- A teszt-példányon (vagy `TANODA_HANGKISERLET=1`-gyel) nyelvenként (magyar és angol külön) van egy **alaphang**: a legjobb átlagú hang, amelyre legalább `TANODA_HANG_MIN` (alap: 5) értékelés van (a legutóbbi 30 számít, így ha romlik, másik hang lehet az alap). Amíg nincs ilyen hang, a mostani alap marad (angol: Heart, magyar: Anna vidám). A meglévő `hangertekek.jsonl` adatai is beleszámítanak (a régi 1–3-as értékelés 1–5-re átszámolva).
- Leckénként (állandóan, az első kiosztáskor eltárolva: `adat/hangvaltozatok.json`, hogy az előre legyártott hang egyezzen) három fajta van: **próbahangos** (kb. a leckék 20%-a, `TANODA_HANG_PROBA`): másik hang, mindig értékelő kártyával; a legkevesebbet értékelt hangot próbálja; **alaphangos, kérdéssel** (az alaphangos leckék kb. 10%-a, `TANODA_HANG_ALAP_ERT`): hogy az alaphang minősítése megalapozott maradjon; **alaphangos kérdés nélkül** (a többi). Más leckék után nem jelenik meg az értékelő kártya.
- Az értékelő kártya: összbenyomás (1–5) + jó és zavaró tulajdonságok, nyelvenként. Mentés: `adat/hangertekek.jsonl` (a `mod` mező: alap_ert / proba); összesítő: `python3 hangertek.py [angol|magyar]`.
- Az aránykat és a minimumot a szolgáltatás környezeti változóival lehet állítani (a fenti nevek).
- **Kiértékelés:** 2026-12-13 – `python3 hangertek.py` a teszt-adaton; az alaphangot a rendszer magától frissíti az adatok alapján, de a hangok listáját (`HANG_KISERLET`) szűkíthetjük.

## 5. Mindig 1 lecke előre (2026-12-06) – KÉSZ a teszt ágon
- `elore_biztosit(cid)` (szerver.py): a sorban következő, még nem kész lecke mellett a rákövetkező is megíródik, a hangjával együtt (a hangot a `lecke_keszit` végén az `elorenderel` gyártja a gyorsítótárba). Egyszerre egy lecke készül, és mindig csak 1-gyel előrébb.
- Hívódik: lecke elkészülte után, lecke befejezése után, a leckelista megnyitásakor. Vendégnél a keret erejéig.
- **Webre tétel – nyitott döntés:** az AI-t (`claude -p`) és a hanggyártást (Piper/Kokoro) a laptop végzi. Ha a weben futó szerver nem a laptopon van (a Nethely FTP-s tárhely statikus oldalra jó, Pythont nem futtat), akkor az elkészült leckéket és a hangfájlokat is át kellene vinni a webes szerverre. Egyszerűbb: a szerver marad a laptopon, és biztonságos alagúton (pl. Tailscale Funnel / Cloudflare Tunnel) érhető el kívülről; így a hangok már ott vannak, ahol kiszolgálják őket. Döntés kell, mielőtt ezt megépítjük.

## 6. Nyilvánosságra tétel – állapot a terv (admin: kozos/tanoda-nyilvanossag-terv.md, 2026-11-16) szerint (2026-12-06)
A terv „az app egyfelhasználós, nyitott" kiindulása azóta elavult: van többprofilos belépés (opcionális PIN, sózott hash, aláírt süti, külön adatmappa profilonként, „illes" az admin profilja, vendég-keret).
**Kész (teszt ág):** meghívókód-kapu (`TANODA_MEGHIVO`) + próbálkozás-korlát; valódi kliens-IP alagút mögött; az admin-felület (`/admin`, `/api/admin/*`) alagúton át (Cloudflare / Funnel fejlécek) nem érhető el; mindig 1 lecke előre (a keretbe számít).
**Hiányzik a terv szerint:** jelszavas regisztráció (most profil + opcionális PIN); általános kérésszám-korlát és globális egyidejűség-korlát (a laptop 4 GB / 2 mag); szigorú CSP és biztonsági fejlécek (most csak nosniff); adatvédelmi tájékoztató + törlési lehetőség; üzemeltetés (figyelés, külső mentés).
**Illés döntése kell:** (1) elérési út: Cloudflare Tunnel (DNS-átvitel) / VPS / egyelőre Tailscale Funnel zárt próbára (csak *.ts.net név); (2) aldomain neve; (3) **AI-keret**: a vendégek ma Illés Claude Pro-előfizetésén (`claude -p`) generálnak – ez valószínűleg ellentétes a feltételekkel és elviszi a közös heti keretet → külön Anthropic API-kulcs költségkerettel, és/vagy előre elkészített bemutató tanfolyam; (4) regisztráció: meghívókóddal (ajánlott).

## 7. Google-fiókos belépés (Illés ötlete, 2026-12-06; megépítve 2026-12-30) – KÉSZ a teszt ágon
- A kódos belépés mellett „Belépés Google-fiókkal” a kapu-oldalon és a „Ki tanul?” oldalon; meglévő profil összekötése / leválasztása: Én → PIN és belépés.
- Kód: `google_be.py` (aláírás-ellenőrzés a Google nyilvános kulcsával, csak standard könyvtár; titkos kulcs és Google-szkript nem kell). Csak nevet és azonosítót kérünk, e-mail-címet nem; az azonosítónak is csak a lenyomatát tároljuk.
- Új Google-fiókosra ugyanaz a felvétel érvényes, mint másra (heti szabad helyek, különben a Jelentkezők oldalon jóváhagyás; nekik nem kell kódot küldeni).
- Az azonosító (Client ID, nem titok) a `google_be.py` `UGYFEL` értékében van (2026-12-30, Illés „Kuko” Google-projektje; `TANODA_GOOGLE_ID`-vel felülírható). A Google-nál beírt visszatérési címek: `https://kukoteszt.szilab.hu/google/vissza` és `https://kuko.szilab.hu/google/vissza`. A „Client secret”-re nincs szükség, ne kerüljön sehová.
- Az igazi Google-lal még nem volt kipróbálva végig (csak utánzattal): az első dolog Illés próbája a teszt oldalon.

## 8. Kész tanfolyamok katalógusa (2026-12-06)
- Az admin profil egy kész tanfolyam oldalán az „🔧 Admin: 📚 Katalógusba” gombbal sablonként elmenti (adat/katalogus/*.json, a saját haladás nélkül). Minden profil a főoldalon a „Kész tanfolyamok” alatt egy gombbal felveheti: **AI-hívás nélkül** (a leckék megvannak, a hang-gyorsítótár közös). Beleszámít a tanfolyam-korlátba (max_cel).
- Teendő Illésnek: a népszerű témákból (pl. angol alapok, Excel, sakk alapok) készíts egy-egy tanfolyamot, játszd/ellenőrizd át, aztán 📚.
- Az admin „🔧 Admin: összes lecke legyártása” gombbal a tanfolyam hiányzó leckéit sorban legyártja (kb. $0,1 / lecke, a te keretedből), előtte érdemes a katalógusba tenni.
- Kimarad: a katalógus törlése/szerkesztése felületről (egyelőre a fájl törlésével).

## 8. Rexi (dínókabala) végleges hangja – tervek (2026-12-12)
- **Állás:** a Piper-es (ffmpeg-szűrős) Rexi-hangokból a Pajkos (`imre~rexi_a`) és a Kis (`imre~rexi_b`) a kedvenc, de Illés szerint a további szűrős változatok (`rexi_e`–`rexi_l`, minta: `rexi_minta.py`) nem lettek jobbak → más hangmodell kell.
- **Terv:** felhős beszédgenerátor (OpenAI `gpt-4o-mini-tts`, kb. 1,5 cent/perc; stílusutasítással kérhető a „cuki rajzfilm-dínó"). Rexi mondatai fixek (~40), ezért egyszer legyártjuk, és fájlként tesszük az appba (nincs folyamatos költség). A leckefelolvasás marad a Piper. Tartalék: ElevenLabs (kb. 5–6 $/hó Starter, az ingyenes csomag nem kereskedelmi).
- **Kész:** `rexi_openai.py` (8 stílus × 3 mondat, mintaoldal HTML-ben). Kulcs nélkül nem fut.
- **Teendő (Illés):** OpenAI API-fiók + pár dollár; szólni → a kulcsot a biztonságos beviteli ablakban (`request_credential`, `api.openai.com`) adja meg. Ezután: mintaoldal → választás → a végleges mondatok legyártása `web/rexi/` fájlokba → a `Rexi.mond` ezeket játssza → hangeffektek (nevetés, jingle) igény szerint.

### 8/a. Hang-szintek döntése (2026-12-16, Illés)
- **Nem használunk edge-tts-t** (ismert Microsoft-hangok, nem hivatalos hozzáférés, eladható termékben kockázatos).
- **OpenAI beszédgenerátor** = próba: (1) Rexi hangja, (2) az adatbázisban **előre eltárolt (katalógus) kurzusok** hangja, ha jó a minőség.
- **Spontán (egyedi, AI-generált) leckék** felolvasása OpenAI-hanggal csak **pro előfizetős** felhasználónak; a többieknek marad a Piper/Kokoro (ingyenes, helyi).
- Következő lépés: OpenAI-fiók + kulcs (request_credential, host api.openai.com) → `rexi_openai.py` minták → magyar kurzushang-minták (stílussal), meghallgatás és értékelés.

### 8/b. Csomagok és keretek – terv (2026-12-16, Illés)
- **Két tartalomfajta külön kezelve:** (1) **előre berakott (katalógus) leckék**: a lecke és a hang előre legyártva, olcsó → ingyenes csomagban korlátlanul (vagy olyan limittel, hogy egyszerre X-et végezhet, nem túl keveset); (2) **spontán, AI-val helyben tervezett leckék**: költség/keret fogy → ingyenesen csak **ízelítő** mennyiség, PRO-nak **bőségesen, de nem korlátlanul**.
- **Hang:** ingyenesen Piper; "belekóstolás" 1–2 leckében a jó minőségű (OpenAI) hangba; katalógus-leckéknél a jó minőségű hang alap. 
- **Cél:** a csomagok és limitek nyereségesek legyenek, de a felhasználó érezze, hogy sokat kap: **WOW élmény mindkét szinten**.
- **Módszertan (Illés észrevétele):** minden tananyagnál ugyanazok a sémák és gyakorlatok ismétlődnek. Kell: sokkal változatosabb, a tudás típusához és a témához igazított lecke- és gyakorlattípusok. Kutatás + fejlesztés tervezett.

### 8/c. Döntések (2026-12-17, Illés kattintós válaszai)
- Módszertan: először **kutatás és javaslat** (kész: `MODSZERTAN.md`), utána építés.
- Lecke-mélyítés: témához igazított séma, tudásszinthez igazított nehézség, a tanuló hibáihoz igazítás, vegyes/meglepetés típusok (mind a négy).
- **Ingyenes ízelítő:** 1 spontán (AI-val tervezett) tanfolyam, 5 lecke.
- **Katalógus-leckék hangja:** jó minőségű (OpenAI) hang minden katalógus-leckén, ingyenesen is (előre legyártva).


## Csomagok és keretek (2026-12-23, Illés döntése) – BEÉPÍTVE (szerver.py: CSOMAGOK)
- **Ingyenes:** 3 saját (AI-val tervezett) tanfolyam, +1 havonta a regisztrációtól; tanfolyamonként 10 lecke; lecke-újragyártás havonta 3. Katalógus-tanfolyam korlátlan.
- **Ingyenes VIP** (korábban „Alapító tag”, 2026-12-31 óta ezen a néven, VIP-emblémával a profilképen): a kétszerese (6 tanfolyam, +2 havonta, 20 lecke, 6 újragyártás).
- **PRO:** tanfolyam- és leckeszám-határ nélkül, havi 30 saját AI-lecke, 10 újragyártás.
- A napi/heti védőkorlátok (TANODA_VENDEG_NAPI, TANODA_VENDEG_HETI_LECKE) maradtak.
- Csomagot az admin oldal Tanulók fülén lehet állítani; a számok környezeti változóval (TANODA_INGYEN_CEL stb.) módosíthatók.
- A 2026-12-23 előtt indult saját tanfolyamokra nem vonatkozik a 10 leckés határ.
- Fizetés-kezelés: még nincs.

## Ajándékok a felhasználóknak (2026-12-23, Illés ötlete) – TERV, még nincs építve
- Az admin ajándékot adhat egy vagy több tanulónak (pl. +1 saját tanfolyam, extra leckék vagy újragyártás, pár nap PRO, kitűző, Rexi-kiegészítő); a tanuló az appban kedves üzenettel kapja meg.
- A rendszer javaslatokat tesz az adminnak: szokások (hosszú sorozat, visszatérés szünet után, elfogyó keret, befejezett tanfolyam), aktualitások, ünnepek (karácsony, névnap, tanévkezdés). A döntés mindig az adminé.
- A javaslatot kód adja szabályokból, nem AI-hívás. Építés csak Illés jelzésére.

## Belépés kód nélkül, heti 3 új tanuló (2026-12-27, Illés kérése) – KÉSZ a teszt ágon
- Hétfőtől számolt hetenként 3 új jelentkező azonnal bejut és saját kódot kap (`TANODA_HETI_SZABAD`, 0 = kikapcsolva); utána a régi, jóváhagyásos út. Egy helyről (IP) hetente egy. A teszt és az éles külön számol.
- Az így bejutott tanuló az internet felől csak a SAJÁT profilját látja és nyitja meg (`meta.json` „kapu”), és egy profilja lehet. Profilok felső határa 12 → 40 (`TANODA_PROFIL_MAX`).

## Profilok biztonságos kezelése (2026-12-27, Illés kérése) – 1., 2. és 4. pont KÉSZ a teszt ágon, a többi terv
**Kész (2026-12-27):** az internet felől csak az eszközön már belépett profilok látszanak (aláírt `tanoda_e` süti); belépés új eszközön saját kóddal vagy név + PIN-nel; „Másik tanuló”, „levétel az eszközről”; admin Tanulók fül: „🔑 Kód” a meglévő profilhoz; a már belépett régi tanulók kódja magától összekapcsolódik a profiljukkal; PIN-próbák címenként és profilonként számolva, a tulajdonos értesítést kap; gyenge PIN tiltva. Itthoni hálózaton / tailneten továbbra is minden profil látszik.
**Eltérés a tervtől:** közös eszközön a PIN-t csak ajánljuk; a közös kód még él (kivezetése: ha mindenkinek van saját kódja); az admin profil ismert eszközön PIN nélkül is nyitható, ezért Illés állítson be PIN-t.
**A kiinduló gyenge pontok:** (1) a közös vagy kézzel adott kóddal belépő minden profil nevét látja; (2) a PIN nélküli profilba bárki beléphet közülük; (3) a hibás PIN-eket csak hálózati cím szerint számoljuk, és egy sikeres saját belépés nullázza; (4) elveszett eszközt nem lehet kiléptetni; (5) a tanuló nem tudja maga letölteni vagy töröltetni az adatait.
**Elv (Illés):** elsősorban mindenki csak a saját profilját látja; közös eszközön többen is kényelmesen tanulhatnak.
1. **Csak a sajátját látja:** a személyes kód a kulcs a saját profilhoz. A mostani tanulók profilját az admin köti össze a kódjukkal; a közös kód kivezetése. Az admin profil az internet felől csak PIN-nel.
2. **Közös eszköz:** az eszköz megjegyzi, kik léptek be rajta a saját kódjukkal; a „Ki tanul?” oldalon csak ők látszanak. „＋ Másik tanuló ezen az eszközön”: a saját kódjával vagy új profillal. Ha többen vannak, mindenkinek PIN kell a váltáshoz. „Levétel erről az eszközről”: a profil és a haladás megmarad.
3. **Család:** egy kód alá több profil (szülő + gyerekek); a szülő kezeli a gyerekek PIN-jét. Az admin engedélyezi, hogy a csomagok kereteit ne lehessen így kijátszani.
4. **PIN-védelem:** profilonként is számolt hibák, saját belépés nem nullázza a másokét; gyenge PIN (1234, 0000) tiltása.
5. **Elveszett eszköz, elfelejtett PIN / kód:** „Kilépés minden eszközről”; az admin Tanulók fülén PIN-törlés és új kód.
6. **Adatkezelés:** rövid, érthető tájékoztató, saját adat letöltése, profil törlése (30 napig visszaállítható). Gyerek profilhoz szülői hozzájárulás.
7. **Később:** e-mailes vagy Google-belépés (lásd 7. pont), ha sokan leszünk.
**Következő:** 5, majd 3 és 6.

## Rexi közelről (2026-12-27, Illés ötlete) – KÉSZ a teszt ágon
- Tétlenségkor (20 mp, majd újabb 1 és 3 perc, utána csend; a lecke első oldalán +40 mp) a kabala egészen közel jön. 14 jelenet (`KOZELROL`), nem ismétel, amíg mind sorra nem került: kopog, kukucskál, fejjel lefelé lóg, párába rajzol, orrát az üveghez nyomja, elbóbiskol, átszalad, letörli a kijelzőt, grimaszol, titkot súg, viccel, szívet küld, pacsit kér, csikizhető.
- Lecke közben (`KOZEL_LECKE`): 5 és 8 jó válasz után, két hiba után, és ha 2 percnél tovább volt távol; leckénként legfeljebb kétszer. Felolvasás / felvétel közben soha, beállításokban kikapcsolható. AI-hívás nincs.
- Ötletek később: napszakhoz és ünnephez kötött szöveg, születésnap, a tananyaghoz illő vicc, Rexi saját hangja.

## Szebb kabala (2026-12-27, Illés kérése) – 1. lépés KÉSZ a teszt ágon
- Illés a 2-es változatot választotta (rövid, bársonyos bunda, szebb szem, lágyabb fény). Egyelőre csak ingyenes megoldások; fizetős út csak akkor, ha ez kevés. Képes javaslatok: https://claude.ai/artifact/V26izZRCGTBXKzHZEwBpLk
- **Automatikus egyszerűsítés** (`maskot/lapi.src.js`, `SZINTEK`): 3 = teljes bunda, 2 = könnyített bunda, 1 = sima, árnyékkal, 0 = sima, kisebb kép. Kb. 7 mp tartós akadozásra egy szinttel lejjebb, nagyon lassúnál rögtön kettővel; videokártya nélkül 0-ról indul. Az eszköz megjegyzi, 3 nap után újra próbálja a szebbet. Beállítások → Rexi színe alatt látszik, melyik szint megy, és kézzel is újrapróbálható.
- **Még kell:** kipróbálni valódi telefonon (szép-e, akadozik-e, melegszik-e). Utána: kis iskolatáska.

- **Új arc (2026-12-29) – KÉSZ a teszt ágon:** Illés a „huncut” arcot választotta (féloldalas mosoly, kis kilógó fog, feljebb húzott szemöldök, valódi szemhéj). Forrás: `maskot/arc.js` (az arc méretei az `A` állandóban), a `dino.js` hívja a fej modelljének betöltése után. Képek: https://claude.ai/artifact/GLJvvaDEzxYKikkX9HaZou . Következő: kis iskolatáska.

## A dínó neve: Lexi (2026-12-29, Illés kérése) – KÉSZ a teszt ágon
- A dínó alapneve Lexi, a beállításokban átkeresztelhető (`dinoNev`, tanulónként mentve). A kódban a belső nevek (`rexi…`) maradtak.
- Beállítások: a Bekopogás legfelül, külön „Mutasd a bekopogást!” gombbal; a hangminták induláskor előre elkészülnek, és a gomb alatt látszik, hogy készül vagy szól; a lap alján látszik, melyik oldal és melyik változat fut. Ha frissült az app, a nyitva hagyott lap a főoldalon magától újratölt.

## Emlékeztető Illésnek: PIN (2026-12-27, ő kérte)
- **2026-12-29: Illés szerint „elvileg” kész a PIN.** Rendszeresen már nem kell emlékeztetni. Az éles és a teszt PIN-je külön van; a profilvédelem élesítése előtt egyszer ellenőrizni, hogy az éles profilján is van.
- Illés állítson be PIN-t a saját profiljára (Beállítások → 🔓 PIN beállítása). Szólni neki a következő válaszok végén, amíg meg nem erősíti, és MINDENKÉPP a profilvédelem `main`-re küldése előtt.

## Lexi közelről: valódi mozgás az asztalnál (2026-12-29, Illés kérése) – KÉSZ a teszt ágon
- A képernyő alja egy asztal: Lexi mögüle bukkan fel, felmászik rá, előrelép, kihajol az üveghez, leül a szélére, végül leugrik (néha még kiint). A mozdulatok forrása: `maskot/szinpad.js`; a jelenetek: `web/index.html`, `KOZELROL`.
- A hang, a rezgés és a kis hullám a mozdulat pontos pillanatában szól (`kabala-erint` esemény). A kopogás új, éles hangú, telefonon is hallható.
- Lecke közben oldalról hajol be. Bármilyen koppintásra fél másodpercen belül eltűnik. Lapi is tudja.
- **Még kell:** kipróbálni valódi telefonon (simán mozog-e, hallatszik-e a kopogás).
- **Ritka poén (Illés ötlete, 2026-12-29) – KÉSZ a teszt ágon:** kopogás közben „bereped” az üveg, megijed, letagadja, majd ragasztószalaggal foltozza; a végén kiderül, hogy vicc volt. Legalább 6 nap telik el két ilyen között, lecke közben soha. A teszt oldalon a Beállításokban külön gombbal kipróbálható (`RITKA.repedes`).

## Lexi iskolatáskája (2026-12-29, Illés kérése) – KÉSZ a teszt ágon
- Hajtókás hátizsák zsebbel, csatokkal, kulaccsal, vonalzóval, a Kuko levelével; a pánt végigfut a mellkasán. Forrás: `maskot/taska.js` (a modellbe sütött régi, dobozforma táskát kivágja).
- Beállítások → 🎒 Az iskolatáskája: piros, kék, sárga, lila, vagy nincs rajta. Köszönéskor és közelről néha megfordul, és megmutatja.
- Lapin nincs táska.

## Új fő menü, öt füllel (2026-12-29, Illés kérése) – KÉSZ a teszt ágon
- Telefonon alul, nagy képernyőn bal oldalt: **Ma** (a mai lecke egy nagy gombbal, mai cél, küldetések állása), **Tanulás** (saját tanfolyamok, új kérése, kész tanfolyamok), **Játék** (villámkör, küldetések, szint, sorozat, kitűzők), **Lexi** (a szobája: trükkök, név, szín, táska, hang, bekopogás), **Én** (profil, „Ki tanul ezen az eszközön?”, hangok, PIN, csomag, visszajelzés, kilépés).
- A profil neve és jele utólag is átírható (`/api/profilom`). A telefon „vissza” gombja a Ma fülre visz, onnan lép ki.
- A közeli kabalajeleneteknél nincs asztal: a képernyő alsó pereme az, amire felmászik (`peremTol` a `maskot/szinpad.js`-ben).
- **Ötlet a folytatásra:** megnyerhető kiegészítők Lexi szobájába (sapka, sál, új táska), például az ösvény állomásaiért.

## Tanulóösvény (2026-12-29, Illés kérése) – KÉSZ a teszt ágon
- A tanfolyam oldalán a leckék kanyargós úton vannak, modulonként színes „állomással”, a végén a célkarikával. A kabala a soron következő leckénél áll, és új lecke után odasétál (`osvenyRajz` a `web/index.html`-ben).
- Kész lecke 1–3 csillagot kap (100% = 3, 70% felett 2), újrajátszható, a csillag javítható, de nem romlik (`legjobb` a leckénél; az első `eredmeny` külön marad a tervezéshez).
- Lecke végén a „Tovább az ösvényen” gomb az ösvényre visz akkor is, ha a Ma fülről indult.

## Ruhatár: megnyerhető kiegészítők (2026-12-29, Illés kérése) – KÉSZ a teszt ágon
- (2026-12-30 óta az állomásért választható és a csillagért járó darabok helyett KUK-bolt van, lásd: Ruhatár: évszak ajándéka és KUK-bolt.)
- Az anyagok (vászon, bőr, kötött gyapjú, fonat, bársony, réz) a `maskot/anyagok.js`-ben, a darabok a `maskot/kiegeszito.js`-ben, a táska a `maskot/taska.js`-ben. A kis képek: `web/kieg.webp` (sorrendje = `KIEGESZITOK`).
- Új tananyagnál a kabala a táskájából húzza elő a könyvét; leckekészítés közben keresgél, kotorászik, töpreng, jegyzetel, ceruzát hegyez.

## Prémium és játékpénzes extrák (2026-12-29, Illés ötlete) – KÉSŐBBRE, még nincs építve
- **Illés kérése:** a fizetős prémium csomagban legyenek extra kiegészítők „meg egyebek”, **vagy** játékpénzért lehessen venni őket. Ez a jóval bővebb AI-hozzáférés **mellé** jár, ami a prémium fő értéke marad (lásd: Csomagok és keretek).
- Aki a KUK-bolt előtt már megszerzett valamit, annál megmaradt.
- **Elfogadva (Illés, 2026-12-29):** a játékpénzt tanulással lehessen gyűjteni (lecke, küldetés, sorozat), valódi pénzért ne lehessen venni; az extrák csak díszek legyenek, a tanulásban ne adjanak előnyt; mindig látszódjon előre, mi mennyibe kerül (nincs meglepetésdoboz).
- Ötletek az „egyebekre”: Lexi szobájának berendezése, évszakos ruhatár, különleges jelenetek, bundaszínek, könyvborítók.
- **Elfogadva (Illés, 2026-12-29):** amit valaki már megvett, az az előfizetés lemondása után is megmarad. Lexi berendezhető szobája különösen tetszik neki.
- **A játékpénz neve: KUK** (Illés döntése, 2026-12-30).
- **Eldöntendő:** mi csak prémium, és mi vehető KUK-ért is.
- Összefügg: Ajándékok a felhasználóknak (az admin kiegészítőt és játékpénzt is adhatna). Feltétele: fizetés beépítése.

## Stílus-irányelv (2026-12-29, Illés döntése)
- Célközönség: elsősorban felnőttek, másodsorban diákok; **nem óvodások**. Visszafogott, érett színek, igényes anyagok; kerülni az élénk alapszíneket és a műanyag-játék hatást. A kabala kedves és humoros maradhat.

## Témajavaslatok új tanfolyam előtt (2026-12-29, Illés kérése) – KÉSZ a teszt ágon (`temak.py`, `/api/javaslatok`, AI nélkül)
- Alapja: (1) amit eddig tanult és hogyan ment (folytatás, rokon téma), (2) 1–2 gyors koppintós kérdés (érdeklődés, cél, idő), (3) a legnépszerűbb témák gyűjtött listája.
- Teljesen AI nélkül, ingyen: 41 téma a `temak.py`-ban, indoklással, kitöltött céllal; a kész tanfolyamok előrébb kerülnek, elfogyott keretnél a legelejére. Új kész tanfolyamnál a címe alapján magától párosul a témához.
- Közben javítva: az első saját tanfolyam kétszer számított a keretbe.

## Nyílt béta – mi kell hozzá (2026-12-29, Illés: „ne kelljen sokat várni”, tesztelhető és biztonságos legyen)
1. Illés telefonos próbája a teszt oldalon, majd a `main`-re (PIN mindkét oldalon legyen).
2. Elveszett eszköz és elfelejtett PIN: „Kilépés minden eszközről”, új kód.
3. Adatok: rövid adatkezelési tájékoztató, saját adat letöltése és törlése.
4. Napi biztonsági mentés a laptopon kívülre is (admin).
5. Terhelés- és kérésszám-korlát, szigorúbb böngésző-védelem (CSP).
6. AI-hozzáférés rendezése: saját előfizetés helyett külön API-kulcs költségkerettel, mielőtt idegenek nagyobb számban jönnek.
7. A valódi pénzügyek (fizetés, előfizetés) csak akkor kerülnek sorra, ha az app tanulás szempontjából már stabil (Illés, 2026-12-30). A KUK is a béta után.

## Telepíthető alkalmazás (2026-12-30, Illés kérése) – KÉSZ a teszt ágon
- Android (Chrome): saját ikon, teljes képernyő, magától frissül; Én fül → „Kuko a telefonodra”, és egy kártya a Ma fülön az első kész lecke után (elutasítva 30 napig nem jön). iPhone-on lépésenkénti útmutató. A teszt oldal külön névvel („Kuko teszt”) és sárga ikonnal települ.
- Internet nélkül érthető oldalt mutat; tanulói adatot nem tárol a telefonon (`web/sw.js`). Ikonok: `web/ikon-*.png` (a kabala képéből).
- **Később:** Play Áruház (fizetős Google fejlesztői fiók Illésnek; ugyanez az oldal csomagolva), értesítés közvetlenül a telefonra, leckék letöltése internet nélküli tanuláshoz.

## Béta-biztonság (2026-12-30, Illés: „ezek mehetnek”) – KÉSZ a teszt ágon
- **Kilépés minden eszközről** (Én → PIN és belépés): minden korábbi belépés és a régi saját kód érvényét veszti, ez az eszköz bent marad, új kódot kap. PIN-csere is kilépteti a többi eszközt. A saját kód az appban megnézhető.
- **Elfelejtett PIN:** a belépő lapon a saját kóddal új PIN adható; ha a kód sincs meg, segítségkérés → az admin Tanulók fülén 🆘 jelzés, 🔑 Kód vagy „PIN törlése”.
- **Az adataim** (Én fül): tájékoztató (`web/adatkezeles.html`, `/adatkezeles`, kód nélkül is olvasható), letöltés ZIP-ben (PIN és kód nélkül), profil törlése (30 napig az adminban visszaállítható, utána a `takaritas()` véglegesen törli).
- **Túlterhelés ellen** (`vedelem.py`): egyszerre legfeljebb 64 kérés, internetcímenként 400 / összesen 2000 kérés percenként, felolvasás- és rámondás-korlát, legfeljebb 14 vendég-munka a sorban, közös napi AI-keret: 80 generálás (`TANODA_OSSZ_NAPI`; az admin profilra nem vonatkozik), a hangtár 3 GB fölött a legrégebbieket törli. Biztonsági fejlécek (CSP) az oldalakon.
- 0-val kezdődő PIN is menthető (eddig a beviteli mező levágta a nullát).
- A kabala próbagombjai csak a teszt oldalon látszanak. A kiegészítők csak befejezett állomásért és csillagért járnak (a szerver ellenőrzi).
- **Illéstől kell:** kapcsolattartó e-mail-cím a tájékoztatóba (`TANODA_KAPCSOLAT` a laptop beállításában, a tárolóba nem kerül). Fizetős indulás előtt jogász nézze át a szöveget.

## Profilkép (2026-12-30, Illés kérése) – KÉSZ a teszt ágon
- Én fül → a kerek képre koppintva: fénykép készítése kamerával vagy kép feltöltése, kivágás húzással és nagyítással, levétel. Kép nélkül marad a választott jel.
- A szerverre csak a kész 320×320-as JPEG megy (`profilkep.jpg` a profil mappájában); a kísérő adatokat (helyszín, készülék) a szerver is kidobja (`jpeg_tisztit`). Csak az látja, akinél a profil azon az eszközön látszik, és az admin.
- Az admin 👥 Tanulók fülén a „Kép levétele” gombbal le lehet venni egy nem odaillő képet.
- Google-belépés: Illés 2026-12-30-án a teszt oldalon az igazi Google-fiókjával is összekötötte a profilját. A Google-gombos belépést is kipróbálta: működik.

## Lexi hangja, kapaszkodás, több mondat, telepítési ajánlat (2026-12-30, Illés kérése) – KÉSZ a teszt ágon
- **Hang (`Vox` a web/index.html-ben):** hangfájl nélkül, szintetizálva: hümmög, dörmög, dúdol, erőlködik mászáskor, szuszog, liheg, sóhajt, ásít, horkol, szimatol, nevet, megijed; a buborékhoz szavak nélküli motyogás. A mozdulatokhoz: `MOZD_HANG`, arcokhoz: `ARC_HANG`, várakozáshoz: `VAR_HANG`. Felolvasás és hangfelvétel közben hallgat; a „Hanghatások” kapcsoló ezt is kikapcsolja.
- **Oldalról benézés:** két mancsával a képernyő szélébe kapaszkodik, átveti a lábát, néha megcsúszik (`behajol`, `megcsuszik` a maskot/szinpad.js-ben; új tétlenségi jelenet: `oldalrol`).
- **Mondatok (`MONDATOK`, `mondat()`):** napszak, 3 napnál hosszabb kihagyás, sorozat, koppintás, jó/rossz válasz szerint; sokáig nem ismétel.
- **Telepítés:** belépés után telefonon felajánlja; „Most nem” után 30 napig nem kérdezi.
- **Élesítés:** Illés 2026-12-30: „ha megvan a fénykép használat, hangos jelenetek, leteszteljük és mehet az éles oldalra is” – tehát az ő próbája UTÁN mehet a `main`-re. Előtte rákérdezni, van-e PIN-je az éles oldalon.

## Új kabalafigurák – ötlet későbbre (2026-12-30, Illés)
- Illés tippjei: jegesmedve, mosómedve, kutya, esetleg malac, csimpánz. Legfeljebb egy-két eredeti figura, és csak ami nem megy a márka rovására.
- Javaslat: elsőnek a mosómedve (kíváncsi, ügyes kezű, illik hozzá a táska és a kotorászás), másodiknak a kutya, saját kinézettel (ne hasonlítson ismert rajzfilmfigurára). Lexi marad a főszereplő.
- **Koppintás a közeli kabalára (Illés hibajelzése, 2026-12-30) – JAVÍTVA:** eddig a mögötte lévő gomb is megnyomódott. Most a kabala rajzát (és a buborékát) érő koppintást csak ő kapja: felnevet, szól, és elmegy; mellette a gombok működnek (`kTalalat`, `Kopog.megbok`).

## Ruhatár: évszak ajándéka és KUK-bolt (2026-12-30, Illés kérése) – KÉSZ a teszt ágon
- **Illés döntése:** kezdetben semmi nem jár ingyen, csak egyetlen, az évszakhoz illő darab; a többi KUK-ért vehető meg (túl sok választék hamar unalmas, a ruhatár a tanulás jutalma). Minden táska külön, saját nevű darab; koppintásra csak fel- vagy lekerül.
- **Évszakok** (`SZEZONOK`): mikulássapka dec. 1.–jan. 6., bolyhos fülvédő feb. végéig, virágkoszorú máj. végéig, napszemüveg aug. végéig, tiroli kalap okt. 14-ig, őszi koszorú nov. végéig. A szezon végén lekerül; 100 KUK-ért örökre megtartható.
- **KUK-ot csak tanulás ad** (`KUK_JAR`): új lecke 10, új csillag 2, befejezett állomás 30, napi küldetés 2 (mind után +4), minden 7. nap a sorozatban 20. Ugyanazért a leckéért egyszer jár (`fizetve`), újragyártva vagy újra felvéve sem kétszer.
- **Bolt** (`POLC`): egyszerre 3 darab látszik (Illés kérésére elsőnek: kötött sapka, varázslósüveg, pilótaszemüveg), vásárlás után jön a következő; árak a `KIEGESZITOK`-ben (60–600). Az árat, a polcot és az egyenleget a szerver ellenőrzi.
- **Régi tanulók:** a kiválasztott, csillaggal elért és épp hordott darabok megmaradtak; a ki nem választott ajándékért 150, a kész leckékért legfeljebb 50 induló KUK járt (`kieg_most`).
- A bunda színe továbbra is ingyen választható.

## Koppintás bemászás közben (2026-12-30, Illés ötlete) – KÉSZ a teszt ágon
- Ha a kabala épp bemászna, és rákoppintasz, abbahagyja: alulról lepottyan (Lexi utána kiint: „Jól vagyok!”), oldalról kicsúszik, fentről végigzuhan a képernyőn (`leesik`, `kicsuszik`, `kipottyan` a `maskot/szinpad.js`-ben, `leesik()` a `kSzinpad`-ban). Ha már bent van, marad a kuncogás.
- Kell még hozzá egy kis meglepett nyögés; a hangminták közül Illés választja ki.

## Lexi hangja (2026-12-30, Illés: „nagyon bénák, nem hasonlít egy állatka hangjaira”)
- A géppel összerakott hümmögés ki van kapcsolva (`Vox.mond`, `Vox.motyog` a `web/index.html`-ben); a kopogás, ugrás, csilingelés maradt.
- Minták valódi, szabadon használható (CC0) felvételekből: https://claude.ai/artifact/6oihV316gmBNT21fqMSaVC (8 lényhang számmal, 8 nyögés betűvel). Illés választ, utána épül be. Forrás: OpenGameArt „80 CC0 creature SFX”, „Baby Animals Sounds Pack”, „Penguin sounds”.

## Lexi szobája (2026-12-30) – ÉLES (`cb08cd1`)
- A **Lexi** fül tetején igazi szoba: fal, padló, függönyös ablak, mögötte napszak és évszak szerinti ég (télen havazik). A napkelte és napnyugta a magyarországi napjárást követi az év minden napján (`napJaras`, helymeghatározás nélkül), és nyitva hagyott oldalon is magától vált; a kézzel kapcsolt lámpa a következő sötétedésig/világosodásig marad úgy (2026-12-30, teszt ág). Lentebb a **Ruhatár | Szoba** kapcsoló; 17 darab vehető KUK-ért (60–320), egyszerre 3 látszik, vásárlás előtt a szobában mutatja. Egy helyen egy darab; ami megvan, örökre megmarad.
- Este a lámpa és a fényfüzér világít; a lámpára koppintva fel- és lekapcsol.
- **Nem terheli a telefont:** a bútorok kész, átlátszó képek egymáson (összesen kb. 0,7 MB, csak a szükséges töltődik), 3D-ben csak Lexi él, mint eddig.
- **Térhatás (2026-12-31, Illés kérése, teszten):** a szobába bele lehet nézni egérrel, telefonon húzással (gyors fel-le húzás továbbra is a lapot gördíti; ha előbb ott tartja az ujját, fel-le is néz). `web/szoba3d.js`: a képrétegeket a Blenderben kimért valódi távolságukba teszi (`melyseg.json`), WebGL-lel; ha az nem indul, a sima képek maradnak. A képek kerete a látottnál 1,3-szor tágabb (`TAG`, három helyen: szoba_blender.py, szoba3d.js, `.szw` a CSS-ben). A tárgy és az árnyéka külön réteg (`a_…webp`).
- **Elsomfordálás:** ha közeli jelenet jön, és a szobája látszik, Lexi előbb gyanúsan körbepislog, lábujjhegyen kioson arra, amerről felbukkan, a végén visszasétál (`Seta` az index.html-ben). Így sosincs egyszerre két helyen.
- Képek: a mélységhez előbb `python maskot/szoba_blender.py KIMENET melyseg`, aztán `… KIMENET 1080 48` (kb. 3 perc képenként); `maskot/szoba_blender.py` (Blender, minden darab azonos kamerával) → `maskot/szoba_csomagol.py` → `web/szoba/`. Új darab: új függvény a Blender-fájlban + sor a `BUTOROK`-ban és a `BUTOR_POLC`-ban (szerver.py). Ha a képek változnak, `SZ_V` emelése az index.html-ben.
- Később: évszakos dísz (pl. karácsonyfa), a barátok megnézhetik egymás szobáját.

## Közös hangtár és segítő gép (2026-12-30) – ÉLES; a laptopon beállítva (20:45, `~/apps/tanoda-hang`, 952 hang), a HP-re még nincs telepítve
- **`TANODA_TTS`**: a kész hangok mappája; mindkét szolgáltatásnál ugyanaz (javaslat: `%h/apps/tanoda-hang`). Induláskor a régi `.tts` hangjait magától beteszi (hivatkozással, felülírás nélkül). Nélküle minden marad a régiben.
- Fájlzár miatt a másik példány megvárja a készülő hangot; a háttérmunkát egyszerre csak az egyik végzi, a másik addig vár, és csak azt pótolja, ami még hiányzik (pl. a teszten új viccek). Közös tárból csak az éles töröl.
- A fájlnévben benne van a hangkészítő program ujjlenyomata: ha a `hangkeszito.py` vagy a `kokoro_hang.py` változik, új néven készülnek a hangok, nem kell törölni semmit.
- **Segítő gép (HP):** `hang_segito.py` – a háttérben készülő hangokat elviszi, elkészíti és visszaküldi; ha a HP ki van kapcsolva, a laptop mindent maga csinál. Csak az otthoni hálózatról/Tailscale-ről, kulccsal (`<adatmappa>/segito_kulcs`). Telepítés a fájl elején. Valódi Windowson még nincs kipróbálva.

## Barátok (2026-12-30, Illés ötlete) – TERV, még nincs építve
- Összekapcsolódás barátokkal: látjuk egymás profilképét, pontjait, sorozatát (lángját), haladását, és hogy ki honnan való (pl. Fót, Pest vármegye). Később alkotható **avatár**, akár KUK-ért.
- **Javaslat az adatokra** (Illés rám bízta): kötelező csak a becenév és egy jel vagy avatár. A fénykép, pontok, sorozat, haladás és lakóhely külön ki-be kapcsolható, a lakóhely alapból kikapcsolva. Csak az láthatja, akit a tanuló elfogadott barátnak.
- Meghívás kóddal vagy linkkel, nem névkereséssel (idegenek ne találjanak rá senkire); barátság bármikor bontható, tiltás is legyen. Az adatkezelési tájékoztatót bővíteni kell; gyerekprofilnál külön óvatosság.

## Élesítés és új belépőoldal (2026-12-30)
- **Élesítve:** Illés jóváhagyásával az `fb35a5c` a `main`-en, az éles oldal 12:25-kor (UTC) átállt.
- **Új belépőoldal (Illés kérése: amíg van heti szabad hely, ne meghívókódos kapu fogadjon) – KÉSZ a teszt ágon:** „Új vagyok itt” (Google vagy csak egy név → azonnal kész a fiók és a saját kód) és „Már van fiókom” (név + PIN, vagy kód). Ha a heti 3 hely betelt, jelentkezni lehet.
- Név + PIN belépés már közvetlenül a belépőoldalról is megy (ugyanazokkal a próbálkozási korlátokkal). Egy helyről hetente több új fiók is készülhet (a heti 3 és az óránkénti 3 a korlát).
- A teszt és az éles külön nyilvántartás: a Google-összekötést mindkettőn külön kell megcsinálni.
- Az új belépőoldal (`555fb6c`) Illés jóváhagyásával az élesen is kint van (2026-12-30).
- **Teszt oldal jelzése (Illés kérése) – KÉSZ a teszt ágon:** sárga csíkos sáv a lap tetején linkkel a normál Kukóra, kártya a belépőoldalon, eszközönként egyszer felugró figyelmeztetés; leckében csak kis sarokjelzés. Az élesen semmi nem látszik belőle (`TANODA_CIMKE`, link: `TANODA_ELES_CIM`).
- **Letisztított belépés (Illés kérése) – KÉSZ a teszt ágon:** egy kártya, két fül (Új vagyok / Van már fiókom), mindkettőn a Google-gomb; alatta csak név, illetve név + PIN; a kód külön hivatkozás mögött. Az appon belüli „Másik tanuló” oldal ugyanez; az új tanuló ott is egy lépésben kap fiókot.
- **Google mellett nem kell PIN (Illés kérése) – KÉSZ a teszt ágon:** a Google-fiókosoknál a PIN csak lehetőség, az app nem sürgeti; ha valaki az előbb lépett be PIN-nel, az összekötés 10 percig nem kéri újra (aláírt, rövid életű süti: `tanoda_pf`); a PIN-es ablakban is van Google-gomb, ha a profil össze van kötve. Leválasztásnál, saját kódnál, PIN-cserénél továbbra is kell a PIN. Az admin (Illés) profiljához a PIN kötelező marad az összekötés előtt.
- **Lexi közelről a tevékenységekhez is (Illés kérése) – KÉSZ a teszt ágon:** `kozelTett` az index.html-ben. Lecke előtt (25%), után (25%, hibátlannál 50%, nehéz leckénél 40%), szintlépésnél, kerek napsorozatnál, új ruhadarabnál. A véletlen felbukkanások között legalább 10 perc; a Bekopogás kikapcsolása ezt is kikapcsolja.

## Lexi viccei (2026-12-30, Illés kérése) – KÉSZ a teszt ágon
- Tétlenségnél csak megkérdezi: „Mondjak egy viccet?” („Halljuk!” / „Most nem”). Kérésre **hangosan** meséli, a poén előtt kis szünettel; utána kérhető még egy (egyszerre legfeljebb 3). Ha nemet mond, aznap nem kérdezi újra. Bármilyen máshová koppintásra elhallgat és elmegy.
- **AI-t nem használ:** 47 előre megírt vicc (`VICCEK` a `web/index.html`-ben), a tanuló témáihoz illőt többnyire előreveszi (`VICC_TEMA`). Új vicc: egy sor.
- **Hang:** a beállított Lexi-hang, ha nincs, a „Pajkos” (`imre~rexi_a`); Lapi: `berta~lelkes`. A viccek és köszöntések szövege: `web/lexi_szoveg.json`; a szerver induláskor mindet előre legyártja (lásd lent), ezért nincs rájuk várakozás. Ha a hang 8 mp alatt nem jön, írva mondja el. Kikapcsolt hanghatásnál csak írva.

## Hanggyártás sora: ne kelljen várni, sok tanulónál se (2026-12-30, Illés kérése) – KÉSZ a teszt ágon
- **`hangsor.py`**, három elsőbbség: MOST (valaki erre vár) → HAMAROSAN (a lecke következő mondatai, a következő lecke) → RAER (fix hangok). Két gyártó: az egyik csak a MOST-ra vár, a másik mindent visz, alacsonyabb gépidő-elsőbbséggel. Ugyanaz a mondat egyszer készül el, akárhányan kérik.
- **Fix hangok előre:** 621 mondat (viccek és köszöntések minden Lexi-hangon, Lapi hangja, hangminták). Új vagy módosított szövegnél az indulás utáni gyártás csak a hiányzókat pótolja. A tárhely-takarítás (3 GB) ezeket nem törli, a többiből a rég nem hallgatottakat viszi előbb.
- **Roham esetén:** egyszerre 24 kérés várhat hangra (`TANODA_HANG_VARO`), a többi rögtön a készülék saját hangján szól (a viccnél írva), így az oldal gyors marad.
- **Mérés:** admin → gép állapota: „Hanggyártás sora”, „Hang készítése”; ha valaki 5 mp-nél többet vár, a naplóba kerül (`hang_varakozas`).
- **Ha kevés lesz a laptop: a HP bevonása (Illés ötlete).** A sor erre készült: a HP egy kis programmal háttérmunkát (HAMAROSAN, RAER) kérne el, és a kész hangot küldené vissza. Akkor érdemes, ha a `hang_varakozas` rendszeres.

## Karbantartás-felirat az automatikus frissítésnél (2026-12-30, Illés kérése) – ÉLES (`65aed4c`)
- `karbantartas.py` + `auto_frissit.sh` + a szerver indulása + az index.html `fetch` burkolója. Próbán: a kiesés 1,3 mp helyett kb. 0,06 mp, tanulás közbeni mentés nem veszett el, hibás változatnál a visszaállásig kint marad.

## Lexi nevetései a vicc után (2026-12-31, Illés kérése) – ÉLES (`bdd3369`)
- **Három erősség (Illés kérése):** minden vicc végén ott a poén ereje (`lexi_szoveg.json`, 3. elem): 1 = halk kuncogás, dobpergés nélkül (22 vicc), 2 = jóízű nevetés (17), 3 = hangos kacagás (8). Új viccnél is meg kell adni.
- **A Pajkos hanghoz hangolva:** a Pajkos kb. 160 Hz-en beszél, az első nevetések 430–700 Hz-esek voltak (túl magas). Az új `f…` készlet férfi felvételekből készül, ugyanazzal a feljavítással, mint a Pajkos (kis kb. 200, közepes 250–290, nagy 260–360 Hz). Az `l…` készlet Lapié és a női alapú hangoké.
- Valódi felvételek (`web/nevetes/`, FSD50K / freesound, **mind CC0 1.0**), azonosítók és feltöltők: `maskot/nevetes_csomagol.py`. A teszt oldalon a Kis / Közepes / Nagy próbagomb egyenként játssza le, a hang számával.
- **Az élesen a kabala hangja egyelőre csak Pajkos vagy Néma** (`REXI_HANGOK`); a teszten mind az öt kipróbálható.

## Fokozatos bevezetés és megvehető szoba (2026-12-31, Illés kérése) – ÉLES (`bdd3369`)
- **Indulás: 0 KUK.** A legelső kész lecke egyszer +30 KUK (`KUK_JAR["elso"]`). Egyszerre csak egy újdonság, külön napokon (`utmutato` a szerver.py-ban, kártya a Ma fülön, „Később” után legfeljebb háromszor): öltöztetés az első lecke után → saját szoba (3 lecke után, másik napon, ha van rá KUK) → berendezés (a beköltözés utáni napokon).
- **Szoba nélkül** Lexi egyszerű, de barátságos háttér előtt áll (`szinter`: napkorong, levelek, csillagok, fénykör; világosban és sötétben más színekkel), és feljebb, mint a szobában. A megvehető kiegészítőt koppintásra felpróbálja, és csak utána kell dönteni. Az első darab a barna táska (60 KUK).
- **A szoba 150 KUK** (`SZOBA_AR`). A Szoba fülön lakat és ár, a színpad alatt pár lecke után utalás a kiválasztott kabala nevével. Bútor csak a szoba megvétele után.
- **Aki 2026-12-31 előtt már tanult, annak a szobája megmarad** (`szoba_megvan`). A teszt oldalon a „Szoba nélkül (előnézet)” gomb mutatja, mit lát egy új tanuló.
- **Ki a szabadba (2026-12-31, Illés ötlete, ÉLES `e062de9`):** aki már beköltözött, a szoba sarkában lévő gombbal kimehet a régi szabadtéri helyre, és a „Haza” gombbal vissza (`kintBent`). Eszközönként megjegyzi; ha bútorhoz nyúl, magától bent van.
- **Rendezett Lexi fül (2026-12-31, Illés kérése, teszten):** a fülön csak személyre szabás van (szoba, ruhatár, társ, bundaszín). A név, a hang, a „magától is odajöjjön?” és a megjelenítés szintje külön lapon: `beallitasok('kabala')`, a kép bal felső gombjáról vagy az Én fülről. A teszt próbagombjai lenyitható sorban vannak. Új beállítást ide, ne a fülre tegyünk.
- **KUK a fejlécben (2026-12-31, Illés kérése, teszten):** minden fül tetején ott az egyenleg a láng és a csillag mellett (`kukChip`), koppintásra a ruhatárhoz visz. Az első lecke előtt nem látszik.
- **Visszajelzések kiértékelése MI-vel (2026-12-31, Illés kérése, teszten):** Admin → Visszajelzések, gombnyomásra egy MI-hívás (`vissza_ertekel`, legfeljebb 25 új tétel): fontosság, lényeg, javaslat, válasz-ötlet, és összesített teendőlista, ami kimásolható a fejlesztőnek. Csak javasol, semmit nem módosít és nem küld el; a tanuló nevét nem kapja meg. Eredmény: `visszajelzes_ertekeles.json`.
- **Lecke javíttatása MI-vel (2026-12-31, Illés kérése, teszten):** a visszajelzés kártyáján „Javíttatom a leckét” → az MI előtte–utána javaslatot ad (`vissza_javit`), a kódos ellenőrzés (`jo_gyakorlat`) után; csak jóváhagyásra kerül be (`javitas_dont`), közös tananyagnál mindenkihez és a katalógusba, és visszavonható. A program kódjához nem nyúl.
- **`javitva.json`:** amit a fejlesztő a programban kijavított (visszajelzés-azonosító → válasz a tanulónak). Az admin egy gombbal lezárja őket; a kiértékelés ezeket kihagyja. Új javításnál ide kell írni.
- **Visszajelzés-kör, 2026-12-31 (teszten):** a felolvasás engedély híján a következő koppintásnál folytatódik; idegen tempó 0,85 (kezdőnél 0,78); beszédfelismerés nagyobb ablakkal és számokkal (13 = dreizehn); biztonságos link a mikrofonhoz; hibalista a lecke végén; tanfolyam-tempó utólag (`utem`); rövidebb gépelnivaló, sakkban kötelező tábla, a „rendez” darabjainak ellenőrzése. **Nyitva:** természetesebb magyar hang, hosszú bevezető lapokra bontása.
- **Hangok pótlása (2026-12-31, teszten):** Illés jelezte, hogy a „Mini-teszt 1” leckének (nov. 29-i) nem volt kész a hangja. A hang csak a lecke megírásakor készült, a későbbi hangváltás után semmi nem pótolta. Most induláskor, 10 percenként és hangváltáskor a `hang_potlas` mindenkinél elkészíti a két soron következő lecke hiányzó hangjait (30 napnál régebben nem tanulónál nem).
- **Suhanás, változó várakozás, nyögések (2026-12-31, Illés kérése, teszten):** jelenet előtt a kis kabala nekilendül és oldalra kisuhan, a végén ugyanonnan vissza (`Seta.elsuhan/besuhan`); a tétlenség ideje véletlen (első: 11–36 mp, aztán 40–110 mp, 2–5 perc; `Kopog.VAR`). Mászás közbeni bökésre valódi, rövid „ühm!” / „ááá!”, leérkezéskor „ah-ah” (`Nyog`, `web/nevetes/ny*.mp3`, CC0, készíti: `maskot/nyoges_csomagol.py`). A teszt oldalon próbagombok: Nyögés, Ááá!, Leérkezés.
- **KUK érme és gyűjtés (2026-12-31, Illés kérése, teszten):** Blenderben készült aranybronz érme, rajta „K”, a felső szára levél (a Kuko jele; ha Illés mást szeretne, `maskot/erme_blender.py`). A lecke végén és küldetés átvételekor az érmék kiugranak, pörögve a számlálóba repülnek, emelkedő csengéssel (`Erme` a web/index.html-ben; `web/erme*.webp`, `web/nevetes/erme*.mp3`, CC0, `maskot/erme_csomagol.py`). A nagy érme koppintásra pördül. A KUK-kártya a lecke végén feljebb került, hogy görgetés nélkül látsszon.

## Ki mit vesz a kabalájának? (2026-12-31, Illés kérése) – ÉLES (`bdd3369`)
- Admin oldal → **🎒 Kabala** fül (csak otthonról / Tailscale-en): mi népszerű, ki mit vett, mit használ most. Vásárlási dátum a 2026-12-31 utáni daraboknál (`vasarlasok` a profilban).
- Ugyanez bárhonnan, csak olvasásra: Én fül → „Ki mit vesz a kabalájának?” (`/tulaj`). Kizárólag Illés profiljában, a hozzá kötött Google-fiókkal igazolva nyílik meg; PIN vagy kód nem elég. A teljes admin oldal kívülről továbbra is zárva.
- E-mail-címet nem tárolunk és nem kérünk a Google-től: a Google-fiók azonosítójának aláírt lenyomata dönt.

## KUK érme végleges rajza és hangkészítés-jelző (2026-12-31, Illés kérése) – KÉSZ a teszt ágon
- Az érme: egyik oldalon ceruzás K, a másikon Lexi félprofilban (Illés választása: „2B”; a „3B”, a babérkoszorús K is tetszett neki). Források: `maskot/erme_mag.py` (domborművek), `erme_blender.py`, `erme_csomagol.py`. **Az érme rajzán egyeztetés nélkül ne változtass.**
- Leckében keskeny sáv mutatja, hány hang van kész (`HangSav`, `/api/cel/<id>/hang/<lecke>`), és Lexi is szól, hogy még készül a hangja. A hiányzó hangok készítését a megnyitás is elindítja.
- A telefon a hangot átküldheti máshová (autós kijelző, fülhallgató); erről az app nem tud.
