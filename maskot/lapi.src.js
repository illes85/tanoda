// Lapi, a Tanoda 3D kabalája: egy kerek, mosolygós könyv diplomaosztó-sapkával (Pixar-hangulat: fényes anyag, lágy fény, nagy szemek).
// Egyetlen WebGL-környezet rendereli, és minden `.csira` elembe másolja a képet (2D canvas). Ha a WebGL nem megy, a régi SVG marad.
// Állapotok (data-a): idle | orul | szomoru | beszel | gondol | alszik   –   újraindítás: data-n változása.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { epitDino, dinoFrissit, rexiSzin, bundaBeallit } from "./dino.js";
import { kiegEpit, kiegFrissit } from "./kiegeszito.js";
import { anyagtar } from "./anyagok.js";
import { Szinpad, asztalEpit, kameraBe, foltBe, peremArany, peremTol } from "./szinpad.js";

const MERET = (devicePixelRatio || 1) >= 1.5 ? 720 : 480;   // a renderelt kép oldala (px): nagy felbontású (telefon) kijelzőn élesebb
const KEPKOCKA_MS = 1000 / 30 - 4;   // 30 kép/mp; a ráhagyás miatt a kijelző időzítésének apró ingadozása nem hagy ki képkockát
let R = null, vMagas = MERET, asztal, szinpadon = false, fenyek, fenyTipus = "", scene, camera, lapi, dino, resz, arnyek, gondolPontok, konnyek, kesz = false;
const peldanyok = new Set();
const mutato = { x: 0, y: 0, aktiv: false };

function anyag(szin, o = {}) {
  return new THREE.MeshPhysicalMaterial({ color: szin, roughness: 0.38, metalness: 0, clearcoat: 0.9, clearcoatRoughness: 0.18, ...o });
}

