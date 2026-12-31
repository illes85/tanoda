// Rexi, a Tanoda 3D dínó-kabalája: szemüveges, könyves kis dínó, akinek a tanulás a mindene. (Bársonyos, mentazöld bunda, nagy szemek; a test formái a Blender-modellből jönnek: /rexi.glb, ha nem töltődik be, marad az egyszerű forma.)
// A lapi.src.js hívja: epitDino() építi a modellt, dinoFrissit() állítja be az aktuális pózt (állapot: data-a).
import { regiTaskaKi, taskaEpit, taskaFrissit } from "./taska.js";
import { kiegEpit, kiegFrissit, FEDO } from "./kiegeszito.js";
import { UVEG } from "./szinpad.js";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { arcFormaz, arcEpit } from "./arc.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const sima = (a, b, k) => a + (b - a) * k;
const KAR_HOSSZ = 0.62;                        // a kar hossza a vállponttól a kézig
const VALL_L = V(-0.82, 0.4, 0.32), VALL_R = V(0.82, 0.4, 0.32);   // vállak a törzs koordinátáiban

// Pózok: kéz-célpontok (törzs-koordináta), könyv helye/dőlése, arc. A smooth-olt értékek követik a célt.
const P = {
  idle:    { hL: [-0.52, 0.0, 0.84], hR: [0.52, 0.0, 0.84], bk: [0, -0.02, 0.9], bkR: [-0.12, 0, 0], szem: 1, sy: 0, ssz: 0, mosoly: 1, nyit: 0, nx: 0, ny: 0, fRx: 0, fRz: 0, tRx: 0, farok: 1 },
  olvas:   { hL: [-0.54, 0.34, 0.86], hR: [0.54, 0.34, 0.86], bk: [0, 0.3, 0.97], bkR: [-0.55, 0, 0], szem: 0.82, sy: 0, ssz: 0, mosoly: 0.7, nyit: 0, nx: 0, ny: -0.6, fRx: 0.2, fRz: 0, tRx: 0.04, farok: 0.6 },
  beszel:  { hL: [-0.54, 0.16, 0.86], hR: [0.54, 0.16, 0.86], bk: [0, 0.12, 0.97], bkR: [-0.5, 0, 0], szem: 0.95, sy: 0.02, ssz: 0, mosoly: 1, nyit: 0, nx: 0, ny: -0.2, fRx: 0.08, fRz: 0, tRx: 0, farok: 1.2 },
  orul:    { hL: [-1.3, 1.45, 0.4], hR: [1.3, 1.45, 0.4], bk: [0, 0.2, 1.0], bkR: [-0.2, 0, 0], szem: 0.58, sy: 0.1, ssz: -0.12, mosoly: 1, nyit: 1, nx: 0, ny: 0.1, fRx: -0.12, fRz: 0, tRx: -0.05, farok: 3 },
  szomoru: { hL: [-0.5, 0.0, 0.84], hR: [0.5, 0.0, 0.84], bk: [0, -0.02, 0.9], bkR: [-0.25, 0, 0], szem: 0.82, sy: -0.03, ssz: 0.45, mosoly: -1, nyit: 0, nx: 0, ny: -0.55, fRx: 0.3, fRz: 0, tRx: 0.12, farok: 0.15 },
  gondol:  { hL: [-0.7, -0.1, 0.92], hR: [0.5, 0.75, 0.84], bk: [-0.56, -0.05, 1.06], bkR: [-0.1, -0.22, 0.15], szem: 1, sy: 0.05, ssz: 0.14, mosoly: 0.2, nyit: 0, nx: 0.7, ny: 0.6, fRx: 0, fRz: -0.16, tRx: 0, farok: 0.5 },
  tanit:   { hL: [-0.7, -0.1, 0.92], hR: [1.1, 1.0, 1.0], bk: [-0.56, -0.05, 1.06], bkR: [-0.1, -0.22, 0.15], szem: 1, sy: 0.04, ssz: 0, mosoly: 1, nyit: 0.3, nx: 0.35, ny: 0, fRx: -0.03, fRz: 0.1, tRx: 0, farok: 1.4 },
  figyel:  { hL: [-0.7, -0.1, 0.92], hR: [1.12, 1.0, 0.3], bk: [-0.56, -0.05, 1.06], bkR: [-0.1, -0.22, 0.15], szem: 1.12, sy: 0.06, ssz: 0, mosoly: 0.3, nyit: 0.25, nx: 0.3, ny: 0.05, fRx: 0, fRz: -0.2, tRx: 0, farok: 0.7 },
  alszik:  { hL: [-0.5, -0.25, 0.7], hR: [0.5, -0.25, 0.7], bk: [0, -0.2, 0.85], bkR: [0.2, 0, 0], szem: 0.06, sy: -0.03, ssz: 0, mosoly: 0.5, nyit: 0, nx: 0, ny: 0, fRx: 0.32, fRz: 0, tRx: 0.08, farok: 0.2 },
};
// Új gesztusok: az alap-póz módosítása; az idő-függő mozgást a dinoFrissit adja hozzá
const ujP = (alap, o) => Object.assign(JSON.parse(JSON.stringify(P[alap])), o);
P.integet = ujP("idle", { hR: [1.05, 1.25, 0.5], mosoly: 1, nyit: 0.3, fRz: 0.08, farok: 1.6 });
P.tapsol = ujP("idle", { hL: [-0.3, 0.4, 1.05], hR: [0.3, 0.4, 1.05], szem: 0.7, mosoly: 1, nyit: 0.5, farok: 2 });
P.tancol = ujP("orul", { hL: [-1.1, 1.0, 0.5], hR: [1.1, 1.0, 0.5], szem: 0.7, nyit: 0.6, farok: 3.2 });
P.forog = ujP("orul", { hL: [-1.2, 0.5, 0.2], hR: [1.2, 0.5, 0.2], szem: 0.6, nyit: 0.8, farok: 3.5 });
P.edz = ujP("idle", { hL: [-1.05, 0.85, 0.55], hR: [1.05, 0.85, 0.55], sy: -0.05, ssz: -0.3, mosoly: 1, nyit: 0, fRx: -0.1, tRx: -0.08, farok: 1.5 });
P.sunyi = ujP("idle", { hL: [-0.42, 0.42, 0.72], hR: [0.42, 0.42, 0.72], szem: 0.72, mosoly: 0.55, sy: -0.05, tRx: 0.07, farok: 1.2 });   // gyanúsan körbepislog, mielőtt elsomfordál
P.oson = ujP("sunyi", { hL: [-0.45, 0.62, 0.85], hR: [0.45, 0.62, 0.85], tRx: 0.2, fRx: -0.1, nx: 0.1 });   // lábujjhegyen oson
P.seta = ujP("idle", { hL: [-0.72, 0.25, 0.4], hR: [0.72, 0.25, 0.4], mosoly: 0.9, farok: 2 });   // séta: a szobából ki, és vissza
P.fut = ujP("idle", { hL: [-0.55, 0.2, 0.9], hR: [0.55, 0.2, 0.9], szem: 0.9, mosoly: 0.8, nyit: 0.4, tRx: 0.16, fRx: 0.05, farok: 3 });
P.bolint = ujP("idle", { mosoly: 1, szem: 0.8, farok: 1.2 });
P.razza = ujP("szomoru", { mosoly: 0.3, ssz: 0.2, ny: 0, farok: 0.4 });
P.bator = ujP("idle", { hR: [0.95, 1.25, 0.75], hL: [-0.5, 0.0, 0.84], sy: -0.04, ssz: -0.2, mosoly: 1, nyit: 0.2, fRx: -0.08, farok: 2 });
P.nyujtozik = ujP("idle", { hL: [-1.0, 1.55, 0.2], hR: [1.0, 1.55, 0.2], szem: 0.35, mosoly: 0.4, nyit: 1, fRx: -0.35, tRx: -0.12, farok: 0.8 });
P.szalutal = ujP("idle", { hR: [0.62, 1.45, 0.75], mosoly: 1, sy: -0.03, ssz: -0.15, fRx: -0.06, farok: 1.4 });
P.taska = ujP("orul", { hL: [-1.0, 0.45, 0.35], hR: [1.0, 0.45, 0.35], szem: 1.02, nyit: 0.35, farok: 2.4 });   // megfordul, és megmutatja a táskáját
P.kotor = P.kotorasz = P.elohuz = P.gyorskotor = ujP("idle", { szem: 1.05, sy: 0.05, mosoly: 1, nyit: 0.15, farok: 2.6 });   // maga elé veszi a táskáját, kotorászik, és előhúzza az új könyvet
const KOTOR = { kotor: (t) => t, kotorasz: (t) => Math.min(t, 1.3), elohuz: (t) => t + 2.7, gyorskotor: (t) => (t < 1.5 ? t : t + 1.2) };
// várakozás közben: keresgél, jegyzetel, a ceruzáját rágcsálva töpreng
P.keresgel = ujP("idle", { hR: [0.72, 1.32, 0.95], szem: 1.08, sy: 0.08, mosoly: 0.5, nyit: 0.12, farok: 1.6 });
P.jegyzetel = ujP("idle", { hL: [-0.56, 0.0, 0.95], hR: [0.3, 0.2, 1.24], bk: [0, 0.0, 1.0], bkR: [-1.0, 0, 0], mosoly: 0.8, farok: 1.4 });
P.ragcsal = ujP("gondol", { hR: [0.72, 0.72, 1.12], szem: 1.02, sy: 0.08, ssz: 0.18, mosoly: 0.15, farok: 0.8 });
P.ijed = ujP("idle", { hL: [-0.62, 1.0, 0.85], hR: [0.62, 1.0, 0.85], szem: 1.34, sy: 0.16, ssz: 0.16, mosoly: -0.5, nyit: 1, fRx: -0.06, farok: 0.3 });
P.csodalkozik = ujP("idle", { hL: [-0.85, 0.75, 0.75], hR: [0.85, 0.75, 0.75], szem: 1.28, sy: 0.12, ssz: -0.05, mosoly: 0, nyit: 1, fRx: -0.1, farok: 1.8 });
// Újabb mozgáscsomagok: érzelmek és helyzetek (az idő-függő mozgást a dinoFrissit adja hozzá)
P.buszke = ujP("idle", { hL: [-0.95, 0.12, 0.5], hR: [0.95, 0.12, 0.5], szem: 0.88, sy: -0.02, ssz: -0.1, mosoly: 1, fRx: -0.16, tRx: -0.1, farok: 1.8 });
P.szegyenlos = ujP("idle", { hL: [-0.5, -0.1, 0.86], hR: [0.72, 1.5, 0.7], szem: 0.7, ssz: 0.3, mosoly: 0.5, nx: -0.3, ny: -0.55, fRx: 0.28, fRz: 0.14, tRx: 0.06, farok: 0.6 });
P.izgul = ujP("idle", { hL: [-0.22, 0.2, 0.98], hR: [0.22, 0.2, 0.98], szem: 1.15, sy: 0.07, ssz: 0.2, mosoly: 0.2, nyit: 0.1, farok: 2.6 });
P.bocsi = ujP("szomoru", { hL: [-0.5, -0.1, 0.86], hR: [0.62, 1.5, 0.72], ssz: 0.25, mosoly: 0.35, nyit: 0, szem: 0.78, ny: -0.3, fRz: 0.16, farok: 0.5 });
P.kacsint = ujP("idle", { hR: [0.95, 0.9, 0.75], mosoly: 1, szem: 1, nyit: 0.15, fRz: -0.1, farok: 1.6 });
P.szeret = ujP("idle", { hL: [-0.34, 0.4, 1.02], hR: [0.34, 0.4, 1.02], szem: 0.5, ssz: -0.15, mosoly: 1, nyit: 0, fRz: 0.12, farok: 2.2 });
P.billeg = ujP("idle", { mosoly: 1, szem: 0.95, farok: 2.4 });
P.oromtanc = ujP("orul", { mosoly: 1, nyit: 0.8, szem: 0.55, farok: 3.4 });
P.figura = ujP("idle", { hL: [-0.9, 0.9, 0.5], hR: [0.9, 0.9, 0.5], szem: 1.1, mosoly: 0, nyit: 0.55, sy: 0.08, fRz: 0.1, farok: 1.4 });
P.meghajol = ujP("idle", { hL: [-0.7, 0.3, 0.7], hR: [0.7, 0.3, 0.7], szem: 0.6, mosoly: 1, farok: 1 });
P.uff = ujP("idle", { hL: [-0.5, -0.1, 0.86], hR: [0.6, 1.5, 0.88], szem: 0.4, mosoly: 0.2, nyit: 0.3, ssz: 0.2, fRx: 0.15, farok: 0.4 });
P.hegyez = ujP("idle", { mosoly: 0.3, szem: 0.62, farok: 0.8 });
P.kacag = ujP("idle", { mosoly: 1, szem: 0.1, nyit: 0.06, sy: 0.09, ssz: 0.02, farok: 2.4 });   // teli szájjal nevet; a száját a hang ütemére a színpad nyitja (st.nyit)
P.kuncog = ujP("idle", { mosoly: 1, szem: 0.5, nyit: 0.25, farok: 1.8 });
// „Bekopog a kijelzőn” (tétlenségkor, közelről): előbb kíváncsian bámul, aztán az öklével háromszor a képernyőre koppint
P.bamul = ujP("idle", { szem: 1.18, sy: 0.07, mosoly: 0.35, fRx: 0.04, tRx: 0.1, farok: 0.8 });
P.les = ujP("idle", { szem: 1.14, sy: 0.05, mosoly: 0.6, farok: 0.9 });   // a közeli jelenetek alapja: nyugodt, figyelő arc
P.kopog = ujP("idle", { hR: [0.62, 1.15, 1.0], szem: 1.1, sy: 0.08, mosoly: 1, nyit: 0.1, fRz: 0.08, tRx: 0.08, farok: 2 });
export const DINO_ALLAPOTOK = Object.keys(P);

