# Kuko – a tanítás módszertanának fejlesztése (javaslat, 2026-12-17)

Illés észrevétele: minden tananyagnál ugyanazok a sémák, gyakorlatok és próbák ismétlődnek. Cél: a témához, a tudásszinthez és a tanuló hibáihoz igazított, változatos lecke- és gyakorlattípusok.

## 1. Mi a gond most (a kódból)
- Egyetlen `LECKE_PROMPT` készít minden leckét. Mindenhol ugyanaz a váz: **bevezető (≤120 szó) → kb. 8–15 gyakorlat könnyűtől nehezebbig**, "legalább 3–4 fajta típus". Az AI a típusokat maga válogatja, ezért a teszt, kitöltés, párosítás, igaz/hamis ugyanazokban az arányokban jön vissza, témától függetlenül.
- Van 19 gyakorlat- és ábratípus (teszt, ird, parosit, rendez, igazhamis, kitolt, hibakereso, hallgat, mondd, tabla, jelenet, rajz, folyamat, tablazat, osszehasonlit, idovonal, kapcsolat, diagram, ora), de a **leckeszerkezet** (a lecke íve) mindig ugyanaz.
- A tudásszint csak a szövegben jelenik meg (a prompt "szint" mezője), a gyakorlatok fajtáján és sorrendjén nem.

## 2. Mit mutat a kutatás (röviden)
- **Felidézés (retrieval) és kitett példák:** a próbaszerű felidézés általában jobb, mint az újraolvasás, de ha a tanuló nem tud válaszolni és nincs visszajelzés, hasznavehetetlen vagy káros. A **kidolgozott példa (worked example)** kezdőknél gyakran jobb, mint a feladatmegoldás. Matekban a felidézés bizonysága gyengébb.
- **Keverés (interleaving):** a különféle feladattípusok keverése átlagban kb. fél szórásnyi javulást adott a végső teszten, de nagyon változó (néha megszűnik vagy megfordul).
- **Időbeli elosztás (spacing):** kicsi-közepes, de stabil hatás (g≈0,28 matekban).
- **Duolingo:** a korai szinteken felismerés, később felidézés és előállítás; a nehézséget a teljesítményhez igazítja ("kívánatos nehézség"); korábbi anyagot visszakevernek a későbbi leckékbe.
- **Brilliant:** nincs videó, minden interaktív: mozgatsz, kipróbálsz, becslést adsz, stratégiát választasz; azonnali, a gondolatmenetet segítő visszajelzés; keverik a feladattípusokat, hogy a tanuló döntse el, melyik módszer kell.
- Következtetés: **nincs egyetlen legjobb gyakorlat**, a hatás a tartalomtól és a tanuló szintjétől függ. Ezért kell témánként és szintenként más lecke-recept.

## 3. Javaslat: lecke-receptek tudástípusonként
A tananyag létrehozásakor a rendszer (kóddal vagy egy rövid AI-hívással, egyszer) besorolja a tanfolyamot egy tudástípusba, és a lecke-recept ebből jön:

| Tudástípus | Példák | Lecke íve | Domináns gyakorlatok |
|---|---|---|---|
| **Nyelv** | angol, német | mintamondat → hallás → megértés → átalakítás → beszéd | hallgat, mondd, rendez, kitolt, párbeszéd-szerepjáték (új), fordítás mindkét irányba (új) |
| **Fogalom, tény** | történelem, biológia, AI-ismeretek | ok-okozat történet → besorolás → összekapcsolás | kapcsolat, idővonal, osszehasonlit, igazhamis, "melyik nem illik" (új) |
| **Eljárás, matek** | szöveges feladat, programozás | kidolgozott példa → hiányos példa → önálló | lépésrendezés, hibás megoldás javítása (új), "mi a következő lépés" (új), számolás |
| **Készség, gyakorlat** | főzés, fotózás, hangszer | cél → lépések → helyzet-döntés → önellenőrzés | helyzetfeladat/forgatókönyv (új), gyakorlati kihívás kipipálással (új), önértékelés |
| **Stratégia, játék** | sakk, szabályjáték | minta → állás-felismerés → saját döntés | tabla, jelenet, "melyik lépés jobb" (új) |
| **Önismeret, szokás** | érzelmi intelligencia, szokásépítés | észlelés → helyzet → napi mini-gyakorlat | szituáció-választás (új), naplózó kérdés (új), mini-kihívás |