function epit() {
  const g = new THREE.Group();            // a talajon áll (y = 0)
  const A = anyagtar(anyag), zold = A.vaszon("#2f8a5c", 3, 3), sotet = A.bor("#1d5a3b", 1, 2), krem = anyag("#ffe9bd", { roughness: 0.75, clearcoat: 0.1 });
  const feher = anyag("#ffffff", { roughness: 0.12, clearcoat: 1 }), tinta = anyag("#16233a", { roughness: 0.15, clearcoat: 1 });
  const arany = anyag("#ffc93d", { roughness: 0.25, metalness: 0.35 }), kek = anyag("#2a3f7a");
  const resz = {};

  // lábak + cipők
  resz.lab = [];
  for (const s of [-1, 1]) {
    const l = new THREE.Group(); l.position.set(s * 0.42, 0, 0.08);
    const cs = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.3, 6, 14), krem); cs.position.y = 0.42; l.add(cs);
    const cipo = new THREE.Mesh(new THREE.SphereGeometry(0.27, 24, 18), A.bor("#8a5a3a")); cipo.scale.set(1.05, 0.58, 1.35); cipo.position.set(0, 0.15, 0.1); l.add(cipo);
    g.add(l); resz.lab.push(l);
  }

  // test (a könyv): a pivot a talpnál van, így a „nyúlás-összenyomódás” természetes
  const nyuj = new THREE.Group(); g.add(nyuj); resz.nyuj = nyuj;
  const test = new THREE.Group(); test.position.y = 1.3; test.rotation.y = 0.5; nyuj.add(test); resz.test = test;
  const el = new THREE.Mesh(new RoundedBoxGeometry(1.72, 1.52, 0.15, 5, 0.07), zold); el.position.z = 0.36; test.add(el);
  const hat = new THREE.Mesh(new RoundedBoxGeometry(1.72, 1.52, 0.15, 5, 0.07), zold); hat.position.z = -0.36; test.add(hat);
  const gerinc = new THREE.Mesh(new RoundedBoxGeometry(0.17, 1.52, 0.88, 5, 0.07), sotet); gerinc.position.x = -0.78; test.add(gerinc);
  const lapok = new THREE.Mesh(new RoundedBoxGeometry(1.5, 1.4, 0.64, 3, 0.03), krem); lapok.position.x = 0.02; test.add(lapok);
  for (const z of [-0.18, 0, 0.18]) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.34, 0.012), anyag("#e8d6ab", { roughness: 0.9, clearcoat: 0 })); v.position.set(0.78, 0, z); test.add(v); }
  const szalag = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.5, 0.02, 2, 0.01), anyag("#9c4a3f", { roughness: 0.7, clearcoat: 0 })); szalag.position.set(0.3, -0.92, 0.2); szalag.rotation.z = 0.12; test.add(szalag);

  // arc az elülső borítón (z ≈ 0.435)
  const arc = new THREE.Group(); arc.position.z = 0.44; test.add(arc); resz.arc = arc;
  resz.szem = [];
  for (const s of [-1, 1]) {
    const cs = new THREE.Group(); cs.position.set(s * 0.37, 0.2, 0);
    const fe = new THREE.Mesh(new THREE.SphereGeometry(0.255, 32, 24), feher); fe.scale.set(1, 1.12, 0.45); cs.add(fe);
    const pup = new THREE.Group(); pup.position.z = 0.08; cs.add(pup);
    const pu = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 18), tinta); pu.scale.set(1, 1.05, 0.5); pup.add(pu);
    const k = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), new THREE.MeshBasicMaterial({ color: "#ffffff" })); k.position.set(0.05, 0.06, 0.07); pup.add(k);
    const k2 = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), new THREE.MeshBasicMaterial({ color: "#ffffff" })); k2.position.set(-0.05, -0.05, 0.065); pup.add(k2);
    const ivel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.034, 10, 30, Math.PI), tinta); ivel.position.set(s * 0.37, 0.12, 0.04); ivel.visible = false;   // nevető szem
    arc.add(cs, ivel); resz.szem.push({ csoport: cs, pup, fe, ivel });
  }
  resz.szemoldok = [];
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.2, 4, 10), anyag("#173d28", { clearcoat: 0.3 })); b.position.set(s * 0.37, 0.58, 0.02);
    arc.add(b); resz.szemoldok.push(b);
  }
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), new THREE.MeshBasicMaterial({ color: "#ff7fa3", transparent: true, opacity: 0.75 }));
    p.scale.set(1.15, 0.7, 0.15); p.position.set(s * 0.66, -0.12, 0.0); arc.add(p);
  }
  const mosoly = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.03, 10, 28, Math.PI), anyag("#16233a", { clearcoat: 0.4 })); mosoly.rotation.z = Math.PI; mosoly.position.set(0, -0.06, 0.01); arc.add(mosoly); resz.mosoly = mosoly;
  const szaj = new THREE.Group(); szaj.position.set(0, -0.02, 0.01); arc.add(szaj); resz.szaj = szaj;
  const felkor = new THREE.Mesh(new THREE.CircleGeometry(0.21, 28, Math.PI, Math.PI), new THREE.MeshBasicMaterial({ color: "#4a1220" })); szaj.add(felkor);
  const nyelv = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20, Math.PI, Math.PI), new THREE.MeshBasicMaterial({ color: "#ff6f8e" })); nyelv.position.set(0, -0.1, 0.004); szaj.add(nyelv);
  szaj.scale.set(1, 0.001, 1);

  // karok (vállpont a könyv szélén), fehér „kesztyű” kéz
  resz.kar = [];
  for (const s of [-1, 1]) {
    const v = new THREE.Group(); v.position.set(s * 0.96, -0.05, 0.05); test.add(v);
    const cs = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.34, 6, 12), krem); cs.position.set(s * 0.12, -0.2, 0); cs.rotation.z = s * 0.35; v.add(cs);
    const ke = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 16), feher); ke.position.set(s * 0.22, -0.43, 0.02); v.add(ke);
    resz.kar.push({ v, s });
  }

  // megnyert kiegészítők helye
  const kf = new THREE.Group(), kn = new THREE.Group(); kf.position.set(0.02, 0.18, 0); kf.scale.setScalar(0.76); kn.position.set(0.02, -0.56, 0); test.add(kf, kn); resz.kieg = kiegEpit(kf, kn, anyag, [0.92, 0.5, 6]); resz.kieg.lapos = true;

  // diplomaosztó-sapka
  const sapka = new THREE.Group(); sapka.position.set(0.02, 0.76, 0); sapka.rotation.z = -0.1; test.add(sapka); resz.sapka = sapka;
  const alap = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.28, 32), kek); alap.position.y = 0.1; sapka.add(alap);
  const lap = new THREE.Mesh(new RoundedBoxGeometry(1.2, 0.07, 1.2, 3, 0.03), kek); lap.position.y = 0.27; lap.rotation.y = Math.PI / 4; sapka.add(lap);
  const gomb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), arany); gomb.position.y = 0.33; sapka.add(gomb);
  const zsinor = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 6), arany); zsinor.position.set(0.31, 0.2, 0.31); zsinor.rotation.z = -0.5; zsinor.rotation.x = 0.1; sapka.add(zsinor);
  const bojt = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), arany); bojt.position.set(0.5, -0.07, 0.4); bojt.scale.set(1, 1.5, 1); sapka.add(bojt);
  resz.bojt = bojt;

  // gondolat-pöttyök és könnycsepp (alapból rejtve)
  gondolPontok = [];
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.07 + i * 0.02, 14, 10), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
    p.position.set(1.05 + i * 0.2, 2.75 + i * 0.16, 0.2); p.visible = false; g.add(p); gondolPontok.push(p);
  }
  konnyek = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), anyag("#7fd0ff", { transmission: 0, roughness: 0.05 })); konnyek.scale.set(0.8, 1.2, 0.8); konnyek.visible = false; arc.add(konnyek);

  // puha árnyék a talajon
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d"), gr = x.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, "rgba(0,0,0,.42)"); gr.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  arnyek = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  arnyek.rotation.x = -Math.PI / 2; arnyek.position.y = 0.01; g.add(arnyek);
  return { g, resz };
}