// Rexi színváltozatai: bunda, sötétebb (láb) és a szemhéj színe; a Blender-test a /rexi_<név>.glb-ből jön
export const REXI_SZINEK = {
  elenk:   { bor: "#14b36b", sotet: "#0c7a48", hej: "#109a5b", feny: "#8ff0be" },
  smaragd: { bor: "#17995a", sotet: "#0e6a3d", hej: "#13834d", feny: "#7fe0ae" },
  oliva:   { bor: "#86b83c", sotet: "#5a7f26", hej: "#729e33", feny: "#d4f08f" },
  menta:   { bor: "#4fd69c", sotet: "#2f9a6c", hej: "#3cae7c", feny: "#bff5da" },
};
export const rexiSzin = () => (REXI_SZINEK[document.documentElement.dataset.rexiszin] ? document.documentElement.dataset.rexiszin : "elenk");

export function epitDino(anyag) {
  const SZ = REXI_SZINEK[rexiSzin()];
  const g = new THREE.Group();
  // bársony: matt alap + a fény felé eső peremen a bunda világosabb árnyalata (nem fehér, hogy a szín telt maradjon)
  const barsony = (szin, o = {}) => szorHatas(anyag(szin, { roughness: 0.72, clearcoat: 0, sheen: 0.55, sheenRoughness: 0.38, sheenColor: new THREE.Color(SZ.feny), ...o }));
  const bor = barsony(SZ.bor), borSotet = barsony(SZ.sotet), has = barsony("#fff0c4", { sheenColor: new THREE.Color("#fff6d8") });
  const narancs = anyag("#ff8a1f"), feher = anyag("#ffffff", { roughness: 0.12, clearcoat: 1 }), tinta = anyag("#16233a", { roughness: 0.15, clearcoat: 1 });
  const keret = anyag("#33406b", { roughness: 0.25, metalness: 0.25 });
  const D = { bundas: [bor, borSotet], bundak: [], g, kar: [], lab: [], szem: [], szemoldok: [], regi: [] };

  // lábak és nagy lábfejek
  for (const s of [-1, 1]) {
    const l = new THREE.Group(); l.position.set(s * 0.46, 0, 0.1); g.add(l); D.lab.push(l);
    const cs = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.3, 6, 16), bor); cs.position.y = 0.42; l.add(cs);
    const lab = new THREE.Mesh(new THREE.SphereGeometry(0.38, 28, 20), borSotet); lab.scale.set(1, 0.52, 1.35); lab.position.set(0, 0.17, 0.2); l.add(lab);
    for (const dx of [-0.17, 0, 0.17]) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), has); k.position.set(dx, 0.15, 0.62); k.scale.set(1, 0.8, 1.1); l.add(k); }
  }

  // test (squash-pivot a talajon)
  const nyuj = new THREE.Group(); g.add(nyuj); D.nyuj = nyuj;
  const torzs = new THREE.Group(); torzs.position.y = 1.3; nyuj.add(torzs); D.torzs = torzs;
  const test = new THREE.Mesh(new THREE.SphereGeometry(0.92, 40, 30), bor); test.scale.set(1, 1.12, 0.96); torzs.add(test);
  const hasMesh = new THREE.Mesh(new THREE.SphereGeometry(0.78, 36, 26), has); hasMesh.scale.set(0.82, 0.95, 0.5); hasMesh.position.set(0, -0.06, 0.5); torzs.add(hasMesh);
  // hátlemezek (narancs háromszögek), a farok felé csökkenő méretben
  [[0.0, 1.0, -0.55, 0.26], [0.0, 0.55, -0.82, 0.3], [0.0, 0.05, -0.97, 0.28], [0.0, -0.45, -0.95, 0.22]].forEach(([x, y, z, m]) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(m * 0.7, m * 1.5, 14), narancs); c.position.set(x, y, z); c.rotation.x = -0.9 - (0.9 - y) * 0.12; torzs.add(c);
  });
  // farok (3 gömb), jobbra-hátra kunkorodik
  const farok = new THREE.Group(); farok.position.set(0.1, -0.55, -0.7); torzs.add(farok); D.farok = farok;
  [[0.15, -0.05, -0.4, 0.5], [0.55, 0.02, -0.82, 0.36], [0.98, 0.18, -1.12, 0.24]].forEach(([x, y, z, r]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), bor); m.position.set(x, y, z); farok.add(m); });
  const farokCsucs = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 12), narancs); farokCsucs.position.set(1.17, 0.28, -1.22); farokCsucs.rotation.set(-0.5, 0.2, -0.9); farok.add(farokCsucs);

  // fej
  const fej = new THREE.Group(); fej.position.set(0, 1.2, 0.16); torzs.add(fej); D.fej = fej; D.regiArc = [];   // egyszerű arc: csak addig látszik, amíg a modell be nem töltődik
  const koponya = new THREE.Mesh(new THREE.SphereGeometry(0.98, 44, 32), bor); koponya.scale.set(1.06, 0.96, 1.0); fej.add(koponya);
  const orr = new THREE.Mesh(new THREE.SphereGeometry(0.56, 32, 24), bor); orr.scale.set(0.92, 0.62, 0.82); orr.position.set(0, -0.28, 0.74); fej.add(orr);
  for (const s of [-1, 1]) { const n = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), tinta); n.position.set(s * 0.15, -0.12, 1.22); fej.add(n); D.regiArc.push(n); }
  [[0, 1.0, -0.05, 0.2], [0, 0.88, -0.42, 0.22], [0, 0.62, -0.72, 0.18]].forEach(([x, y, z, m], i) => { const c = new THREE.Mesh(new THREE.ConeGeometry(m * 0.75, m * 1.6, 12), narancs); c.position.set(x, y, z); c.rotation.x = -0.35 - i * 0.45; fej.add(c); });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 14), new THREE.MeshBasicMaterial({ color: "#ff7fa3", transparent: true, opacity: 0.7 })); p.scale.set(1.2, 0.72, 0.2); p.position.set(s * 0.72, -0.18, 0.66); p.rotation.y = s * 0.7; fej.add(p); D.regiArc.push(p); }
  const iriszAnyag = irisz(anyag);
  // szemek, pupillák, csillanás; a szemüveg külön csoport (fel tudja tolni a homlokára)
  D.szemuveg = new THREE.Group(); fej.add(D.szemuveg);
  for (const s of [-1, 1]) {
    const cs = new THREE.Group(); cs.position.set(s * 0.45, 0.3, 0.8);
    const fe = new THREE.Mesh(new THREE.SphereGeometry(0.33, 32, 24), feher); fe.scale.set(1.05, 1.15, 0.5); cs.add(fe);
    const pup = new THREE.Group(); pup.position.z = 0.09; cs.add(pup);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.245, 40, 30), iriszAnyag); iris.scale.set(1, 1.05, 0.5); pup.add(iris);
    const pu = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 14), tinta); pu.scale.set(1, 1.05, 0.5); pu.position.z = 0.08; pup.add(pu);
    const hej = new THREE.Mesh(new THREE.SphereGeometry(0.345, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.15), barsony(SZ.hej)); hej.scale.set(1.05, 1.15, 0.56); hej.rotation.x = 0.05; cs.add(hej); D.regiArc.push(hej);
    const k = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), new THREE.MeshBasicMaterial({ color: "#ffffff" })); k.position.set(0.075, 0.085, 0.08); pup.add(k);
    const k2 = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), new THREE.MeshBasicMaterial({ color: "#ffffff" })); k2.position.set(-0.06, -0.05, 0.075); pup.add(k2);
    fej.add(cs); D.szem.push({ csoport: cs, pup });
    // szemüveg-keret + halvány lencse
    const gy = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.04, 12, 44), keret); gy.position.set(s * 0.45, 0.3, 1.0); D.szemuveg.add(gy);
    const lencse = new THREE.Mesh(new THREE.CircleGeometry(0.44, 32), new THREE.MeshBasicMaterial({ color: "#bfe6ff", transparent: true, opacity: 0.12 })); lencse.position.set(s * 0.45, 0.3, 1.01); D.szemuveg.add(lencse);
    const szar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 8), keret); szar.rotation.x = Math.PI / 2; szar.position.set(s * 0.9, 0.3, 0.58); D.szemuveg.add(szar);
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.24, 4, 10), anyag("#1c5a3f", { clearcoat: 0.3 })); b.position.set(s * 0.45, 0.86, 0.62); fej.add(b); D.szemoldok.push(b); D.regiArc.push(b);
  }
  const hid = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.03, 8, 16, Math.PI), keret); hid.position.set(0, 0.36, 1.01); D.szemuveg.add(hid);
  // száj: mosoly (tórusz-ív) és nyitott száj (fél korong + nyelv)
  const szajCs = new THREE.Group(); szajCs.position.set(0, -0.27, 1.15); szajCs.scale.set(0.82, 0.8, 1); szajCs.rotation.x = -0.25; fej.add(szajCs); D.regiArc.push(szajCs);
  const mosoly = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.036, 10, 28, Math.PI), anyag("#16233a", { clearcoat: 0.4 })); mosoly.rotation.z = Math.PI; szajCs.add(mosoly); D.mosoly = mosoly;
  const szaj = new THREE.Group(); szajCs.add(szaj); D.szaj = szaj;
  szaj.add(new THREE.Mesh(new THREE.CircleGeometry(0.29, 28, Math.PI, Math.PI), new THREE.MeshBasicMaterial({ color: "#4a1220" })));
  const nyelv = new THREE.Mesh(new THREE.CircleGeometry(0.13, 20, Math.PI, Math.PI), new THREE.MeshBasicMaterial({ color: "#ff6f8e" })); nyelv.position.set(0, -0.12, 0.004); szaj.add(nyelv);
  szaj.scale.set(1, 0.001, 1);

  // karok (egyenes, rövid „T-rex” kar), a kéz-célpont felé fordítva
  for (const s of [-1, 1]) {
    const k = new THREE.Group(); k.position.copy(s < 0 ? VALL_L : VALL_R); torzs.add(k);
    const cs = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, KAR_HOSSZ - 0.28, 6, 14), bor); cs.position.y = -KAR_HOSSZ / 2 + 0.04; k.add(cs);
    const mancs = new THREE.Group(); k.add(mancs);   // a kéz külön forgatható (az asztalra vagy az üvegre fekszik), a kar nyúlhat
    const kez = new THREE.Mesh(new THREE.SphereGeometry(0.2, 22, 16), bor); mancs.add(kez);
    // három kerek ujj karommal; a tenyér rózsaszín párnái csak akkor látszanak, amikor az üvegre teszi
    for (const [dx, dy] of [[-0.125, -0.15], [0, -0.19], [0.125, -0.15]]) {
      const uj = new THREE.Mesh(new THREE.SphereGeometry(0.092, 16, 12), bor); uj.scale.set(0.9, 1.15, 0.95); uj.position.set(dx, dy, 0.03); uj.userData.sima = true; mancs.add(uj);
      const k2 = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.1, 8), has); k2.position.set(dx * 1.12, dy - 0.12, 0.04); k2.rotation.x = Math.PI; mancs.add(k2);
    }
    const parna = new THREE.Group(); mancs.add(parna); const rozsa = anyag("#ff9db5", { roughness: 0.6, clearcoat: 0.2 });
    for (const [x, y, m] of [[0, 0.03, 0.12], [-0.125, -0.16, 0.055], [0, -0.21, 0.06], [0.125, -0.16, 0.055]]) { const g2 = new THREE.Mesh(new THREE.SphereGeometry(m, 14, 10), rozsa); g2.scale.z = 0.45; g2.position.set(x, y, m > 0.1 ? 0.185 : 0.105); parna.add(g2); }
    mancs.userData.parna = parna; parna.visible = false;
    D.kar.push({ g: k, s, cs, mancs });
  }

  // könyv: két lapfél, a gerincnél hajlik; kívül kék borító (jól elüt a zöld bőrtől és a krémszínű hastól), a lapok szegélye krémszínű
  const c = document.createElement("canvas"); c.width = 128; c.height = 160;
  const x = c.getContext("2d"); x.fillStyle = "#3a5bd9"; x.fillRect(0, 0, 128, 160); x.strokeStyle = "#ffd36b"; x.lineWidth = 5; x.strokeRect(10, 10, 108, 140);
  x.fillStyle = "#ffd36b"; x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 13 : 28, w = i * Math.PI / 5 - Math.PI / 2; x.lineTo(64 + Math.cos(w) * r, 80 + Math.sin(w) * r); } x.fill();
  const lapTex = new THREE.CanvasTexture(c); lapTex.colorSpace = THREE.SRGBColorSpace;
  const konyv = new THREE.Group(); torzs.add(konyv); D.konyv = konyv;
  const lapSzin = anyag("#fffaf0");
  for (const s of [-1, 1]) {
    const h = new THREE.Group(); h.rotation.y = s * 0.38; konyv.add(h);
    const lap = new THREE.Mesh(new RoundedBoxGeometry(0.47, 0.66, 0.1, 2, 0.02), lapSzin); lap.position.set(s * 0.26, 0, -0.07); h.add(lap);
    const bor_ = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.72, 0.05, 3, 0.025), new THREE.MeshStandardMaterial({ map: lapTex, roughness: 0.5 })); bor_.position.set(s * 0.26, 0, 0.0); h.add(bor_);
  }

  // kellékek (állapottól függően tűnnek fel): ünnepi diplomasapka, ötlet-villanykörte, fül mögötti ceruza, könyvjelző szalag
  const kalap = new THREE.Group(); kalap.position.set(0, 0.98, 0.05); fej.add(kalap); D.kalap = kalap;
  const sapkaSzin = anyag("#16233a", { roughness: 0.4 }), arany = anyag("#ffc93d", { roughness: 0.25, metalness: 0.4 });
  const sapkaAlj = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.26, 28), sapkaSzin); sapkaAlj.position.y = 0.06; kalap.add(sapkaAlj);
  const tabla = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.07, 1.5, 2, 0.02), sapkaSzin); tabla.position.y = 0.23; tabla.rotation.y = 0.5; kalap.add(tabla);
  const gomb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), arany); gomb.position.y = 0.28; kalap.add(gomb);
  const zsinor = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.55, 6), arany); zsinor.position.set(0.55, 0.0, 0.2); kalap.add(zsinor);
  const bojt = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), arany); bojt.scale.set(1, 1.5, 1); bojt.position.set(0.55, -0.32, 0.2); kalap.add(bojt);
  kalap.visible = false;
  const villany = new THREE.Group(); villany.position.set(0.05, 1.4, 0.3); fej.add(villany); D.villany = villany;
  D.villanyUveg = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 18), new THREE.MeshStandardMaterial({ color: "#fff3b0", emissive: "#ffd84a", emissiveIntensity: 1.0, roughness: 0.15 })); villany.add(D.villanyUveg);
  const talp = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.14, 12), keret); talp.position.y = -0.27; villany.add(talp);
  for (let i = 0; i < 7; i++) { const w = (i / 6) * Math.PI - Math.PI, r = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.1, 2, 6), new THREE.MeshBasicMaterial({ color: "#ffe066" })); r.position.set(Math.cos(w) * 0.42, -Math.sin(w) * 0.42 + 0.02, 0); r.rotation.z = w + Math.PI / 2; villany.add(r); }
  villany.visible = false;
  const ceruza = new THREE.Group(); ceruza.position.set(1.0, 0.62, 0.0); ceruza.rotation.set(0.1, 0, -0.55); fej.add(ceruza); D.ceruza = ceruza;
  const cTest = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.56, 6), anyag("#c9973f", { roughness: 0.45 })); ceruza.add(cTest);
  const cHegy = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 6), anyag("#f0c79a", { roughness: 0.6 })); cHegy.position.y = -0.35; cHegy.rotation.x = Math.PI; ceruza.add(cHegy);
  const cPont = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.05, 6), tinta); cPont.position.y = -0.44; cPont.rotation.x = Math.PI; ceruza.add(cPont);
  const radir = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.1, 8), anyag("#c98a86", { roughness: 0.7 })); radir.position.y = 0.33; ceruza.add(radir);
  const szalag = new THREE.Mesh(new RoundedBoxGeometry(0.07, 0.34, 0.01, 2, 0.004), anyag("#e5383b", { roughness: 0.6 })); szalag.position.set(0.02, -0.42, 0.05); D.konyv.add(szalag); D.szalag = szalag; szalag.material.color.set("#9c4a3f");

  // vászonkötésű könyv, aranyozott kerettel és a Kuko levelével; a színe a tanfolyamé, tompítva
  D.konyvFest = (sz) => { const c = new THREE.Color(sz), h = {}; c.getHSL(h); c.setHSL(h.h, Math.min(0.42, h.s * 0.5), 0.09 + Math.min(0.06, h.l * 0.1)); x.fillStyle = "#" + c.getHexString(); x.fillRect(0, 0, 128, 160);
    for (let i = 0; i < 160; i += 2) { x.fillStyle = i % 4 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.10)"; x.fillRect(0, i, 128, 1); } for (let i = 0; i < 128; i += 2) { x.fillStyle = i % 4 ? "rgba(255,255,255,.04)" : "rgba(0,0,0,.08)"; x.fillRect(i, 0, 1, 160); }
    x.strokeStyle = x.fillStyle = "#d9b46a"; x.lineWidth = 2.5; x.strokeRect(10, 10, 108, 140); x.lineWidth = 1; x.strokeRect(15, 15, 98, 130); x.beginPath(); x.moveTo(46, 100); x.bezierCurveTo(36, 72, 56, 54, 86, 56); x.bezierCurveTo(90, 86, 74, 106, 46, 100); x.fill(); x.strokeStyle = "#" + c.getHexString(); x.lineWidth = 2; x.beginPath(); x.moveTo(42, 106); x.quadraticCurveTo(60, 86, 76, 68); x.stroke(); lapTex.needsUpdate = true; };
  // kotorászáskor kirepülő holmik: alma, gyűrt papír, radír
  D.kacat = [new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 16), anyag("#e8323f", { roughness: 0.3 })), new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 1), anyag("#ffffff", { roughness: 0.9, clearcoat: 0, flatShading: true })), new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.16, 0.14, 3, 0.04), anyag("#c98a86", { roughness: 0.7 }))];
  const szar_ = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.12, 6), anyag("#6b4423")); szar_.position.y = 0.18; D.kacat[0].add(szar_); D.kacat.forEach((m) => { m.visible = false; g.add(m); });

  // megnyert kiegészítők helye
  const nyakH = new THREE.Group(); nyakH.position.set(0, 0.42, 0.06); nyakH.rotation.x = 0.1; torzs.add(nyakH); D.kieg = kiegEpit(fej, nyakH, anyag, [0.88, 0.9, 2]);

  // puha árnyék
  const cv = document.createElement("canvas"); cv.width = cv.height = 128;
  const ctx = cv.getContext("2d"), gr = ctx.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, "rgba(0,0,0,.42)"); gr.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = gr; ctx.fillRect(0, 0, 128, 128);
  const arnyek = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
  arnyek.rotation.x = -Math.PI / 2; arnyek.position.y = 0.01; g.add(arnyek); D.arnyek = arnyek;

  // lebegő szívek (szeretet-gesztus)
  const szc = document.createElement("canvas"); szc.width = szc.height = 64; const sx = szc.getContext("2d"); sx.fillStyle = "#ff5c8a"; sx.beginPath(); sx.moveTo(32, 56); sx.bezierCurveTo(2, 34, 8, 8, 32, 22); sx.bezierCurveTo(56, 8, 62, 34, 32, 56); sx.fill();
  const szTex = new THREE.CanvasTexture(szc); szTex.colorSpace = THREE.SRGBColorSpace;
  D.szivek = [0, 1, 2].map(() => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: szTex, transparent: true, depthWrite: false })); sp.visible = false; g.add(sp); return sp; });

  // gondolat-pöttyök, könnycsepp
  D.pottyok = [0, 1, 2].map((i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.08 + i * 0.025, 14, 10), new THREE.MeshBasicMaterial({ color: "#ffffff" })); m.position.set(1.2 + i * 0.22, 3.25 + i * 0.18, 0.2); m.visible = false; g.add(m); return m; });
  D.konnyek = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), anyag("#7fd0ff", { roughness: 0.05 })); D.konnyek.scale.set(0.8, 1.2, 0.8); D.konnyek.visible = false; fej.add(D.konnyek);
  D.hatar = { hL: V(...P.idle.hL), hR: V(...P.idle.hR) };
  // a Blender-modell darabjai ezeket az egyszerű formákat váltják le (fej+pofa+tüskék+pofi, törzs+has+hátlemezek, farok, lábak)
  const csere = (cs, szuro) => cs.children.filter((m) => m.isMesh && szuro(m));
  const fejRegi = csere(fej, (m) => m === koponya || m === orr || (m.material === narancs && m.geometry.type === "ConeGeometry") || (m.material.isMeshBasicMaterial && m.material.opacity === 0.7));
  const torzsRegi = csere(torzs, (m) => m === test || m === hasMesh || (m.material === narancs && m.geometry.type === "ConeGeometry"));
  g.updateMatrixWorld(true);
  const nyug = (cs) => g.matrixWorld.clone().invert().multiply(cs.matrixWorld).invert();
  betoltModell(D, { Fej: [fej, fejRegi, nyug(fej)], Torzs: [torzs, torzsRegi, nyug(torzs)], Farok: [farok, farok.children.slice(), nyug(farok)], LabB: [D.lab[0], D.lab[0].children.slice(), nyug(D.lab[0])], LabJ: [D.lab[1], D.lab[1].children.slice(), nyug(D.lab[1])] }, barsony("#ffffff", { vertexColors: true }), anyag);
  return D;
}