## 4. Új gyakorlattípusok (a kutatás és a Duolingo/Brilliant alapján)
1. **Hibás megoldás javítása:** adott egy elrontott lépéssor, a tanuló megkeresi és javítja.
2. **Szituáció-választás (forgatókönyv):** rövid helyzet, 3 döntés, mindegyiknek következménye van.
3. **Párbeszéd-szerepjáték:** a lecke szereplője kérdez, a tanuló választ vagy ír (nyelv, szokás).
4. **"Melyik nem illik":** kategória és kakukktojás (fogalmak).
5. **Becslés/csúszka:** a tanuló becsül, majd látja a helyes értéket és a miértet.
6. **Hiányos kidolgozott példa:** a lépések nagy része kész, a tanuló pótolja a hiányzót (nehézség szerint egyre kevesebb kész rész).
7. **Gyors ismétlő kör (spaced):** a korábbi leckék kártyái keverve (már részben van: kártyák, `felidez`).
8. **Kihívás-kártya:** valós életbeli mini-feladat ("ma csináld meg, és pipáld ki").

## 5. Személyre szabás (Illés kérése: témához, szinthez, hibákhoz, meglepetés)
- **Témához:** a lecke-recept (3. pont) és a témához illő új típusok.
- **Szinthez:** kezdőnek több vezetés (kidolgozott példa, hiányos példa), haladónak kevesebb segítség és nehezebb, vegyes feladat. A kód dönti el, mennyi legyen az egyes fajtákból, nem az AI.
- **Hibákhoz:** a hibás gyakorlatokat és kártyákat több, más fajtájú gyakorlatban hozza vissza (ugyanazt a tudást más módon kérdezi), a gyenge pontok aránya nő.
- **Meglepetés:** minden 4–5. leckében egy váratlan, játékos típus ("gyorsaság-kör", "kakukktojás", "mini-kihívás"), hogy ne váljon egyformává.

## 6. Hogyan építjük (kis lépések, mindegyik tesztágon)
1. **Mérés előbb:** kimutatás, melyik tanfolyamban hány típus és milyen arányban fordul elő (admin oldalon). Így látjuk az egyformaságot, és később a javulást.
2. **Recept a promptba:** a kód a tudástípus és szint alapján megadja a leckének a típuskeverék arányait, az AI csak kitölti. Ez tokent is spórol.
3. **2–3 új gyakorlattípus:** hibás megoldás javítása, szituáció-választás, kakukktojás (ezek új típusként a lejátszóba, a kiértékelés kóddal).
4. **Szint- és hibaalapú keverés:** az arányokat a tanuló eredményei állítsák.
5. **Meglepetés-lecke:** minden 4–5. leckében.
6. **Visszacsatolás:** a lecke utáni "milyen volt?" kérdés kiegészül: "unalmas / változatos?", hogy mérhető legyen.

Források: [Duolingo EDM21](https://educationaldatamining.org/EDM2021/virtual/static/pdf/EDM21_paper_230.pdf), [Duolingo review exercises](https://blog.duolingo.com/review-exercises-help-measure-learner-recall), [Brilliant: how it teaches math](https://brilliant.org/resources/choosing-brilliant/how-brilliant-teaches-math/), [meta-analysis, tanulási stratégiák](https://pmc.ncbi.nlm.nih.gov/articles/PMC10950551), [Springer: tanulási technikák](https://link.springer.com/10.1007/s10648-021-09595-9).

## 7. Állapot (2026-12-18)
- **Kész (1–2. lépés):** `modszer.py`: tudástípus (kóddal), szint, típuskeverék és lecke-ív recept; a `LECKE_PROMPT` a receptet kapja (`{recept}`), a lecke eltárolja a tudástípusát (`recept`). Minden 5. lecke meglepetés-gyakorlatot kap. A gyenge elemeket más típussal hozza vissza.
- **Kész:** admin „🎯 Tartalom-minőség” fül: gyakorlat-változatosság tanfolyamonként (típus-eloszlás, fajták száma, legnagyobb arány, 0–100 pont).
- **Még hátra:** 3. lépés (új gyakorlattípusok: hibás megoldás javítása, szituáció-választás, kakukktojás külön típusként stb.), 4. lépés (az arányok a tanuló eredményei szerint változnak), 6. lépés (lecke utáni „változatos volt?” kérdés).
- **Nincs kipróbálva:** az AI-val készült valódi lecke (a felhős környezetben nem fut `claude -p`). A recept formázása és az admin kimutatás ki van próbálva, a lecke minőségét a teszt-példányon új tanfolyammal kell megnézni.
