// Igényes anyagok a kabala ruhatárához: szőtt vászon, bőr, kötött gyapjú, fonott szalma, bársony, sárgaréz. Minden minta kódból rajzolódik, nincs képfájl.
import * as THREE from "three";
const TAR = {};
let mag = 7; const vel = () => ((mag = (mag * 16807) % 2147483647) / 2147483647);
// szürkeárnyalatos minta: ugyanaz adja a domborzatot és a színárnyalást (világos = kiemelkedik)
function minta(nev) {
  if (TAR[nev]) return TAR[nev];
  const N = 256, c = document.createElement("canvas"); c.width = c.height = N; const x = c.getContext("2d"), sz = (v) => `rgb(${v | 0},${v | 0},${v | 0})`; mag = 7;
  x.fillStyle = sz(nev === "kotott" ? 70 : 128); x.fillRect(0, 0, N, N);
  if (nev === "vaszon") for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) { const f = (i + j) % 2, v = 150 + vel() * 60, g = f ? x.createLinearGradient(i * 8, 0, i * 8 + 8, 0) : x.createLinearGradient(0, j * 8, 0, j * 8 + 8); g.addColorStop(0, sz(v * 0.5)); g.addColorStop(0.5, sz(v + 30)); g.addColorStop(1, sz(v * 0.5)); x.fillStyle = g; x.fillRect(i * 8, j * 8, 8, 8); }
  if (nev === "bor") { for (let i = 0; i < 2600; i++) { const r = 1.5 + vel() * 5, a = vel() * N, b = vel() * N, v = 90 + vel() * 110; x.fillStyle = `rgba(${v},${v},${v},.35)`; for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { if (a + dx < -9 || a + dx > N + 9 || b + dy < -9 || b + dy > N + 9) continue; x.beginPath(); x.ellipse(a + dx, b + dy, r, r * (0.5 + vel() * 0.5), vel() * 3, 0, 7); x.fill(); } } }
  if (nev === "kotott") for (let i = 0; i < 8; i++) for (let j = -1; j < 11; j++) for (const s of [-1, 1]) { x.save(); x.translate(i * 32 + 16 + s * 7.5, j * 25.6 + 12); x.rotate(s * -0.42); const g = x.createLinearGradient(-8, 0, 8, 0), v = 205 + vel() * 40; g.addColorStop(0, sz(105)); g.addColorStop(0.5, sz(v)); g.addColorStop(1, sz(95)); x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, 7.6, 17, 0, 0, 7); x.fill(); x.strokeStyle = "rgba(60,60,60,.25)"; x.lineWidth = 1; for (const o of [-3, 0, 3]) { x.beginPath(); x.moveTo(o, -14); x.lineTo(o + 1.5, 14); x.stroke(); } x.restore(); }
  if (nev === "fonat") for (let j = 0; j < 8; j++) for (let i = -1; i < 17; i++) { const v = 150 + vel() * 80; x.save(); x.translate(i * 16 + (j % 2) * 8, j * 32 + 16); x.transform(1, 0, j % 2 ? 0.55 : -0.55, 1, 0, 0); const g = x.createLinearGradient(0, 0, 14, 0); g.addColorStop(0, sz(60)); g.addColorStop(0.4, sz(v + 25)); g.addColorStop(1, sz(70)); x.fillStyle = g; x.fillRect(0, -15.5, 14, 31); x.restore(); }
  if (nev === "barsony") for (let i = 0; i < 9000; i++) { const v = 100 + vel() * 110; x.fillStyle = `rgba(${v},${v},${v},.4)`; x.fillRect(vel() * N, vel() * N, 1.5, 3 + vel() * 4); }
  const domb = c, arny = document.createElement("canvas"); arny.width = arny.height = N; const y = arny.getContext("2d"), k = { vaszon: 0.3, bor: 0.35, kotott: 0.42, fonat: 0.5, barsony: 0.12 }[nev]; y.fillStyle = "#fff"; y.fillRect(0, 0, N, N); y.globalAlpha = k; y.globalCompositeOperation = "multiply"; y.drawImage(domb, 0, 0);
  return (TAR[nev] = { domb, arny });
}
function tex(c, nx, ny, szines) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(nx, ny); t.anisotropy = 4; if (szines) t.colorSpace = THREE.SRGBColorSpace; return t; }
export function anyagtar(anyag) {
  const szott = (nev, alap) => (szin, nx = 2, ny = 2, o = {}) => { const m = minta(nev); return anyag(szin, { map: tex(m.arny, nx, ny, true), bumpMap: tex(m.domb, nx, ny), ...alap, ...o }); };
  return {
    vaszon: szott("vaszon", { bumpScale: 1.6, roughness: 0.92, clearcoat: 0, sheen: 0.25, sheenRoughness: 0.7 }),
    bor: szott("bor", { bumpScale: 1.1, roughness: 0.52, clearcoat: 0.18, clearcoatRoughness: 0.5 }),
    kotott: szott("kotott", { bumpScale: 3.2, roughness: 0.95, clearcoat: 0, sheen: 0.6, sheenRoughness: 0.55, sheenColor: new THREE.Color("#fff1dc") }),
    fonat: szott("fonat", { bumpScale: 2.2, roughness: 0.8, clearcoat: 0.05 }),
    barsony: (szin, feny, o = {}) => szott("barsony", { bumpScale: 0.6, roughness: 0.88, clearcoat: 0, sheen: 1, sheenRoughness: 0.32, sheenColor: new THREE.Color(feny) })(szin, 3, 3, o),
    rez: (o = {}) => anyag("#c99a4b", { roughness: 0.3, metalness: 0.6, clearcoat: 0.3, envMapIntensity: 3.4, ...o }),
    arany: (o = {}) => anyag("#e2ab48", { roughness: 0.24, metalness: 0.62, clearcoat: 0.4, envMapIntensity: 3.6, ...o }),
    cerna: (szin = "#efe3cb") => anyag(szin, { roughness: 0.85, clearcoat: 0 }),
  };
}
// finom árnyalás a darab aljára és a mélyebb részekre (csúcsszín)
export function arnyal(geo, also = 0.62, irany = "y") { const p = geo.attributes.position, sz = new Float32Array(p.count * 3); geo.computeBoundingBox(); const a = geo.boundingBox.min[irany], h = geo.boundingBox.max[irany] - a || 1, g = irany === "y" ? "getY" : irany === "x" ? "getX" : "getZ"; for (let i = 0; i < p.count; i++) { const u = (p[g](i) - a) / h, v = also + (1 - also) * Math.min(1, u * 1.35); sz[i * 3] = v; sz[i * 3 + 1] = v * (0.97 + 0.03 * u); sz[i * 3 + 2] = v * (0.94 + 0.06 * u); } geo.setAttribute("color", new THREE.BufferAttribute(sz, 3)); return geo; }
// öltések egy görbe mentén
export function oltes(gorbe, db, anyag, ki = null, h = 0.034, r = 0.009) {
  const m = new THREE.InstancedMesh(new THREE.CapsuleGeometry(r, h, 3, 6), anyag, db), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), E = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < db; i++) { const u = (i + 0.5) / db, p = gorbe.getPointAt(u); if (ki) p.add(ki); Q.setFromUnitVectors(Y, gorbe.getTangentAt(u)); M.compose(p, Q, E); m.setMatrixAt(i, M); }
  m.raycast = () => {}; return m;
}