function inicializal() {
  const vaszon = document.createElement("canvas");
  R = new THREE.WebGLRenderer({ canvas: vaszon, alpha: true, antialias: true, premultipliedAlpha: true });
  R.setPixelRatio(1); R.setSize(MERET, MERET, false); R.setClearColor(0x000000, 0);
  R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 0.95;   // a semleges tónus nem fakítja ki a zöldet
  scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5;
  camera = new THREE.PerspectiveCamera(27, 1, 0.1, 50); camera.position.set(0.1, 2.0, 8.2); camera.lookAt(0, 1.58, 0);
  const kulcs = new THREE.DirectionalLight("#fff1dd", 2.1); kulcs.position.set(-3.5, 6, 5); scene.add(kulcs);
  Object.assign(kulcs.shadow.camera, { left: -3, right: 3, top: 4, bottom: -2, near: 1, far: 16 }); kulcs.shadow.mapSize.set(1024, 1024);
  Object.assign(kulcs.shadow, { radius: 7, bias: -0.0008, normalBias: 0.05, intensity: 0.55 }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
  const eg = new THREE.HemisphereLight("#f4fbff", "#c9b89a", 0.55); scene.add(eg);   // lágy égbolt/talaj kitöltő fény: puhább árnyékok
  const tolto = new THREE.DirectionalLight("#bcd6ff", 0.7); tolto.position.set(4, 2, 4); scene.add(tolto);
  const pereme = new THREE.DirectionalLight("#9affc4", 1.6); pereme.position.set(3, 4, -5); scene.add(pereme);
  fenyek = { kulcs, eg, tolto, pereme };
  const m = epit(); lapi = m.g; resz = m.resz; scene.add(lapi);
  asztal = asztalEpit(); scene.add(asztal, kulcs.target);
  szintIndul(); ujDino();
  kesz = true;
}

// ----------------------------------------------------------------------------------- állapotok
const CEL = {
  idle:    { szem: 1, szemoldY: 0, szemoldSzog: 0, mosoly: 1, nyit: 0, kar: 0.5, ferde: 0, elore: 0, nezY: 0, nezX: 0 },
  orul:    { szem: 0.62, szemoldY: 0.09, szemoldSzog: -0.12, mosoly: 1, nyit: 1, kar: 2.4, ferde: 0, elore: -0.04, nezY: 0.02, nezX: 0 },
  szomoru: { szem: 0.8, szemoldY: -0.03, szemoldSzog: 0.42, mosoly: -1, nyit: 0, kar: 0.1, ferde: 0, elore: 0.16, nezY: -0.07, nezX: 0 },
  beszel:  { szem: 1, szemoldY: 0.02, szemoldSzog: 0, mosoly: 1, nyit: 0, kar: 0.7, ferde: 0, elore: 0, nezY: 0, nezX: 0 },
  gondol:  { szem: 1, szemoldY: 0.05, szemoldSzog: 0.12, mosoly: 0.2, nyit: 0, kar: 0.35, ferde: 0.15, elore: 0, nezY: 0.09, nezX: 0.1 },
  kacag:   { szem: 0.1, szemoldY: 0.08, szemoldSzog: -0.05, mosoly: 1, nyit: 0.06, kar: 0.5, ferde: 0, elore: 0, nezY: 0, nezX: 0 },   // nevet a saját viccén
  alszik:  { szem: 0.07, szemoldY: -0.03, szemoldSzog: 0, mosoly: 0.5, nyit: 0, kar: 0.2, ferde: 0.05, elore: 0.06, nezY: 0, nezX: 0 },
};
const sima = (a, b, k) => a + (b - a) * k;

function ujPeldany(el) {
  const vaszon = document.createElement("canvas"); vaszon.style.cssText = "width:100%;height:100%;display:block;pointer-events:none";
  const ctx = vaszon.getContext("2d");
  const p = { el, vaszon, ctx, t0: performance.now(), pose: { ...CEL.idle }, allapot: "", n: "", pislog: 2 + Math.random() * 2, pislogT: -1, nezSima: { x: 0, y: 0 } };
  el.querySelectorAll("svg").forEach((s) => (s.style.display = "none"));
  el.appendChild(vaszon);
  el.style.cursor = "pointer";
  const GESZTUSOK = ["integet", "tancol", "forog", "bator", "edz", "csodalkozik", "szalutal", "tapsol", "orul", "billeg", "oromtanc", "figura", "kacsint", "szeret", "meghajol", "buszke", "kuncog", "izgul", "hegyez"];   // koppintásra mindig más mozdulat (Lapinál LAPI_ALIAS)
  let utolso = "", db = 0;
  el.addEventListener(el.closest(".szk") ? "click" : "pointerdown", () => { let g; do { g = GESZTUSOK[Math.floor(Math.random() * GESZTUSOK.length)]; } while (g === utolso); utolso = g; db++; el.dataset.a = g; el.dataset.n = String(performance.now()); window.dispatchEvent(new CustomEvent("lapi-kattint", { detail: { szam: db, gesztus: g } })); setTimeout(() => { if (el.dataset.a === g) el.dataset.a = "idle"; }, 1900); });
  peldanyok.add(p);
  return p;
}

const LAPI_ALIAS = { seta: "idle", sunyi: "idle", oson: "idle", taska: "orul", kotor: "orul", elohuz: "orul", gyorskotor: "orul", kotorasz: "gondol", keresgel: "gondol", ragcsal: "gondol", jegyzetel: "idle", ijed: "szomoru", olvas: "idle", tanit: "idle", figyel: "gondol", integet: "orul", tapsol: "orul", tancol: "orul", forog: "orul", edz: "orul", fut: "orul", bolint: "orul", bator: "orul", szalutal: "orul", csodalkozik: "orul", nyujtozik: "idle", razza: "szomoru", billeg: "idle", oromtanc: "orul", figura: "orul", kacsint: "idle", szeret: "idle", meghajol: "idle", buszke: "idle", kuncog: "idle", izgul: "idle", hegyez: "olvas", bocsi: "szomoru", szegyenlos: "szomoru", uff: "idle", bamul: "gondol", kopog: "idle" };   // a dínó új állapotai Lapinál
function lapiKocka(p, ido, dt, st, rajz) {
  const el = p.el, a = CEL[el.dataset.a] ? el.dataset.a : (LAPI_ALIAS[el.dataset.a] || "idle");
  if (a !== p.allapot || el.dataset.n !== p.n) { p.allapot = a; p.n = el.dataset.n; p.t0 = ido; }
  const t = (ido - p.t0) / 1000, ossz = ido / 1000;
  const cel = { ...CEL[a] };
  let ugras = 0, nyom = 0;                                  // ugrás magassága, összenyomódás (+: lapul)
  if (a === "orul") {
    const c = t % 1.5, u = c / 0.8;
    if (u < 1) { ugras = Math.sin(Math.PI * Math.min(1, u)) * 0.5; nyom = u < 0.14 ? u / 0.14 : u > 0.86 ? (u - 0.86) / 0.14 : -0.2 * Math.sin(Math.PI * u); }
    cel.kar = 2.3 + Math.sin(ossz * 14) * 0.25;
  } else if (a === "szomoru") { cel.ferde = Math.sin(t * 9) * 0.03 * Math.max(0, 1 - t); }
  else if (a === "beszel") { cel.nyit = 0.12 + 0.62 * Math.abs(Math.sin(ossz * 9.3)) * (0.6 + 0.4 * Math.sin(ossz * 3.1)); cel.elore = Math.sin(ossz * 4) * 0.02; }
  if (el.dataset.a === "kopog") { const u = t - 0.3; if (u >= 0 && u < 1.05) cel.kar = 0.5 + 0.9 * Math.pow(Math.sin(Math.PI * ((u % 0.35) / 0.35)), 2); }   // kopogás a kijelzőn
  if (el.dataset.a === "sunyi") cel.nezX = t < 0.2 || t > 1.3 ? 0 : t < 0.7 ? -1 : 1;
  if (el.dataset.a === "seta" || el.dataset.a === "oson") ugras = Math.abs(Math.sin(ossz * 7)) * 0.16;
  p.fordul = sima(p.fordul || 0, +el.dataset.fordul || 0, 1 - Math.exp(-dt * 9));
  // pislogás
  p.pislog -= dt; if (p.pislog <= 0) { p.pislogT = 0; p.pislog = 2.5 + Math.random() * 3; }
  let pis = 1; if (p.pislogT >= 0) { p.pislogT += dt; pis = Math.max(0.05, Math.abs(1 - Math.sin(Math.min(1, p.pislogT / 0.16) * Math.PI))); if (p.pislogT > 0.16) p.pislogT = -1; }
  // simítás a célhoz
  const k = 1 - Math.exp(-dt * 11);
  for (const kulcs of Object.keys(cel)) p.pose[kulcs] = sima(p.pose[kulcs], cel[kulcs], k);
  const P = p.pose;
  // tekintet: az egérre / ujjra néz
  const rect = el.getBoundingClientRect(), cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 3;
  const tx = mutato.aktiv ? Math.max(-1, Math.min(1, (mutato.x - cx) / 400)) : 0, ty = mutato.aktiv ? Math.max(-1, Math.min(1, (cy - mutato.y) / 400)) : 0;
  p.nezSima.x = sima(p.nezSima.x, tx, k * 0.6); p.nezSima.y = sima(p.nezSima.y, ty, k * 0.6);

  // --- a modell beállítása
  const l = lapi, r = resz, lel = Math.sin(ossz * 2.2) * 0.5 + 0.5;
  l.position.set(0, ugras, 0); l.rotation.set(0, p.fordul, 0);
  const sy = 1 - nyom * 0.14 + lel * 0.012 + (ugras > 0.05 ? 0.07 : 0), sxz = 1 + nyom * 0.08 - lel * 0.006 - (ugras > 0.05 ? 0.035 : 0);
  r.nyuj.scale.set(sxz, sy, sxz); r.test.position.y = 1.3;
  r.lab.forEach((q, i) => { q.position.set((i ? 1 : -1) * 0.42, 0, 0.08); q.rotation.x = 0; }); arnyek.position.y = 0.01; arnyek.visible = true;
  r.test.rotation.set(P.elore - p.nezSima.y * 0.12, 0.5 + p.nezSima.x * 0.3, P.ferde + Math.sin(ossz * 1.1) * 0.025);
  for (const sz of r.szem) {
    sz.csoport.scale.y = Math.max(0.06, P.szem * pis); sz.ivel.visible = a === "kacag" && P.szem < 0.45; sz.csoport.visible = !sz.ivel.visible;
    sz.pup.position.set((P.nezX + p.nezSima.x * 0.5) * 0.14, (P.nezY + p.nezSima.y * 0.4) * 0.14, 0.08);
  }
  r.szemoldok.forEach((b, i) => { const s = i === 0 ? -1 : 1; b.position.y = 0.58 + P.szemoldY + (a === "gondol" && s === -1 ? 0.07 : 0); b.rotation.z = Math.PI / 2 + (s === -1 ? 1 : -1) * P.szemoldSzog; });
  r.mosoly.scale.y = P.mosoly; r.mosoly.position.y = P.mosoly < 0 ? -0.16 : -0.06; const nyit = Math.max(P.nyit, st ? Math.min(1, st.nyit) : 0); r.mosoly.visible = nyit < 0.2;
  r.szaj.scale.set(1 + 0.25 * (st ? st.nyit : 0), Math.max(0.001, nyit * (1 + 0.3 * (st ? st.nyit : 0))), 1); r.szaj.visible = nyit > 0.04;
  r.kar.forEach((q) => { q.v.rotation.z = q.s * (P.kar + Math.sin(ossz * 1.6 + q.s) * 0.04); });
  r.lab.forEach((q, i) => { q.position.y = ugras > 0.05 ? 0.06 : 0; });
  r.kar.forEach((q) => { q.v.rotation.set(0, 0, q.v.rotation.z); q.v.scale.setScalar(1); });
  if (st) lapiSzinpad(l, r, st, ugras);
  kiegFrissit(r.kieg, dt, st ? st.y + ugras : ugras, ossz); r.sapka.visible = !r.kieg.fNev;
  r.sapka.rotation.z = -0.1 + Math.sin(ossz * 2.2 + 1) * 0.015 + (a === "orul" ? Math.sin(t * 18) * 0.03 : 0);
  r.bojt.position.x = 0.5 + Math.sin(ossz * 2.6) * 0.025;
  gondolPontok.forEach((q, i) => { q.visible = a === "gondol"; if (q.visible) q.scale.setScalar(0.5 + 0.5 * Math.max(0, Math.sin(ossz * 3.2 - i * 0.9))); });
  konnyek.visible = a === "szomoru"; if (konnyek.visible) { const f = (t * 0.9) % 1; konnyek.position.set(-0.5, 0.0 - f * 0.45, 0.07); konnyek.scale.setScalar(0.8 * (1 - f * 0.4)); }
  arnyek.scale.setScalar(1 - ugras * 0.35); arnyek.material.opacity = 1 - ugras * 0.45;

  if (rajz) return rajz();
  R.render(scene, camera);
  const w = Math.round(rect.width * Math.min(2, devicePixelRatio || 1)), h = Math.round(rect.height * Math.min(2, devicePixelRatio || 1));
  if (p.vaszon.width !== w || p.vaszon.height !== h) { p.vaszon.width = w; p.vaszon.height = h; }
  p.ctx.clearRect(0, 0, w, h); p.ctx.drawImage(R.domElement, 0, 0, w, h);
}

function masol(p, rect, o) {
  const w = Math.round(rect.width * Math.min(2, devicePixelRatio || 1)), h = Math.round(rect.height * Math.min(2, devicePixelRatio || 1));
  if (p.vaszon.width !== w || p.vaszon.height !== h) { p.vaszon.width = w; p.vaszon.height = h; }
  p.ctx.clearRect(0, 0, w, h); p.ctx.drawImage(R.domElement, 0, vMagas - o, o, o, 0, 0, w, h);
}

// Lapi a közeli jelenetekben: ugyanaz a mozdulatsor, a könyv-testre alkalmazva
const KEZ0 = new THREE.Vector3(0.22, -0.43, 0.02);
function lapiSzinpad(l, r, st, ugras) {
  l.rotation.order = "YXZ"; l.rotation.set(st.dont, st.yaw, st.dol); l.position.set(st.x, st.y + ugras, st.z);
  r.nyuj.scale.y *= 1 + st.nyul * 0.14; r.test.position.y = 1.3 - st.gug * 0.25; r.test.rotation.x += st.hajl + st.fx * 0.5; r.test.rotation.y += st.fy * 0.8 - 0.3; r.test.rotation.z += st.fz * 0.6;
  for (const sz of r.szem) { sz.pup.position.x += st.nx * 0.1; sz.pup.position.y += st.ny * 0.1; }
  r.lab.forEach((q, i) => { const [em, el, sz] = i ? st.lR : st.lL; q.rotation.x = sz; q.position.set((i ? 1 : -1) * 0.42, em + 0.6 - 0.6 * Math.cos(sz), 0.08 + el - 0.6 * Math.sin(sz)); });
  r.test.updateWorldMatrix(true, false);
  r.kar.forEach((q, i) => { const w = Math.min(1, i ? st.kRw : st.kLw); if (w < 0.02) { q.v.rotation.x = (i ? -1 : 1) * st.leng * 0.8; return; }
    const cel = r.test.worldToLocal(new THREE.Vector3(...(i ? st.kR : st.kL))).sub(q.v.position), h = cel.length(), alap = KEZ0.clone(); alap.x *= q.s;
    const qv = new THREE.Quaternion().setFromUnitVectors(alap.clone().normalize(), cel.normalize()); q.v.quaternion.slerp(qv, w); q.v.scale.setScalar(1 + (Math.max(1, Math.min(1.7, h / alap.length())) - 1) * w); });
  arnyek.visible = false;
}

/* Közeli jelenet: a kabala eleme színpad (data-szin = asztal | felul | oldal), saját kamerával; a mozdulatokat az elem „mozdulat” sora adja */
function szinpadKocka(p, ido, dt, tipus) {
  const rect = p.el.getBoundingClientRect(), cw = p.el.clientWidth, ch = p.el.clientHeight, S = SZINTEK[szint]; if (cw < 2 || ch < 2) return;
  if (!p.szin) p.szin = new Szinpad(tipus, (mi, v) => { const [x, y] = window.KabalaSzin.vetit(cw, ch, ...v), q = p.el.getBoundingClientRect(); window.dispatchEvent(new CustomEvent("kabala-erint", { detail: { mi, x: q.left + x, y: q.top + y + (p.tol || 0) } })); });
  const sor = p.el.mozdulat || []; while (sor.length) { const [nev, o] = sor.shift(); p.szin.mozdul(nev, o || {}, ido); }
  const st = p.szin.lep(ido, dt);
  // a rajzolt kép mérete: legfeljebb kétszeres sűrűség, a megjelenítési szinthez illő képpontszámmal
  const suru = Math.min(2, devicePixelRatio || 1, Math.sqrt((S.meret * S.meret * 1.5) / (cw * ch))), w = Math.round(cw * suru), h = Math.round(ch * suru);
  if (!szinpadon || R.domElement.width !== w || R.domElement.height !== h) { R.setSize(w, h, false); vMagas = h; szinpadon = true; }
  const peremen = p.el.dataset.szin === "asztal", ar = peremen ? peremArany(st) : 0; p.tol = peremen ? peremTol(cw, ch, ar) : 0;
  kameraBe(camera, w, h, p.tol * h / ch); asztal.visible = p.el.dataset.szin === "asztal"; foltBe(asztal, st, tipus === "dino" && S.arnyek ? 0.55 : 1);
  const f = fenyek.kulcs; f.position.set(-3.5 + st.x, 6, 5); f.target.position.set(st.x, 0, 0);
  const rajz = () => { R.setViewport(0, 0, w, h); R.render(scene, camera); if (p.vaszon.width !== w || p.vaszon.height !== h) { p.vaszon.width = w; p.vaszon.height = h; } p.ctx.clearRect(0, 0, w, h); p.ctx.drawImage(R.domElement, 0, 0, w, h); };
  if (tipus === "lapi") return lapiKocka(p, ido, dt, st, rajz);
  dinoFrissit(dino, p, ido, dt, { x: 0, y: 0, aktiv: false }, rect, st); rajz();
}
function szinpadVege() { if (!szinpadon) return; szinpadon = false; vMagas = MERET; R.setSize(MERET, MERET, false); camera.clearViewOffset(); camera.fov = 27; camera.aspect = 1; camera.updateProjectionMatrix(); asztal.visible = false; fenyek.kulcs.position.set(-3.5, 6, 5); fenyek.kulcs.target.position.set(0, 0, 0); }

// a kabala fajtája az oldal beállításából jön: <html data-kabala="dino|lapi"> (alap: dínó)
const KAMERA = { lapi: [[0.1, 2.0, 8.2], [0, 1.58, 0]], dino: [[0.1, 2.45, 9.9], [0, 2.05, 0]] };
let dinoSzin = "";
function ujDino() { dino = epitDino(anyag); dinoSzin = rexiSzin(); scene.add(dino.g); }
// Rexi melegebb, árnyékos fényt kap; Lapié változatlan
function fenyBe(tipus) {
  const f = fenyek, d = tipus === "dino", a = d && SZINTEK[szint].arnyek; if (fenyTipus === tipus + a) return; fenyTipus = tipus + a;
  scene.environmentIntensity = d ? 0.42 : 0.5; f.kulcs.intensity = d ? 2.7 : 2.1; f.kulcs.castShadow = a; f.tolto.intensity = d ? 0.45 : 0.7;
  f.eg.color.set(d ? "#e9f4ff" : "#f4fbff"); f.eg.groundColor.set(d ? "#ffd9a8" : "#c9b89a"); f.pereme.color.set(d ? "#fff2c4" : "#9affc4"); f.pereme.intensity = d ? 3 : 1.6;
}

// ----------------------------------------------------------------------------------- megjelenítési szint: ha akadozik, magától egyszerűbb képre vált
const SZINTEK = [{ bunda: 0, arnyek: false, meret: 400 }, { bunda: 0, arnyek: true, meret: 560 }, { bunda: 8, arnyek: true, meret: 560 }, { bunda: 16, arnyek: true, meret: 720 }];
const SZINT_KULCS = "tanoda_k3d", UJRA_MS = 3 * 86400e3;   // 3 nap után újra megpróbálja a szebbet (lehet, hogy csak épp el volt foglalva az eszköz)
let szint = 3, ablak = [], lassuAblak = 0, nagyonLassu = 0, turelem = 0;
function szintIndul() {
  let ment = null; try { ment = JSON.parse(localStorage[SZINT_KULCS] || "null"); } catch (e) {}
  if (ment && SZINTEK[ment.szint] && Date.now() - ment.ido < UJRA_MS) szint = ment.szint;
  else {
    const gl = R.getContext(), inf = gl.getExtension("WEBGL_debug_renderer_info"), nev = String((inf && gl.getParameter(inf.UNMASKED_RENDERER_WEBGL)) || "");
    szint = /swiftshader|llvmpipe|software|basic render/i.test(nev) ? 0 : (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 2 ? 1 : 3;   // nincs videokártya / nagyon gyenge eszköz
  }
  szintKi();
}
function szintKi() { ablak = []; lassuAblak = nagyonLassu = 0; turelem = 6; window.__rexiSzint = szint; window.dispatchEvent(new CustomEvent("rexi-szint", { detail: szint })); }
function szintre(n, ment = true) { szint = Math.max(0, Math.min(3, n)); if (ment) try { localStorage[SZINT_KULCS] = JSON.stringify({ szint, ido: Date.now() }); } catch (e) {} szintKi(); }
window.rexiSzintUjra = () => { try { delete localStorage[SZINT_KULCS]; } catch (e) {} szintre(3, false); };
// koz: két egymás utáni kirajzolt képkocka távolsága (ms); a kívánt 33 helyett tartósan 42 fölött már szemmel látható az akadozás
function szintMer(koz) {
  if (szint === 0 || window.__rexiSzintFix) return;   // __rexiSzintFix: csak próbához
  if (turelem > 0) { turelem--; return; }   // váltás és betöltés utáni első képkockák nem számítanak
  nagyonLassu = koz > 140 ? nagyonLassu + 1 : 0;
  if (nagyonLassu >= 4) return szintre(szint - 2);
  ablak.push(Math.min(koz, 200)); if (ablak.length < 40) return;
  const atlag = ablak.reduce((a, b) => a + b, 0) / ablak.length; ablak = [];
  lassuAblak = atlag > 42 ? lassuAblak + 1 : 0;
  if (lassuAblak >= 3) szintre(szint - 1);   // kb. 7 mp tartós akadozás után
}
function kepkocka(p, ido, dt) {
  // ha a felhasználó másik Rexi-színt választott, a dínót az új színnel újraépítjük
  if (kesz && dinoSzin !== rexiSzin()) { scene.remove(dino.g); dino.g.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); if (o.isInstancedMesh) o.dispose(); } }); ujDino(); }
  const tipus = document.documentElement.dataset.kabala === "lapi" ? "lapi" : "dino";
  lapi.visible = tipus === "lapi"; dino.g.visible = tipus === "dino";
  fenyBe(tipus);
  const kozel = !!p.el.dataset.szin; if (!kozel) { szinpadVege(); const [pos, nez] = KAMERA[tipus]; camera.position.set(...pos); if (p.el.dataset.nezet) {   // a szobájában: ha körbenéznek (szoba3d.js), őt is ugyanonnan látjuk
    const [fo, bo] = p.el.dataset.nezet.split(",").map(Number), x = pos[0] - nez[0], y = pos[1] - nez[1], z = pos[2] - nez[2], h = Math.hypot(x, z), e = Math.atan2(y, h) + bo, a = Math.atan2(x, z) + fo, r = Math.hypot(h, y);
    camera.position.set(nez[0] + r * Math.cos(e) * Math.sin(a), nez[1] + r * Math.sin(e), nez[2] + r * Math.cos(e) * Math.cos(a)); }
    camera.lookAt(...nez); }
  if (tipus === "lapi" && !kozel) return lapiKocka(p, ido, dt);
  const rect = p.el.getBoundingClientRect(), S = SZINTEK[szint], kell = (kozel ? 400 : Math.max(rect.width, rect.height)) * Math.min(2, devicePixelRatio || 1);
  if (dino.modell && !dino.fordit) {   // a bunda csak akkor jelenik meg, amikor a videokártya előkészült rá (nincs beragadás)
    const D = dino; D.fordit = "megy"; bundaBeallit(D, 0);
    if (S.bunda) R.compileAsync(D.g, camera, scene).catch(() => {}).then(() => { D.fordit = "kesz"; turelem = 6; }); else D.fordit = "kesz";
  }
  bundaBeallit(dino, dino.fordit === "kesz" ? (kell < 200 ? Math.min(8, S.bunda) : S.bunda) : 0);   // kicsiben kevesebb réteg is elég
  if (kozel) return szinpadKocka(p, ido, dt, tipus);
  const oldal = Math.round(Math.min(MERET, S.meret, Math.max(160, kell * 1.15)));   // csak akkora képet számolunk, amekkora látszik
  dinoFrissit(dino, p, ido, dt, mutato, rect);
  R.setViewport(0, 0, oldal, oldal); R.render(scene, camera); R.setViewport(0, 0, MERET, MERET);
  masol(p, rect, oldal);
}