// Bársonyos „szőr”-hatás: a felület normálisát a tárgy saját koordinátáiban számolt finom zaj borzolja (nem úszik mozgás közben)
function szorHatas(m) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSzorP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSzorP = position;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vSzorP;
float szorHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float szorZaj(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(szorHash(i), szorHash(i + vec3(1,0,0)), f.x), mix(szorHash(i + vec3(0,1,0)), szorHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(szorHash(i + vec3(0,0,1)), szorHash(i + vec3(1,0,1)), f.x), mix(szorHash(i + vec3(0,1,1)), szorHash(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
{ vec3 q = vSzorP * 140.0; vec3 d = vec3(szorZaj(q) - 0.5, szorZaj(q + 17.3) - 0.5, szorZaj(q + 41.7) - 0.5);
  normal = normalize(normal + d * 0.16); diffuseColor.rgb *= 0.97 + 0.06 * szorZaj(q * 0.6); }`);
  };
  m.customProgramCacheKey = () => "szor";
  return m;
}

// Rexi testének Blender-modellje (/rexi.glb, ~120 KB, meshopt-tömörítve). A darabok világkoordinátában vannak, ezért a csoport nyugalmi helyére számoljuk át.
function betoltModell(D, terkep, anyag, arcAnyag) {
  const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
  l.load("/rexi_" + rexiSzin() + ".glb?v=2", (gltf) => {
    gltf.scene.updateMatrixWorld(true);
    let fejGeo = null;
    for (const [nev, [cs, regi, nyug]] of Object.entries(terkep)) {
      const o = gltf.scene.getObjectByName(nev); let m = null; o && o.traverse((x) => { if (x.isMesh && !m) m = x; });
      if (!m) continue;
      const geo = new THREE.BufferGeometry(); geo.setIndex(m.geometry.index);
      for (const [an, at] of Object.entries(m.geometry.attributes)) {   // a tömörített (egész számos) adatot lebegőpontosra bontjuk
        const t = new Float32Array(at.count * at.itemSize);
        for (let i = 0; i < at.count; i++) for (let j = 0; j < at.itemSize; j++) t[i * at.itemSize + j] = at.getComponent(i, j);
        geo.setAttribute(an, new THREE.BufferAttribute(t, at.itemSize));
      }
      geo.applyMatrix4(m.matrixWorld); geo.computeVertexNormals();   // világ (a modell a talajon áll, mint a dínó)
      geo.applyMatrix4(nyug);   // a csoport nyugalmi helyzetének inverze (a betöltéskor már mozoghat)
      if (nev === "Fej") { arcFormaz(geo); fejGeo = geo; }
      if (nev === "Torzs") regiTaskaKi(geo);
      const uj = new THREE.Mesh(geo, anyag); cs.add(uj); if (nev === "Torzs") D.taska = taskaEpit(cs, uj, arcAnyag); bundaRa(D, uj, nev);
      for (const r of regi) r.visible = false;
    }
    if (fejGeo) D.arc = arcEpit(D, fejGeo, arcAnyag, REXI_SZINEK[rexiSzin()], D.regiArc);
    const karok = []; D.g.traverse((o) => { if (o.isMesh && o.visible && D.bundas.includes(o.material) && !o.userData.sima) karok.push(o); });   // karok, kezek
    karok.forEach((o) => bundaRa(D, o, "kar"));
    D.g.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !o.material.transparent && !o.material.isMeshBasicMaterial) o.castShadow = o.receiveShadow = true; });
    D.modell = true;
  }, undefined, (e) => console.warn("Rexi-modell nem töltődött be, marad az egyszerű forma:", e));
}

function karBeallit(k, vall, cel, max = 1.12, w = 0) {   // w: mennyire kell pontosan elérnie a célt (asztal, üveg)
  const d = cel.clone().sub(vall), hossz = d.length();
  if (hossz < 1e-4) return;
  d.divideScalar(hossz);
  k.g.quaternion.setFromUnitVectors(V(0, -1, 0), d);
  const m = THREE.MathUtils.clamp(hossz / (KAR_HOSSZ + 0.2 - 0.18 * Math.min(1, w)), 0.7, max);   // csak a kar nyúlik, a mancs nem torzul
  k.cs.scale.y = m * (1 + 0.16 * Math.max(0, Math.min(1, m - 1))); k.cs.position.y = (-KAR_HOSSZ / 2 + 0.04) * m; k.mancs.position.y = (-KAR_HOSSZ - 0.02) * m;
}
// A színpadon (közeli jelenet) a mancs iránya: asztalon előre-lefelé, az üvegen felfelé álló tenyér
const mq = new THREE.Quaternion(), mq2 = new THREE.Quaternion(), mm = new THREE.Matrix4();
const TENYER = { okol: mm.clone().makeBasis(V(1, 0, 0), V(0, 0.8, -0.6), V(0, 0.6, 0.8)).multiply(new THREE.Matrix4().makeRotationY(Math.PI)), uveg: mm.clone().makeBasis(V(-1, 0, 0), V(0, -1, 0), V(0, 0, 1)), asztal: mm.clone().makeBasis(V(-1, 0, 0), V(0, 0.25, -0.97), V(0, -0.97, -0.25)) };
function mancsBeallit(k, w, z, uveg, okol, tar) {
  const uv = z > 0.7 || tar, kozel = Math.max(0, Math.min(1, z / uveg)) * Math.min(1, w), lapul = z > 0.7 ? Math.max(0, Math.min(1, (z - uveg + 0.25) / 0.25)) * w : 0;
  k.mancs.userData.parna.visible = uv && w > 0.5 && !okol; k.mancs.scale.set(1 + kozel * 0.35 + lapul * 0.1, 1 + kozel * 0.35 + lapul * 0.1, (1 + kozel * 0.35) * (1 - lapul * 0.35));   // közelebb nagyobb, az üvegen ellapul
  k.mancs.quaternion.identity(); if (w < 0.02) return;
  k.g.getWorldQuaternion(mq).invert(); mq2.setFromRotationMatrix(okol ? TENYER.okol : uv ? TENYER.uveg : TENYER.asztal);
  k.mancs.quaternion.slerp(mq.multiply(mq2), Math.min(1, w));
}

// p: a példány (p.el.dataset.a az állapot, p.dp a simított póz), ido/dt: ms / s, mutato: {x,y,aktiv}, rect: az elem helye
export function dinoFrissit(D, p, ido, dt, mutato, rect, st) {   // st: a közeli jelenet (szinpad.js) állapota, különben üres
  let kot = null, ir = 0, rag = 0, labEmel = 0;
  const el = p.el, a = P[el.dataset.a] ? el.dataset.a : "idle";
  if (!p.dp) { p.dp = JSON.parse(JSON.stringify(P.idle)); p.dState = ""; p.dN = ""; p.dT0 = ido; p.dPis = 2; p.dPisT = -1; p.dNez = { x: 0, y: 0 }; }
  if (a !== p.dState || el.dataset.n !== p.dN) { p.dState = a; p.dN = el.dataset.n; p.dT0 = ido; }
  const t = (ido - p.dT0) / 1000, ossz = ido / 1000, cel = JSON.parse(JSON.stringify(P[a]));
  let ugras = 0, nyom = 0, konyvDobas = 0, fy = 0, gx = 0, gyaw = 0, roll = 0, futas = 0;
  if (a === "orul") {
    const c = t % 1.6, u = c / 0.85;
    if (u < 1) { ugras = Math.sin(Math.PI * u) * 0.34; nyom = u < 0.14 ? u / 0.14 : u > 0.86 ? (u - 0.86) / 0.14 : -0.2 * Math.sin(Math.PI * u); konyvDobas = Math.sin(Math.PI * u); }
    cel.hL[1] += Math.sin(ossz * 13) * 0.12; cel.hR[1] -= Math.sin(ossz * 13) * 0.12;
  } else if (a === "szomoru") { cel.fRz = Math.sin(t * 9) * 0.03 * Math.max(0, 1 - t); }
  else if (a === "beszel") { cel.nyit = 0.1 + 0.6 * Math.abs(Math.sin(ossz * 9.1)) * (0.6 + 0.4 * Math.sin(ossz * 3.3)); cel.nx = Math.sin(ossz * 1.3) * 0.25; }
  else if (a === "olvas") { cel.nx = Math.sin(ossz * 1.6) * 0.8; }
  else if (a === "integet") { cel.hR[0] += Math.sin(ossz * 11) * 0.3; cel.hR[1] += Math.sin(ossz * 5.5) * 0.06; }
  else if (a === "tapsol") { const c = Math.abs(Math.sin(ossz * 7)); cel.hL[0] = -0.08 - 0.4 * c; cel.hR[0] = 0.08 + 0.4 * c; ugras = 0.07 * c; }
  else if (a === "tancol") { const w = Math.sin(ossz * 4.2); gx = w * 0.24; roll = w * 0.13; ugras = Math.abs(Math.sin(ossz * 4.2)) * 0.13; cel.hL[1] = 1.0 + Math.sin(ossz * 8.4) * 0.5; cel.hR[1] = 1.0 - Math.sin(ossz * 8.4) * 0.5; cel.fRz = w * 0.12; }
  else if (a === "forog") { const u = Math.min(1, t / 1.15); gyaw = (1 - Math.pow(1 - u, 3)) * Math.PI * 2; ugras = Math.sin(Math.PI * Math.min(1, t / 0.9)) * 0.42; nyom = t < 0.15 ? t / 0.15 : 0; }
  else if (a === "edz") { const e = Math.max(0, Math.sin(ossz * 5.5)); cel.hL[1] += e * 0.14; cel.hR[1] += e * 0.14; nyom = 0.25 * e; cel.fRx -= e * 0.05; }
  else if (a === "sunyi") { const u = t / 1.5, w = u < 0.12 ? 0 : u < 0.46 ? -1 : u < 0.86 ? 1 : 0; cel.nx = w * 0.9; p.sunyiN = sima(p.sunyiN || 0, w, 1 - Math.exp(-dt * 12)); fy = p.sunyiN * 0.55; nyom = 0.25; }
  else if (a === "oson") { const f = Math.sin(ossz * 7.5); futas = f * 1.25; ugras = 0.05 + Math.abs(f) * 0.05; roll = f * 0.05; cel.hL[1] += f * 0.1; cel.hR[1] -= f * 0.1; const v = Math.sin(Math.max(0, Math.min(1, (t - 0.75) / 0.6)) * Math.PI); fy = -Math.sign(+p.el.dataset.fordul || 1) * v * 0.75; cel.nx = -Math.sign(+p.el.dataset.fordul || 1) * v; }   // útközben egyszer hátrasandít
  else if (a === "seta") { const f = Math.sin(ossz * 8); futas = f; ugras = Math.abs(f) * 0.06; cel.hL[2] += f * 0.45; cel.hR[2] -= f * 0.45; roll = f * 0.06; }
  else if (a === "fut") { const f = Math.sin(ossz * 11); futas = f; ugras = Math.abs(f) * 0.1; cel.hL[2] = 0.9 + f * 0.4; cel.hR[2] = 0.9 - f * 0.4; cel.hL[1] = 0.2 + Math.max(0, f) * 0.3; cel.hR[1] = 0.2 + Math.max(0, -f) * 0.3; roll = f * 0.05; }
  else if (a === "bolint") { cel.fRx = 0.04 + Math.sin(t * 10) * 0.16 * Math.max(0, 1 - t / 0.9); cel.hR[1] = 0.0; }
  else if (a === "razza") { fy = Math.sin(t * 11) * 0.4 * Math.max(0, 1 - t / 1.1); cel.fRz = Math.sin(t * 11) * 0.03 * Math.max(0, 1 - t); }
  else if (a === "bator") { const e = Math.max(0, Math.sin(t * 7)) * Math.max(0, 1 - t / 1.4); cel.hR[1] += e * 0.28; nyom = 0.25 * e; ugras = 0.05 * e; }
  else if (a === "nyujtozik") { const e = Math.min(1, t / 0.8); cel.nyit = 0.2 + 0.8 * Math.sin(Math.min(1, t / 1.6) * Math.PI); cel.fRx = -0.05 - 0.3 * e; cel.szem = 0.9 - 0.55 * Math.sin(Math.min(1, t / 1.6) * Math.PI); }
  else if (a === "szalutal") { cel.hR[0] += Math.sin(t * 9) * 0.04 * Math.max(0, 1 - t / 0.5); }
  else if (a === "taska") { const be = Math.min(1, t / 0.55), ki = Math.max(0, Math.min(1, (t - 2.1) / 0.6)), e = be * be * (3 - 2 * be) - ki * ki * (3 - 2 * ki); gyaw = e * 2.45; if (!st) { roll = Math.sin(t * 9) * 0.07 * e; ugras = Math.abs(Math.sin(t * 9)) * 0.05 * e; } cel.fRz = 0; }
  else if (KOTOR[a]) {   // t2: hol tart a jelenetben; várakozáskor a kotorászás addig tart, amíg kell
    const s3 = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, t2 = KOTOR[a](t);
    kot = { elol: s3((t2 - 0.3) / 0.8) - s3((t2 - 4.3) / 0.75), as: s3((t2 - 1.0) / 0.25) - s3((t2 - 2.75) / 0.25), ki: s3((t2 - 2.8) / 0.55), t: t2, ossz };
    const x = Math.sin(ossz * 13), fent = kot.ki * (1 - s3((t2 - 4.2) / 0.5)); roll = x * 0.045 * kot.as; ugras = t2 > 3.0 && t2 < 3.7 ? Math.sin((t2 - 3.0) / 0.7 * Math.PI) * 0.22 : 0;
    if (t2 < 1.0) { cel.hL = [-1.0, 0.25, 0.35]; cel.hR = [0.75, 0.2, 0.8]; }
    if (kot.as > 0.02) { cel.hL = [-0.32, 0.12 + x * 0.2, 1.25]; cel.hR = [0.32, 0.12 - x * 0.2, 1.25]; cel.fRx = 0.24; cel.ny = -0.8; cel.fRz = Math.sin(ossz * 3) * 0.1; cel.nyit = 0; cel.szem = 0.8; p.nezCel = { x: 0, y: -0.3 }; }
    if (fent > 0.02) { cel.hR = [1.12, 0.95, 0.75]; cel.hL = [-0.75, 0.1, 0.9]; cel.nyit = 0.9; cel.szem = 1.1; cel.sy = 0.12; cel.fRz = -0.08; cel.fRx = -0.05; cel.nx = 0.5; cel.ny = 0.3; p.nezCel = { x: 0.5, y: 0.2 }; }
  }
  else if (a === "keresgel") { const f = Math.sin(t * 1.7); fy = f * 0.45; cel.nx = f * 0.8; cel.fRz = -f * 0.1; roll = f * 0.05; labEmel = Math.sin(t * 6.8) * 0.05; cel.fRx = 0.02 + Math.sin(t * 1.1) * 0.12; }
  else if (a === "jegyzetel") { const fel = (t % 3.4) > 2.5; ir = 1; cel.hR = [0.3 + Math.sin(ossz * 11) * 0.05 + ((t * 0.5) % 1 - 0.5) * 0.2, 0.2 + Math.sin(ossz * 15) * 0.025, 1.24]; cel.fRx = fel ? -0.05 : 0.2; cel.ny = fel ? 0.6 : -0.8; cel.nx = fel ? 0.5 : 0; cel.szem = fel ? 1.08 : 0.85; cel.fRz = fel ? -0.12 : 0.05; if (fel) p.nezCel = { x: 0.4, y: 0.5 }; else p.nezCel = { x: 0, y: -0.2 }; }
  else if (a === "ragcsal") { rag = 1; cel.nyit = 0.1 + 0.12 * Math.abs(Math.sin(ossz * 8)); cel.nx = Math.sin(t * 0.9) * 0.8; cel.fRz = Math.sin(t * 0.9) * 0.13; p.nezCel = { x: Math.sin(t * 0.9) * 0.4, y: 0.5 }; }
  else if (a === "ijed") { roll = Math.sin(ossz * 46) * 0.018 * Math.max(0.25, 1 - t / 1.6); cel.szem = 1.34 + Math.sin(ossz * 20) * 0.02; }   // reszket
  else if (a === "csodalkozik") { nyom = -0.12 * Math.max(0, 1 - t / 0.35); ugras = 0.05 * Math.max(0, 1 - t / 0.25); cel.szem = 1.28 + Math.sin(ossz * 14) * 0.03; }   // a szeme végigfut a soron
  // --- új mozgáscsomagok: időfüggő mozgás (ringás, tánc, grimasz, érzelmek) és a tétlen állapot apró, véletlenszerű mozdulatai
  let kacs = 0, kereszt = 0, szivek = 0, hegy = 0, szemFel = 0;
  const hegyezMozg = (u, f) => { hegy = f; cel.hL = [-0.28, 0.5, 1.0]; cel.hR = [0.3, 0.5 + Math.sin(u * 13) * 0.12, 1.0]; cel.fRx = 0.3 * f; cel.szem = 0.62; cel.mosoly = 0.3; cel.nyit = 0; roll += Math.sin(u * 13) * 0.012; fy += Math.sin(u * 1.4) * 0.3; };
  if (a !== "idle") p.mikro = null;
  if (a === "idle") {
    const w = Math.sin(ossz * 1.1); roll += w * 0.025; gx += w * 0.04; labEmel = w * 0.025;   // lassú súlypont-áthelyezés
    if (p.mikroIdo === undefined) p.mikroIdo = 3 + Math.random() * 3;
    if (!p.mikro) { p.mikroIdo -= dt; if (p.mikroIdo <= 0) p.mikro = { n: ["korbenez", "szemuveg", "kuncog", "nyujtozik", "billeg", "farokcsapkod", "hegyez", "hegyez", "szemuvegfel"][Math.random() * 9 | 0], t0: ossz }; }
    if (p.mikro) {
      const m = p.mikro, u = ossz - m.t0, hossz = { korbenez: 2.8, szemuveg: 1.9, kuncog: 1.6, nyujtozik: 2.4, billeg: 2.6, farokcsapkod: 1.6, hegyez: 5.2, szemuvegfel: 4.2 }[m.n], f = Math.sin(Math.PI * Math.min(1, u / hossz));
      if (m.n === "korbenez") { fy += Math.sin(u * 2.3) * 0.5 * f; cel.nx = Math.sin(u * 2.3) * 0.9 * f; }
      else if (m.n === "szemuveg") { cel.hR = [0.45 + Math.sin(u * 11) * 0.02, 1.42, 1.0].map((v, i) => sima(P.idle.hR[i], v, f)); cel.mosoly = 0.6; }
      else if (m.n === "kuncog") { roll += Math.sin(u * 28) * 0.035 * f; cel.fRz += Math.sin(u * 28) * 0.03 * f; cel.szem = 0.55; cel.mosoly = 1; cel.nyit = 0.2 * f; }
      else if (m.n === "nyujtozik") { for (const kk of ["hL", "hR"]) cel[kk] = P.nyujtozik[kk].map((v, i) => sima(P.idle[kk][i], v, f)); cel.szem = sima(1, 0.35, f); cel.nyit = f; cel.fRx = -0.3 * f; }
      else if (m.n === "billeg") { roll += Math.sin(u * 4.2) * 0.06 * f; gx += Math.sin(u * 4.2) * 0.07 * f; labEmel = Math.sin(u * 4.2) * 0.07 * f; cel.mosoly = 1; }
      else if (m.n === "hegyez") hegyezMozg(u, f);
      else if (m.n === "szemuvegfel") { const e = Math.min(1, u / 0.7) * Math.min(1, Math.max(0, (hossz - u) / 0.7)); szemFel = e; const kez = u < 1.0 || u > hossz - 1.0 ? 1 : 0; cel.hR = [0.45, 1.42, 1.0].map((v, i) => sima(P.idle.hR[i], v, kez)); cel.szem = 1.12; cel.mosoly = 1; cel.nyit = 0.15 * e; }
      else if (m.n === "farokcsapkod") { cel.farok = 3.6; fy += Math.sin(u * 5) * 0.12 * f; }
      if (u > hossz) { p.mikro = null; p.mikroIdo = 4 + Math.random() * 6; }
    }
  } else if (a === "billeg") { const w = Math.sin(ossz * 4.2); roll = w * 0.09; fy = -w * 0.18; gx = w * 0.12; labEmel = w * 0.1; cel.hL[1] += w * 0.12; cel.hR[1] -= w * 0.12; }
  else if (a === "oromtanc") { const w = Math.sin(ossz * 6.5); ugras = Math.abs(w) * 0.22; nyom = Math.max(0, 0.45 - Math.abs(w)) * 0.8; roll = w * 0.1; gyaw = Math.sin(ossz * 2.2) * 0.6; labEmel = w * 0.18; cel.hL = [-1.1, 0.9 + w * 0.75, 0.5]; cel.hR = [1.1, 0.9 - w * 0.75, 0.5]; }
  else if (a === "figura") { fy = Math.sin(ossz * 5) * 0.3; roll = Math.sin(ossz * 3.1) * 0.05; kereszt = 1; cel.nyit = 0.5 + 0.2 * Math.sin(ossz * 7); cel.hL[1] = 0.9 + Math.sin(ossz * 9) * 0.15; cel.hR[1] = 0.9 - Math.sin(ossz * 9) * 0.15; }
  else if (a === "kacsint") { const u = t % 2.4; kacs = u > 0.35 && u < 0.85 ? 1 : 0; cel.hR[1] += Math.sin(t * 6) * 0.05; fy = 0.08; }
  else if (a === "szeret") { szivek = 1; roll = Math.sin(ossz * 3) * 0.04; cel.hL[1] += Math.sin(ossz * 5) * 0.05; cel.hR[1] = cel.hL[1]; }
  else if (a === "izgul") { cel.hL[0] += Math.sin(ossz * 14) * 0.06; cel.hR[0] -= Math.sin(ossz * 14) * 0.06; roll = Math.sin(ossz * 11) * 0.02; ugras = Math.max(0, Math.sin(ossz * 5.5)) * 0.04; labEmel = Math.sin(ossz * 5.5) * 0.05; }
  else if (a === "bocsi") { const d = Math.max(0, 1 - t / 2); fy = Math.sin(t * 5) * 0.12 * d; roll = Math.sin(t * 5) * 0.04 * d; }
  else if (a === "uff") { cel.hR[0] = 0.6 + Math.sin(ossz * 3) * 0.25; cel.nyit = 0.15 + Math.max(0, Math.sin(t * 2)) * 0.3; cel.tRx = 0.06 * Math.sin(t * 2); }
  else if (a === "hegyez") hegyezMozg(ossz, 1);
  else if (a === "bamul") { fy = Math.sin(t * 2.2) * 0.22; cel.fRz = Math.sin(t * 1.6) * 0.16; cel.nx = Math.sin(t * 2.2) * 0.6; }
  else if (a === "kopog") { const u = t - 0.3, e = u >= 0 && u < 1.05 ? Math.pow(Math.sin(Math.PI * ((u % 0.35) / 0.35)), 2) : 0; cel.hR[2] = 1.0 + e * 0.75; cel.hR[1] = 1.15 + e * 0.1; }
  else if (a === "kuncog") { roll = Math.sin(ossz * 28) * 0.035; cel.fRz = Math.sin(ossz * 28) * 0.03; cel.hL[1] += Math.sin(ossz * 28) * 0.05; }
  else if (a === "meghajol") { const u = Math.min(1, t / 1.5); cel.tRx = Math.sin(Math.PI * u) * 0.55; cel.fRx = Math.sin(Math.PI * u) * 0.25; }
  else if (a === "buszke") { nyom = -0.1 + Math.sin(ossz * 1.6) * 0.03; cel.tRx = -0.1 + Math.sin(ossz * 1.6) * 0.02; }
  else if (a === "szegyenlos") { fy = Math.sin(ossz * 1.2) * 0.12; cel.hR[0] = 0.72 + Math.sin(ossz * 3) * 0.04; }
  // nézelődés: ha nem mozog az egér, a pillantás magától vándorol
  if (!mutato.aktiv) { p.nezIdo = (p.nezIdo ?? 0) - dt; if (p.nezIdo <= 0) { p.nezCel = { x: (Math.random() - 0.5) * 1.1, y: (Math.random() - 0.5) * 0.6 }; p.nezIdo = 1.8 + Math.random() * 3; } }
  // pislogás
  p.dPis -= dt; if (p.dPis <= 0) { p.dPisT = 0; p.dPis = 2.5 + Math.random() * 3; }
  let pis = 1; if (p.dPisT >= 0) { p.dPisT += dt; pis = Math.max(0.05, Math.abs(1 - Math.sin(Math.min(1, p.dPisT / 0.16) * Math.PI))); if (p.dPisT > 0.16) p.dPisT = -1; }
  // simítás
  const k = 1 - Math.exp(-dt * 10);
  for (const key of Object.keys(cel)) {
    if (Array.isArray(cel[key])) cel[key].forEach((v, i) => (p.dp[key][i] = sima(p.dp[key][i], v, k)));
    else p.dp[key] = sima(p.dp[key], cel[key], k);
  }
  const Q = p.dp;
  // tekintet az egérre
  const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 3;
  const tx = mutato.aktiv ? Math.max(-1, Math.min(1, (mutato.x - cx) / 400)) : (p.nezCel ? p.nezCel.x : 0), ty = mutato.aktiv ? Math.max(-1, Math.min(1, (cy - mutato.y) / 400)) : (p.nezCel ? p.nezCel.y : 0);
  p.dNez.x = sima(p.dNez.x, tx, k * 0.6); p.dNez.y = sima(p.dNez.y, ty, k * 0.6);

  // --- modell beállítása
  const lel = Math.sin(ossz * 2.2) * 0.5 + 0.5;
  D.g.rotation.order = "YXZ";
  if (st) { D.g.rotation.set(st.dont, gyaw + st.yaw, st.dol); D.g.position.set(st.x + gx, st.y + ugras, st.z); nyom -= st.nyul; p.dNez.x *= 0.6; p.dNez.y *= 0.6; }
  else { p.fordul = (p.fordul || 0) + ((+p.el.dataset.fordul || 0) - (p.fordul || 0)) * (1 - Math.exp(-dt * 9)); D.g.position.set(gx, ugras, 0); D.g.rotation.set(0, gyaw + p.fordul, 0); }   // data-fordul: merre néz séta közben
  D.nyuj.scale.set(1 + nyom * 0.08 - lel * 0.006, 1 - nyom * 0.14 + lel * 0.014 + (ugras > 0.05 ? 0.07 : 0), 1 + nyom * 0.08 - lel * 0.006);
  D.torzs.rotation.set(Q.tRx, p.dNez.x * 0.12, Math.sin(ossz * 1.1) * 0.02 + roll); D.torzs.position.y = 1.3;
  D.fej.rotation.set(Q.fRx - p.dNez.y * 0.16, p.dNez.x * 0.35 + fy, Q.fRz + Math.sin(ossz * 1.3) * 0.015);
  if (st) { D.torzs.position.y -= st.gug * 0.4; D.torzs.rotation.x += st.hajl; D.fej.rotation.x += st.fx; D.fej.rotation.y += st.fy; D.fej.rotation.z += st.fz; }
  for (const sz of D.szem) {
    sz.csoport.scale.y = Math.max(0.06, Q.szem * pis);
    sz.pup.position.set((Q.nx + p.dNez.x * 0.45 + (st ? st.nx : 0)) * 0.13, (Q.ny + p.dNez.y * 0.35 + (st ? st.ny : 0)) * 0.13, 0.09);
  }
  if (kacs) D.szem[1].csoport.scale.y = 0.06;
  if (kereszt) { D.szem[0].pup.position.set(0.075, 0.0, 0.09); D.szem[1].pup.position.set(-0.075, 0.0, 0.09); }
  D.szivek.forEach((sp, i) => { sp.visible = !!szivek; if (szivek) { const u = (ossz * 0.55 + i / 3) % 1; sp.position.set((i - 1) * 0.55 + Math.sin(ossz * 2 + i) * 0.12, 2.5 + u * 1.3, 0.9); sp.scale.setScalar(0.3 + 0.12 * Math.sin(Math.PI * u)); sp.material.opacity = 1 - u * u; } });
  D.szemoldok.forEach((b, i) => { const s = i === 0 ? -1 : 1; b.position.y = 0.86 + Q.sy + (a === "gondol" && s === -1 ? 0.08 : 0); b.rotation.z = Math.PI / 2 + (s === -1 ? 1 : -1) * Q.ssz; });
  D.mosoly.scale.y = Q.mosoly; D.mosoly.position.y = Q.mosoly < 0 ? -0.12 : 0; const nyit = Math.max(Q.nyit, st ? Math.min(1, st.nyit) : 0); D.mosoly.visible = nyit < 0.2;
  D.szaj.scale.y = Math.max(0.001, nyit); D.szaj.visible = nyit > 0.04;
  if (D.szoUj) { const elol = Math.cos(D.g.rotation.y + D.fej.rotation.y) > -0.25; D.szoUj.forEach((o) => (o.visible = elol)); }   // hátulról ne lebegjen a szemöldöke
  if (D.arc) D.arc({ vidam: a === "kacag" && Q.szem < 0.45, mosoly: Q.mosoly, nyit, szem: D.szem.map((x) => x.csoport.scale.y), szoY: D.szemoldok.map((b) => b.position.y - 0.86), szoForg: D.szemoldok.map((b, i) => (b.rotation.z - Math.PI / 2) * (i ? -1 : 1)) });
  // karok + könyv
  const hL = V(...Q.hL), hR = V(...Q.hR);
  if (konyvDobas > 0) { const w = Math.min(1, konyvDobas * 1.6), y = Q.bk[1] + 0.05 + konyvDobas * 0.32; hL.lerp(V(-0.62, y, 1.02), w); hR.lerp(V(0.62, y, 1.02), w); }   // ugrás közben két kézzel emeli a könyvet
  if (st) {   // a kezek a világban rögzített pontokon (asztal széle, üveg) maradnak, miközben a test mozog
    hL.z += st.leng * 0.35; hR.z -= st.leng * 0.35; hL.y += Math.max(0, st.leng) * 0.2; hR.y += Math.max(0, -st.leng) * 0.2;
    D.torzs.updateWorldMatrix(true, false);
    for (const [h, k, w] of [[hL, st.kL, st.kLw], [hR, st.kR, st.kRw]]) if (w > 0.01) h.lerp(D.torzs.worldToLocal(V(...k)), Math.min(1, w));
  }
  karBeallit(D.kar[0], VALL_L, hL, st ? 6 : 1.12, st ? st.kLw : 0); karBeallit(D.kar[1], VALL_R, hR, st ? 6 : 1.12, st ? st.kRw : 0);
  if (D.taska) taskaFrissit(D.taska, dt, st ? st.y + ugras : ugras, roll, (p.kotE = kot ? kot.elol : Math.max(0, (p.kotE || 0) - dt / 0.6)), kot ? Math.sin(ossz * 26) * kot.as : 0);
  kiegFrissit(D.kieg, dt, st ? st.y + ugras : ugras, ossz); const nagyFej = FEDO.includes(D.kieg.fNev);
  D.kar.forEach((k, i) => { if (st) { k.g.updateWorldMatrix(true, false); mancsBeallit(k, i ? st.kRw : st.kLw, (i ? st.kR : st.kL)[2], UVEG, i && st.okol, i && st.tar); } else { k.mancs.quaternion.identity(); k.mancs.scale.setScalar(1); k.mancs.userData.parna.visible = false; } });
  D.konyv.visible = !st || a === "olvas";
  D.konyv.position.set(Q.bk[0], Q.bk[1] + konyvDobas * 0.32, Q.bk[2] + 0.2);
  D.konyv.rotation.set(Q.bkR[0] - konyvDobas * 0.25, Q.bkR[1], Q.bkR[2]);
  D.lab.forEach((l, i) => { l.position.y = (a === "fut" || a === "seta" || a === "oson" ? Math.max(0, i ? -futas : futas) * 0.28 : ugras > 0.05 ? 0.07 : 0) + Math.max(0, i ? labEmel : -labEmel); });
  D.lab.forEach((l, i) => {   // láb: a csípő körül fordul; a színpadon lép, átvetődik, lelóg
    const s = i ? 1 : -1; if (!st) { l.position.set(s * 0.46, l.position.y, 0.1); l.rotation.x = 0; return; }
    const [em, el, sz] = i ? st.lR : st.lL, cy = 0.75 - st.gug * 0.12, hossz = 0.75 - st.gug * 0.12;
    l.rotation.x = sz; l.position.set(s * 0.46, l.position.y + em + cy - hossz * Math.cos(sz), 0.1 + el - hossz * Math.sin(sz));
  });
  D.farok.rotation.y = Math.sin(ossz * (2.5 + Q.farok * 2.2)) * 0.16 * Q.farok; D.farok.rotation.z = Math.sin(ossz * 1.7) * 0.03; D.farok.rotation.x = 0;
  if (st) { D.farok.rotation.y += st.farokY; D.farok.rotation.x = st.farokX; }
  D.pottyok.forEach((m, i) => { m.visible = a === "gondol" || a === "ragcsal"; if (m.visible) m.scale.setScalar(0.5 + 0.5 * Math.max(0, Math.sin(ossz * 3.2 - i * 0.9))); });
  D.konnyek.visible = a === "szomoru"; if (D.konnyek.visible) { const f = (t * 0.9) % 1; D.konnyek.position.set(-0.6, -0.12 - f * 0.4, D.fejZ ? D.fejZ(-0.6, -0.12 - f * 0.4) + 0.06 : 0.78); D.konnyek.scale.setScalar(0.8 * (1 - f * 0.4)); }
  // kellékek: sapka ünnepléskor, villanykörte gondolkodáskor, ceruza mindig (olvasáskor kicsit „ír”), könyvjelző lenge
  const unnep = ["orul", "tancol", "forog", "tapsol", "integet", "edz", "bator", "szalutal", "fut"].includes(a) ? 1 : 0, otlet = ["gondol", "figyel", "csodalkozik"].includes(a) ? 1 : 0;
  p.dKalap = sima(p.dKalap || 0, D.kieg.fNev ? 0 : unnep, k * 0.7); D.villany.position.set(nagyFej ? -1.12 : 0.05, nagyFej ? 1.15 : 1.4, 0.3); p.dVil = sima(p.dVil || 0, otlet, k * 0.9);
  D.kalap.visible = p.dKalap > 0.03; D.kalap.scale.setScalar(Math.max(0.01, p.dKalap)); D.kalap.position.y = 0.98 + (1 - p.dKalap) * 0.6; D.kalap.rotation.z = Math.sin(ossz * 6) * 0.05 * unnep;
  D.villany.visible = p.dVil > 0.03; D.villany.scale.setScalar(Math.max(0.01, p.dVil) * (1 + 0.06 * Math.sin(ossz * 6))); D.villanyUveg.material.emissiveIntensity = 0.7 + 0.5 * Math.sin(ossz * 5) * otlet;
  p.dHegy = sima(p.dHegy || 0, hegy, k * 1.2);
  D.ceruza.position.set(1.0 - 0.55 * p.dHegy, 0.62 - 1.0 * p.dHegy, 0.95 * p.dHegy);
  D.ceruza.rotation.set(0.1 * (1 - p.dHegy), 0, -0.55 + Math.sin(ossz * (a === "olvas" ? 9 : 1.3)) * (a === "olvas" ? 0.07 : 0.03) + p.dHegy * (-0.9 + Math.sin(ossz * 13) * 0.08));
  p.dSzf = sima(p.dSzf || 0, szemFel * (nagyFej ? 0.3 : 1), k * 0.8); D.szemuveg.position.set(0, p.dSzf * 0.5, -p.dSzf * 0.24); D.szemuveg.rotation.x = -p.dSzf * 0.5;
  D.szalag.rotation.z = Math.sin(ossz * 2.1) * 0.08; D.szalag.scale.y = 1 + 0.08 * Math.sin(ossz * 3);
  D.arnyek.scale.setScalar(1 - ugras * 0.35); D.arnyek.material.opacity = 1 - ugras * 0.45; D.arnyek.position.y = 0.01; D.arnyek.visible = true;
  // új könyv a táskából
  const ks = document.documentElement.dataset.konyv || "#3a5bd9"; if (ks !== D.konyvSz && !(kot && kot.t < 0.6)) { D.konyvSz = ks; D.konyvFest(ks); }
  D.konyv.scale.setScalar(1);
  if (kot) {
    const ki = kot.ki, le = Math.max(0, Math.min(1, (kot.t - 4.2) / 0.6));
    if (kot.t < 2.8 || a === "kotorasz") D.konyv.scale.setScalar(Math.max(0.001, 1 - kot.t / 0.3));
    else if (a !== "kotorasz") { const u = 1 - (1 - le) * (1 - le); D.konyv.position.lerpVectors(V(ki * 0.12, -0.3 + ki * 1.16, 1.25), D.konyv.position, u).add(V(ki * 1.12 * (1 - u), 0, -0.15 * ki * (1 - u))); D.konyv.rotation.y += (1 - ki) * 5 + 0.0; D.konyv.rotation.z += -0.16 * ki * (1 - u); D.konyv.scale.setScalar((0.35 + 0.8 * ki) * (1 - u) + u); }
  }
  // ceruza a kézben (jegyzetel) vagy a szájban (rágcsálja)
  p.dIr = sima(p.dIr || 0, ir, k); p.dRag = sima(p.dRag || 0, rag, k);
  if (p.dIr > 0.01) { D.fej.updateWorldMatrix(true, false); D.torzs.updateWorldMatrix(true, false); const c = D.fej.worldToLocal(D.torzs.localToWorld(V(Q.hR[0] + 0.02, Q.hR[1] + 0.27, Q.hR[2] + 0.12))); D.ceruza.position.lerp(c, p.dIr); D.ceruza.rotation.x += (0.45 - D.fej.rotation.x - D.ceruza.rotation.x) * p.dIr; D.ceruza.rotation.z += (-0.45 - D.ceruza.rotation.z) * p.dIr; }
  if (p.dRag > 0.01) { D.ceruza.position.lerp(V(0.3, -0.4 + Math.sin(ossz * 16) * 0.012, D.fejZ ? D.fejZ(0.15, -0.4) + 0.1 : 1.25), p.dRag); D.ceruza.rotation.y = 0; D.ceruza.rotation.z += (-1.35 + Math.sin(ossz * 8) * 0.05 - D.ceruza.rotation.z) * p.dRag; }
  D.kacat.forEach((m, i) => { const u = !kot || kot.as < 0.5 ? -1 : a === "kotorasz" ? (t - 1.3 - i * 1.1) % 3.3 : kot.t - 1.25 - i * 0.45; m.visible = u > 0 && u < 1.05; if (m.visible) { const s = i % 2 ? 1 : -1; m.position.set(s * (0.15 + u * 1.25), 1.1 + u * 3.9 - u * u * 3.9, 1.5 + u * 0.3); m.rotation.set(u * 7, u * 5, u * 6 * s); m.scale.setScalar(Math.min(1, u * 6, (1.05 - u) * 6)); } });
  if (st) D.arnyek.visible = false;   // a színpadon az asztal saját foltja látszik
}

// Rövid, szálas bunda „héjakkal”: ugyanaz a felület több, egyre nagyobb és egyre ritkább rétegben (példányosítva, egyetlen rajzolási hívás).
// A rétegek száma menet közben állítható (BUNDA_N), így gyengébb eszközön könnyíthető vagy elhagyható.
const BUNDA_MAX = 16, BUNDA_HOSSZ = 0.075, BUNDA_SURU = 62, BUNDA_N = { value: BUNDA_MAX };
export function bundaBeallit(D, n) { BUNDA_N.value = Math.max(1, n); for (const b of D.bundak) { b.visible = n > 0; b.count = Math.max(1, n); } }
function bundaRa(D, mesh, nev) {
  const m0 = mesh.material, L = BUNDA_HOSSZ * (nev === "kar" || nev.startsWith("Lab") ? 0.7 : 1);
  const m = new THREE.MeshPhysicalMaterial({ color: m0.color, vertexColors: m0.vertexColors, roughness: 0.85, sheen: 0.5, sheenRoughness: 0.5, sheenColor: m0.sheenColor });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uBundaN = BUNDA_N;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uBundaN; varying vec3 vP; varying float vH; varying vec3 vN0; varying float vMk;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
vP = position; vN0 = normal; vH = float(gl_InstanceID + 1) / uBundaN;
float hs = ${L.toFixed(4)} * (0.8 + 0.35 * sin(position.x * 5.0 + 1.0) * sin(position.y * 6.0) * sin(position.z * 5.0 + 2.0));
float mk = 1.0;
#ifdef USE_COLOR   // csak a zöld (és a törzsön a krémszínű has) szőrös; a tarajok, karmok simák maradnak
  vec3 cc = color.rgb; float zold = smoothstep(0.02, 0.12, cc.g - cc.r), krem = smoothstep(0.12, 0.25, cc.b) * step(0.3, cc.r) * ${nev === "Torzs" ? "1.0" : "0.0"}; mk = max(zold, krem);
#endif
${nev === "Fej" ? `float sz = min(length((position - vec3(0.45, 0.28, 0.85)) * vec3(1.0, 0.95, 0.7)), length((position - vec3(-0.45, 0.28, 0.85)) * vec3(1.0, 0.95, 0.7)));   // a szem és a száj körül rövidebb
mk *= mix(0.12, 1.0, smoothstep(0.36, 0.62, sz)); mk *= mix(0.06, 1.0, smoothstep(0.3, 0.62, length((position - vec3(0.0, -0.42, 1.15)) * vec3(0.72, 1.0, 0.7)))); mk = position.z > 0.9 ? min(mk, 0.55) : mk;` : ""}
vMk = mk; hs *= mk; transformed += normal * hs * vH + vec3(0.0, -1.0, 0.12) * hs * 0.75 * vH * vH;`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vP; varying float vH; varying vec3 vN0; varying float vMk;
vec3 h33(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
if (vMk < 0.05) discard;
vec3 q = vP * ${BUNDA_SURU.toFixed(1)}; vec3 ci = floor(q - 0.5), cf = q - ci; float legj = 9.0; vec3 azon = vec3(0.0);
for (int i = 0; i < 8; i++) { vec3 o = vec3(float(i & 1), float((i >> 1) & 1), float(i >> 2)); vec3 r = h33(ci + o); vec3 d = o + 0.15 + 0.7 * r - cf; d -= vN0 * dot(d, vN0) * 0.85; float dd = dot(d, d); if (dd < legj) { legj = dd; azon = r; } }
float mag = 0.5 + 0.5 * azon.x; if (vH > mag) discard; float sug = 0.62 * (1.0 - pow(vH / mag, 1.6)); if (sqrt(legj) > sug + 0.05) discard;
diffuseColor.rgb *= mix(mix(1.0, 0.62, vMk), 1.16, vH) * (0.93 + 0.14 * azon.y);`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = normalize(normal + (azon - 0.5) * 0.38);");
  };
  m.customProgramCacheKey = () => "bunda_" + (nev === "Fej" || nev === "Torzs" ? nev : "") + L.toFixed(4);
  const im = new THREE.InstancedMesh(mesh.geometry, m, BUNDA_MAX), I = new THREE.Matrix4(); for (let i = 0; i < BUNDA_MAX; i++) im.setMatrixAt(i, I);
  im.frustumCulled = false; im.visible = false; im.receiveShadow = true; mesh.add(im); D.bundak.push(im);
}

// Szivárványhártya: sugaras minta, sötét perem, alul derengő fény
function irisz(anyag) {
  const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d");
  const g = x.createRadialGradient(128, 128, 30, 128, 128, 126); g.addColorStop(0, "#3a1c0a"); g.addColorStop(0.45, "#8a4a1c"); g.addColorStop(0.8, "#b8691f"); g.addColorStop(0.93, "#5a2c10"); g.addColorStop(1, "#1d0d05"); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 150; i++) { const a = Math.random() * 6.283, r1 = 55 + Math.random() * 20, r2 = 85 + Math.random() * 30; x.strokeStyle = Math.random() < 0.55 ? "rgba(255,196,110,.22)" : "rgba(50,20,5,.25)"; x.lineWidth = 1 + Math.random() * 2; x.beginPath(); x.moveTo(128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1); x.lineTo(128 + Math.cos(a) * r2, 128 + Math.sin(a) * r2); x.stroke(); }
  const al = x.createRadialGradient(128, 205, 5, 128, 190, 80); al.addColorStop(0, "rgba(255,205,120,.75)"); al.addColorStop(1, "rgba(255,205,120,0)"); x.fillStyle = al; x.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = anyag("#ffffff", { roughness: 0.15, clearcoat: 1, map: t });
  m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <uv_vertex>", "#include <uv_vertex>\nvMapUv = position.xy / 0.49 + 0.5;"); }; m.customProgramCacheKey = () => "irisz"; return m;
}
