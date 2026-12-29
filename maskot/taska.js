// Lexi iskolatáskája: hajtókás vászon hátizsák bőrpántokkal, rézcsatokkal, varrással, termosszal; a pánt a test felszínét követi (elöl végigfut a mellkasán).
// A színe a <html data-taska="…"> alapján azonnal vált; "nincs" = levette.
import * as THREE from "three";
import { csillagForma } from "./kiegeszito.js";
import { anyagtar, arnyal, oltes } from "./anyagok.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// [vászon, hajtóka, bőr]
export const TASKA_SZIN = { barna: ["#b99468", "#a27d53", "#6d4228"], piros: ["#9c5444", "#874436", "#5b3423"], kek: ["#4a6680", "#3b546c", "#74492d"], sarga: ["#c2974a", "#ab813a", "#6d4228"], lila: ["#74566f", "#61455d", "#553125"], csillagos: ["#333c63", "#272f52", "#7a5233"] };

// a régi, modellbe sütött táska (piros + sárga csúcsok) kivágása; a narancs tüskék és a krém has maradnak
export function regiTaskaKi(geo) {
  const c = geo.attributes.color, i = geo.index; if (!c || !i) return;
  const t = (v) => c.getX(v) > 0.35 && c.getZ(v) < 0.12 && (c.getY(v) < 0.1 || c.getY(v) > 0.42), ki = [];
  for (let k = 0; k < i.count; k += 3) { const a = i.getX(k), b = i.getX(k + 1), d = i.getX(k + 2); if (!(t(a) && t(b) && t(d))) ki.push(a, b, d); }
  geo.setIndex(ki);
}
// lekerekített szalag a megadott pontok mentén; norm: merre van a „kifelé”
function szalag(pontok, norm, szel, vast) {
  const g = new THREE.CatmullRomCurve3(pontok), n = 48, m = 10, poz = [], uv = [], idx = [], nk = new THREE.CatmullRomCurve3(norm);
  for (let i = 0; i <= n; i++) {
    const u = i / n, p = g.getPoint(u), t = g.getTangent(u), k = nk.getPoint(u); k.addScaledVector(t, -k.dot(t)).normalize(); const o = t.clone().cross(k);
    for (let j = 0; j < m; j++) { const a = j / m * Math.PI * 2, x = Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.5) * szel, y = Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.6) * vast; poz.push(p.x + o.x * x + k.x * y, p.y + o.y * x + k.y * y, p.z + o.z * x + k.z * y); uv.push(x / szel / 2 + 0.5, u * 8); }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; idx.push(a, b, a + m, b, b + m, a + m); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(poz, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); return geo;
}
// lap lekerekített alsó sarkokkal (hajtóka); a peremvonala a varráshoz kell
function lapForma(w, h, r, be = 0) { const s = new THREE.Shape(), a = w / 2 - be, b = h - be, q = Math.max(0.02, r - be); s.moveTo(-a, 0); s.lineTo(-a, -b + q); s.quadraticCurveTo(-a, -b, -a + q, -b); s.lineTo(a - q, -b); s.quadraticCurveTo(a, -b, a, -b + q); s.lineTo(a, 0); return s; }
const vonal = (s, z) => new THREE.CatmullRomCurve3(s.getSpacedPoints(40).map((p) => V(p.x, p.y, z)), false, "catmullrom", 0.1);
export function taskaEpit(torzs, testMesh, anyag) {
  const T = new THREE.Group(), A = anyagtar(anyag); torzs.add(T);
  const vaszon = A.vaszon("#b99468", 2.4, 2.4, { vertexColors: true }), sotet = A.vaszon("#a27d53", 2.4, 1.6, { vertexColors: true }), bor = A.bor("#6d4228", 1, 1), rez = A.rez(), cerna = A.cerna(), pantV = A.vaszon("#a27d53", 1, 1.4);
  const feher = anyag("#e9e2d2", { roughness: 0.45, clearcoat: 0.5 }), kupak = anyag("#4a4f55", { roughness: 0.35, metalness: 0.7, envMapIntensity: 2 }), fa = A.bor("#b98a55", 1, 2, { roughness: 0.65 }), papir = anyag("#f2ead9", { roughness: 0.9, clearcoat: 0 });
  const h = new THREE.Group(); h.position.set(0, 0.1, -0.98); h.rotation.x = 0.06; T.add(h);   // maga a táska (z-ben hátrafelé nő)
  const add = (geo, m, x, y, z, szulo = h) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.userData.sima = true; szulo.add(o); return o; };
  add(arnyal(new RoundedBoxGeometry(1.36, 1.26, 0.6, 6, 0.24)), vaszon, 0, -0.02, -0.1);
  add(arnyal(new RoundedBoxGeometry(1.38, 0.2, 0.62, 5, 0.09), 0.8), bor, 0, -0.57, -0.1);   // bőr talp
  // elöl minden a -z felé néz: egy megfordított csoportban dolgozunk
  const E = new THREE.Group(); E.rotation.y = Math.PI; E.position.z = -0.4; h.add(E);
  // hajtóka: felső párna + lelógó, lekerekített lap, körben varrással
  add(arnyal(new RoundedBoxGeometry(1.42, 0.3, 0.68, 6, 0.14), 0.85), sotet, 0, 0.55, -0.11);
  const lapG = new THREE.ExtrudeGeometry(lapForma(1.38, 0.72, 0.3), { depth: 0.035, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 4, curveSegments: 12 });
  { const p = lapG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, p.getZ(i) - 0.16 * Math.pow(Math.abs(x) / 0.7, 4) + 0.03 * Math.sin(Math.min(1, -y / 0.72) * Math.PI)); } lapG.computeVertexNormals(); }
  add(arnyal(lapG, 0.8), sotet, 0, 0.55, 0.05, E);
  const ivel = (g) => { const f = g.getPointAt.bind(g); g.getPointAt = (u) => { const p = f(u); p.z += -0.16 * Math.pow(Math.abs(p.x) / 0.7, 4) + 0.03 * Math.sin(Math.min(1, -p.y / 0.72) * Math.PI); return p; }; return g; };
  E.add(oltes(ivel(vonal(lapForma(1.38, 0.72, 0.3, 0.06), 0)), 46, cerna, V(0, 0.55, 0.108)));
  // elülső zseb saját kis hajtókával
  add(arnyal(new RoundedBoxGeometry(0.98, 0.5, 0.2, 5, 0.09), 0.7), vaszon, 0, -0.34, 0.06, E);
  add(arnyal(new RoundedBoxGeometry(1.0, 0.2, 0.22, 5, 0.06), 0.85), sotet, 0, -0.17, 0.065, E);
  E.add(oltes(new THREE.LineCurve3(V(-0.45, -0.245, 0.182), V(0.45, -0.245, 0.182)), 17, cerna)); E.add(oltes(vonal(lapForma(0.98, 0.3, 0.1, 0.05), 0.166), 24, cerna, V(0, -0.27, 0)));
  // bőrpántok rézcsattal, lyukakkal
  for (const s of [-1, 1]) {
    const cs = new THREE.Group(); cs.position.set(s * 0.36, 0.1, 0.13); E.add(cs);
    const sz = new THREE.Shape(); sz.moveTo(-0.055, 0.36); sz.lineTo(-0.055, -0.3); sz.quadraticCurveTo(0, -0.4, 0.055, -0.3); sz.lineTo(0.055, 0.36);
    add(new THREE.ExtrudeGeometry(sz, { depth: 0.012, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3 }), bor, 0, 0, 0, cs);
    for (const [y, m] of [[0.055, 0], [-0.075, 0]]) { const b = add(new RoundedBoxGeometry(0.2, 0.028, 0.04, 3, 0.012), rez, 0, y - 0.1, 0.045, cs); b.rotation.x = m; }
    for (const x of [-0.092, 0.092]) add(new RoundedBoxGeometry(0.026, 0.156, 0.04, 3, 0.012), rez, x, -0.11, 0.045, cs);
    add(new THREE.CylinderGeometry(0.009, 0.009, 0.13, 8), rez, 0, -0.11, 0.055, cs);
    for (const y of [-0.24, -0.3]) { const l = add(new THREE.CylinderGeometry(0.011, 0.011, 0.03, 10), kupak, 0, y, 0.02, cs); l.rotation.x = Math.PI / 2; }
    for (const x of [-0.042, 0.042]) cs.add(oltes(new THREE.LineCurve3(V(x, 0.33, 0.027), V(x, -0.02, 0.027)), 8, cerna, null, 0.022, 0.006));
    add(arnyal(new RoundedBoxGeometry(0.26, 0.5, 0.4, 5, 0.11), 0.7), vaszon, s * 0.73, -0.3, -0.08); add(new RoundedBoxGeometry(0.275, 0.06, 0.415, 4, 0.028), bor, s * 0.73, -0.06, -0.08);   // oldalzseb, bőr szegéllyel
  }
  // kerek bőrcímke a Kuko levelével
  const lev = new THREE.Group(); lev.position.set(0, 0.24, 0.13); E.add(lev);
  const cim = add(new THREE.CylinderGeometry(0.17, 0.175, 0.03, 40), bor, 0, 0, 0, lev); cim.rotation.x = Math.PI / 2; lev.add(oltes(new THREE.CatmullRomCurve3([...Array(24)].map((_, i) => V(Math.cos(i / 12 * Math.PI) * 0.145, Math.sin(i / 12 * Math.PI) * 0.145, 0.018)), true), 22, cerna, null, 0.02, 0.006));
  const l = new THREE.Shape(); l.moveTo(-0.08, -0.08); l.bezierCurveTo(-0.12, 0.04, -0.03, 0.11, 0.1, 0.1); l.bezierCurveTo(0.11, -0.03, 0.04, -0.12, -0.08, -0.08);
  add(new THREE.ExtrudeGeometry(l, { depth: 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }), rez, 0, 0, 0.014, lev);
  // a megnyerhető csillagos táska hímzett csillagai (a címke helyén)
  const csill = new THREE.Group(); E.add(csill); csill.visible = false; const ar = A.arany({ roughness: 0.38 });
  for (const [x, y, r, d] of [[0, 0.22, 0.15, 0.1], [-0.56, 0.3, 0.05, 0.4], [0.57, 0.22, 0.06, 0], [-0.19, 0.42, 0.04, 0.2], [0.2, 0.4, 0.05, 0.5], [-0.55, 0.08, 0.038, 0.9], [0.17, 0.05, 0.03, 0.3]]) { const o = add(csillagForma(r), ar, x, y, 0.105 - 0.16 * Math.pow(Math.abs(x) / 0.7, 4), csill); o.rotation.z = d; }
  const fog = add(new THREE.TorusGeometry(0.16, 0.036, 12, 28, Math.PI), bor, 0, 0.69, -0.1); fog.scale.y = 0.85;   // fogantyú
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 18), rez, s * 0.16, 0.705, -0.1);
  add(new THREE.CylinderGeometry(0.115, 0.115, 0.56, 28), feher, 0.76, 0.0, -0.08); add(new THREE.CylinderGeometry(0.118, 0.118, 0.05, 28), rez, 0.76, 0.2, -0.08); add(new THREE.CylinderGeometry(0.085, 0.108, 0.13, 24), kupak, 0.76, 0.34, -0.08);   // termosz
  const von = add(new RoundedBoxGeometry(0.11, 0.72, 0.03, 2, 0.01), fa, -0.76, 0.06, -0.14); von.rotation.z = 0.08; const tek = add(new THREE.CylinderGeometry(0.06, 0.06, 0.66, 20), papir, -0.72, 0.06, -0.02); tek.rotation.z = -0.06;   // vonalzó, feltekert papír
  // pántok: a test felszínére vetítjük (sugár a tengelytől kifelé), kicsit kiemelve
  const lo = new THREE.Raycaster(), M = testMesh, regi = [M.matrixWorld.clone(), M.matrixAutoUpdate]; M.matrixWorld.identity();
  const fel = (irany, kozep, e = 0.105) => { const d = irany.clone().normalize(); lo.set(kozep.clone().addScaledVector(d, 3), d.clone().negate()); const t = []; M.raycast(lo, t); t.sort((a, b) => a.distance - b.distance); return [t.length ? t[0].point.clone().addScaledVector(d, e) : kozep.clone().addScaledVector(d, 0.95), d]; };
  for (const s of [-1, 1]) {
    const ut = [], nm = [], x = s * 0.47;
    for (const [fok, xx] of [[142, 0.44], [118, 0.46], [94, 0.48], [70, 0.5], [48, 0.52], [26, 0.55], [6, 0.6], [-12, 0.68]]) { const a = fok * Math.PI / 180, [p, n] = fel(V(0, Math.sin(a), Math.cos(a)), V(s * xx, 0, 0)); ut.push(p); nm.push(n.lerp(V(s, 0, 0), 0.18).normalize()); }
    for (const [fok, y] of [[52, -0.32], [80, -0.4], [115, -0.42]]) { const a = fok * Math.PI / 180, [p, n] = fel(V(s * Math.sin(a), 0, Math.cos(a)), V(0, y, 0)); ut.push(p); nm.push(n); }
    ut.unshift(V(x, 0.62, -0.98)); nm.unshift(V(0, 1, -0.3)); ut.push(V(s * 0.62, -0.38, -0.98)); nm.push(V(s, 0, -0.4));
    add(szalag(ut, nm, 0.1, 0.03), pantV, 0, 0, 0, T);
    // varrás a pánt két szélén
    const g = new THREE.CatmullRomCurve3(ut), nk = new THREE.CatmullRomCurve3(nm);
    for (const o of [-1, 1]) { const q = []; for (let i = 0; i <= 40; i++) { const u = i / 40, t = g.getTangent(u), k = nk.getPoint(u); k.addScaledVector(t, -k.dot(t)).normalize(); q.push(g.getPoint(u).addScaledVector(t.clone().cross(k), o * 0.07).addScaledVector(k, 0.031)); } const v = oltes(new THREE.CatmullRomCurve3(q), 52, cerna, null, 0.028, 0.007); v.userData.sima = true; T.add(v); }
    const cs = new THREE.Group(); T.add(cs); cs.position.copy(ut[6]).addScaledVector(nm[6], 0.035); cs.quaternion.setFromUnitVectors(V(0, 0, 1), nm[6].clone().normalize());   // állító csat a mellkason
    add(new RoundedBoxGeometry(0.21, 0.15, 0.03, 3, 0.014), bor, 0, 0, 0, cs); for (const y of [-0.052, 0.052]) add(new RoundedBoxGeometry(0.25, 0.026, 0.045, 3, 0.011), rez, 0, y, 0.014, cs); for (const xx of [-0.115, 0.115]) add(new RoundedBoxGeometry(0.026, 0.13, 0.045, 3, 0.011), rez, xx, 0, 0.014, cs);
  }
  M.matrixWorld.copy(regi[0]);
  T.traverse((o) => { if (o.isMesh) o.userData.sima = true; });
  return { g: T, h, pant: T.children.filter((o) => o !== h), elol: 0, csill, lev, vaszon, sotet, bor, pantV, szin: "", leng: 0, v: 0, y: 0 };
}
export function taskaFrissit(K, dt, y, dol, elol = 0, raz = 0) {   // elol: 0 = a hátán, 1 = maga elé vette
  const sz = document.documentElement.dataset.taska || "barna";
  if (sz !== K.szin) { K.szin = sz; K.g.visible = sz !== "nincs"; K.csill.visible = sz === "csillagos"; K.lev.visible = !K.csill.visible; const c = TASKA_SZIN[sz]; if (c) { K.vaszon.color.set(c[0]); K.sotet.color.set(c[1]); K.pantV.color.set(c[1]); K.bor.color.set(c[2]); } }
  // ugráskor, lépéskor utánaleng
  const d = Math.min(0.05, dt || 0.03), gy = (y - K.y) / Math.max(d, 0.008); K.y = y; K.v += (-60 * K.leng - 7 * K.v - Math.max(-6, Math.min(6, gy)) * 1.2) * d; K.leng = Math.max(-0.16, Math.min(0.16, K.leng + K.v * d));
  if (elol > 0.001) {
    const w = elol * Math.PI, m = 1 - 0.08 * elol; K.g.visible = true; K.pant.forEach((o) => (o.visible = false)); K.elol = elol;
    K.h.position.set(-Math.sin(w) * 1.45, 0.1 - 0.62 * elol + Math.sin(w) * 0.2 + raz * 0.05, -0.98 * Math.cos(w) + 0.36 * elol); K.h.rotation.set(0.06 - 0.12 * elol, w, raz * 0.07); K.h.scale.setScalar(m); return;
  }
  if (K.elol) { K.elol = 0; K.pant.forEach((o) => (o.visible = true)); K.h.position.set(0, 0.1, -0.98); K.h.rotation.y = 0; K.h.scale.setScalar(1); K.g.visible = sz !== "nincs"; }
  K.h.rotation.x = 0.06 + K.leng; K.h.rotation.z = -dol * 0.25; K.h.position.y = 0.1 + K.leng * 0.35;
}