let utolso = 0, futVan = false, elozoRajz = false, sima60 = true, hatvan = 0, hatvanDb = 0;   // közeli jelenetnél 60 kép/mp, ha az eszköz bírja (különben marad 30)
function hurok(ido) {
  if (!document.hidden && ido - utolso >= (szinpadon && sima60 ? 14 : KEPKOCKA_MS)) {
    const koz = ido - utolso, dt = Math.min(0.1, koz / 1000); utolso = ido; let rajzolt = false;
    for (const p of [...peldanyok]) {
      if (!p.el.isConnected) { peldanyok.delete(p); continue; }
      const r = p.el.getBoundingClientRect();
      if (r.width < 2 || r.bottom < -50 || r.top > innerHeight + 50) continue;
      if (p.el.checkVisibility && !p.el.checkVisibility({ visibilityProperty: true })) continue;   // elrejtett kabalát nem számolunk
      kepkocka(p, ido, dt); rajzolt = true;
    }
    if (szinpadon && sima60 && rajzolt && elozoRajz && koz < 1500) { hatvan += koz; if (++hatvanDb >= 25) { if (hatvan / hatvanDb > 21) sima60 = false; hatvan = hatvanDb = 0; } }
    if (rajzolt && elozoRajz && koz < 1500 && document.documentElement.dataset.kabala !== "lapi") szintMer(koz);
    elozoRajz = rajzolt;
  }
  if (document.hidden) elozoRajz = false;
  requestAnimationFrame(hurok);
}

function felvesz() {
  document.querySelectorAll(".csira:not([data-m])").forEach((el) => {
    if (!kesz) { try { inicializal(); } catch (e) { console.warn("Lapi 3D nem indul, marad az SVG:", e); window.__lapi3d = "nincs"; document.documentElement.classList.add("k3d-nincs"); return; } }
    el.dataset.m = "1"; ujPeldany(el);
  });
  if (kesz && !futVan) { futVan = true; requestAnimationFrame(hurok); }
}
window.addEventListener("pointermove", (e) => { mutato.x = e.clientX; mutato.y = e.clientY; mutato.aktiv = true; }, { passive: true });
window.addEventListener("pointerleave", () => (mutato.aktiv = false));
new MutationObserver(felvesz).observe(document.body, { childList: true, subtree: true });
felvesz();
if (kesz) window.__lapi3d = "indul";
