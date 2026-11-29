# Teszt-példány beállítása (az admin, a laptopon – egyszeri)

Cél: egy második Tanoda a 8091-es porton, **külön adattal**, "tesztoldal" címkével. Az éles (`~/apps/tanoda`, 8090) nem változik.
Az éles szolgáltatás beállítását (`systemctl --user cat tanoda`) vedd mintának: ha eltér az itteniektől (pl. venv, környezeti változók), a tesztnél is úgy legyen.

## 1. Mappa és kód
```bash
cd ~/apps
git clone https://github.com/illes85/tanoda.git tanoda-teszt
cd tanoda-teszt
git checkout -B teszt origin/teszt 2>/dev/null || git checkout -B teszt origin/main
# az éles példányhoz hasonlóan a szimbolikus hivatkozások (hangmodellek, venv):
ln -s "$(readlink -f ../tanoda/venv)" venv
ln -s "$(readlink -f ../tanoda/hangmodellek)" hangmodellek
```
(Ha a `../whisper` hivatkozás is kell, azt is ugyanígy másold az éles mellől.)

## 2. Teszt-adat (az élesről másolt minta)
```bash
mkdir -p ~/apps/tanoda-teszt-adat
cp -r ~/apps/tanoda-adat/. ~/apps/tanoda-teszt-adat/
```
Ezt később is újra lehet csinálni, ha friss mintaadat kell (előbb állítsd le a tesztet). Az éles adatot a teszt sosem érinti.

## 3. Szolgáltatás
`~/.config/systemd/user/tanoda-teszt.service` – az éles `tanoda.service` másolata ezekkel a különbségekkel:
```ini
WorkingDirectory=%h/apps/tanoda-teszt
Environment=TANODA_ADAT=%h/apps/tanoda-teszt-adat
Environment=TANODA_PORT=8091
Environment=TANODA_CIMKE=tesztoldal
```
Az `ExecStart` ugyanaz, mint az élesé. Majd:
```bash
systemctl --user daemon-reload
systemctl --user enable --now tanoda-teszt
systemctl --user is-active tanoda-teszt
```

## 4. Elérés a tailnetről (mint az élesnél, csak más port)
Az éles `:8443` mintájára, a 8091-hez pl. a `:8444`:
```bash
tailscale serve --bg --https=8444 http://127.0.0.1:8091
```
Cím: `https://kisfonok.tail4d6ec9.ts.net:8444`. Ellenőrzés: a lap jobb felső sarkában kis narancs "tesztoldal" címke látszik.

## 5. Mindennapi használat
- Teszt frissítése: `~/apps/tanoda-teszt/teszt_frissit.sh` (a `teszt` ágat húzza le; más ághoz: `./teszt_frissit.sh <ágnév>`).
- Ha Illés jóváhagyta: éles frissítés a megszokott `~/apps/tanoda/frissit.sh`.
- Hibanapló: `python3 naplo.py` (éles: `TANODA_ADAT=~/apps/tanoda-adat python3 naplo.py`; teszt: `TANODA_ADAT=~/apps/tanoda-teszt-adat python3 naplo.py`).
- A teszt-példány nem szólhat vissza az élesnek: ha az emlékeztetők (értesítések) a tesztben is elindulnának, ellenőrizd, hogy ne küldjön duplát.
