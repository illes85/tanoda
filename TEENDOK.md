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
