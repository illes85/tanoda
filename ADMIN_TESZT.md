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

## 6. Automatikus frissítés (egyszeri beállítás, utána senkinek nem kell kézzel frissítenie)
A felhős Claude a GitHubra tölt fel; a laptop 5 percenként maga ellenőrzi, és ha új kód van, lehúzza és újraindítja a szolgáltatást.
- **Teszt** a `teszt` ágat követi, az **éles** a `main` ágat. Az éles tehát csak akkor változik, ha Illés jóváhagyásával a `main`-re kerül valami.
- Ha éppen fut háttérmunka (lecke-készítés), vár a következő körig; ha az új változat nem indul el, magától visszaáll az előzőre (és nem próbálkozik vele újra, amíg új kód nem jön). Napló: `~/apps/auto_frissit.log`.
- Ha a mappában helyi, nem mentett változás van, a frissítést kihagyja (a naplóba írja).

Beállítás (egyszer):
```bash
mkdir -p ~/.config/systemd/user
cp ~/apps/tanoda-teszt/systemd/tanoda-autofrissit@.service ~/apps/tanoda-teszt/systemd/tanoda-autofrissit@.timer ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now tanoda-autofrissit@teszt.timer tanoda-autofrissit@eles.timer
loginctl enable-linger "$USER"      # a laptopon bejelentkezés nélkül is fusson
systemctl --user list-timers | grep tanoda
```
**Karbantartás-felirat (2026-12-30):** újraindítás közben a port helyén a `karbantartas.py` „Rövid karbantartás” oldala felel (503). Az új szerver induláskor magától visszakéri tőle a portot, az oldal magától visszatér; aki épp tanul, annál egy kis sáv jelenik meg, és a mentés magától újra elmegy. Beállítani nem kell semmit. Kézi újraindításhoz: `cd <mappa> && python3 karbantartas.py <port> & sleep 1; systemctl --user restart <szolgáltatás>`.

Kipróbálás kézzel: `~/apps/tanoda-teszt/auto_frissit.sh teszt && tail -3 ~/apps/auto_frissit.log`
(A szkript az éles mappát is kezeli: az `eles` mód a `~/apps/tanoda` mappát és a `main` ágat frissíti, de maga a szkript a teszt-mappából fut, így nem kell hozzá az élesre semmit előre feltenni.)

## 7. Elérés kívülről (nyilvános webcím) – meghívókóddal
A szerver a laptopon marad, a hang és a leckék ott készülnek; kívülről alagúton át érhető el. **Először a teszt-példányt** tegyük elérhetővé, az élesre csak később.
- **Meghívókód-kapu (csak az internet felől érkezőkre; a tailnet és a házi hálózat kód nélkül belép):** ha a szolgáltatásban be van állítva a `TANODA_MEGHIVO`, az oldal csak a kód beírása után nyílik meg (süti, 1 évig; 5 hibás kód után 10 perc várakozás IP-nként). Nincs beállítva = nincs kapu (mint eddig, házi hálózat / tailnet). A kódot **csak a laptopon** állítsd be (a szolgáltatás beállításában), a tárolóba ne kerüljön, és Illéssel egyeztesd. A kód megváltoztatása kijelentkezteti a régi belépéseket.
- **Alagút (javaslat: Tailscale Funnel, mert a Tailscale már megvan):** a Funnel csak a 443, 8443 és 10000-es portot engedi. A teszthez pl. a 10000-es port: `tailscale funnel --bg --https=10000 http://127.0.0.1:8091` (a pontos parancsot a `tailscale funnel --help` mutatja, verziónként eltérhet). A Funnelt a Tailscale admin felületén (tailnet-szabályzat) engedélyezni kell. A nyilvános cím: `https://kisfonok.tail4d6ec9.ts.net:10000`.
- Az alagút mögött a szerver a kérő valódi IP-jét a proxy fejlécéből (`CF-Connecting-IP` / `X-Forwarded-For`) veszi; ez a hibás PIN/kód-korlátozáshoz kell.
- Ellenőrzés kívülről (mobilnetről, Tailscale nélkül): a cím a kapu-oldalt mutatja; rossz kódra hibát ad; jó kód után megnyílik az app.
- **A laptopnak be kell lennie kapcsolva és nem altatódhat**, különben az oldal nem érhető el (és az automatikus frissítés sem fut).

## 8. Saját aldomain Cloudflare Tunnellel (kukoteszt.szilab.hu → teszt, később kuko… → éles)
Előfeltétel (Illés végzi): a `szilab.hu` Cloudflare-fiókban van, a névszerverek átállítva (aktív), az aldomain neve eldöntve.
A laptopon (admin):
```bash
# cloudflared telepítése (Debian/Ubuntu): https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/
cloudflared tunnel login                       # böngészőben engedélyezés, Illés Cloudflare-fiókjával
cloudflared tunnel create kuko
cloudflared tunnel route dns kuko kukoteszt.szilab.hu
cat > ~/.cloudflared/config.yml <<'YML'
tunnel: kuko
credentials-file: /home/<FELHASZNÁLÓ>/.cloudflared/<TUNNEL-ID>.json
ingress:
  - hostname: kukoteszt.szilab.hu
    service: http://127.0.0.1:8091
  - service: http_status:404
YML
sudo cloudflared service install               # rendszerindításkor automatikusan induljon
```
- Az éles aldomain később: `cloudflared tunnel route dns kuko <éles-név>` + egy újabb `ingress` sor `http://127.0.0.1:8090`-re (ezt csak Illés jóváhagyásával).
- A tunnel-azonosító fájlja titok: ne kerüljön a tárolóba.
- A szolgáltatásban (`tanoda-teszt`) a `TANODA_KAPU=1` legyen beállítva (jelentkezés + jóváhagyás), hogy az oldal ne legyen szabadon nyitva.
- Ellenőrzés mobilnetről: `https://kukoteszt.szilab.hu` a kapu-oldalt mutatja.

## 9. Az éles példány az internetre (kuko.szilab.hu) – Illés jóváhagyta (2026-12-06)
Cél: Illés bárhonnan, admin nélkül használja a saját profilját. A védelem: meghívókód-kapu + PIN a profilján.
1. A `tanoda` (éles, 8090) szolgáltatásba: `TANODA_KAPU=1` és `TANODA_MEGHIVO=<Illéssel egyeztetett, könnyen megjegyezhető kód>` (csak a laptopon, a tárolóba ne kerüljön). Újraindítás.
2. DNS-útvonal és bejegyzés a már meglévő alagúthoz (`~/.cloudflared/config.yml`), a `http_status:404` sor ELÉ:
```bash
cloudflared tunnel route dns kuko kuko.szilab.hu
# config.yml ingress-be:
#   - hostname: kuko.szilab.hu
#     service: http://127.0.0.1:8090
sudo systemctl restart cloudflared
```
3. Ellenőrzés mobilnetről: `https://kuko.szilab.hu` a kapu-oldalt mutatja; a kóddal megnyílik; a profilválasztóban Illés profilja látszik.
4. Illés a saját profiljára tegyen PIN-t (a profilválasztóban / beállításokban), mert az éles adat az internetről is elérhető.
5. Az admin oldal az internet felől továbbra sem érhető el (csak tailnet).
