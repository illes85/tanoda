// Lexi iskolatáskája: hajtókás hátizsák zsebbel, csatokkal, kulaccsal; a pánt a test felszínét követi (elöl végigfut a mellkasán).
// A színe a <html data-taska="…"> alapján azonnal vált; "nincs" = levette.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const TASKA_SZIN = { piros: ["#e0393f", "#b3242d", "#ffc93d"], kek: ["#3d6be8", "#2849b4", "#ffd257"], sarga: ["#ffc02e", "#e29a10", "#e0393f"], lila: ["#9a5be0", "#7238b8", "#7de3c4"] };

// a régi, modellbe sütött táska (piros + sárga csúcsok) kivágása; a narancs tüskék és a krém has maradnak
export function regiTaskaKi(geo) {
  const c = geo.attributes.color, i = geo.index; if (!c || !i) return;
  const t = (v) => c.getX(v) > 0.35 && c.getZ(v) < 0.12 && (c.getY(v) < 0.1 || c.getY(v) > 0.42), ki = [];
  for (let k = 0; k < i.count; k += 3) { const a = i.getX(k), b = i.getX(k + 1), d = i.getX(k + 2); if (!(t(a) && t(b) && t(d))) ki.push(a, b, d); }
  geo.setIndex(ki);
}
// lekerekített szalag a megadott pontok mentén; norm: merre van a „kifelé”
function szalag(pontok, norm, szel, vast) {
  const g = new THREE.CatmullRomCurve3(pontok), n = 48, m = 10, poz = [], idx = [], nk = new THREE.CatmullRomCurve3(norm);
  for (let i = 0; i <= n; i++) {
    const u = i / n, p = g.getPoint(u), t = g.getTangent(u), k = nk.getPoint(u); k.addScaledVector(t, -k.dot(t)).normalize(); const o = t.clone().cross(k);
    for (let j = 0; j < m; j++) { const a = j / m * Math.PI * 2, x = Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.5) * szel, y = Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.6) * vast; poz.push(p.x + o.x * x + k.x * y, p.y + o.y * x + k.y * y, p.z + o.z * x + k.z * y); }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; idx.push(a, b, a + m, b, b + m, a + m); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(poz, 3)); geo.setIndex(idx); geo.computeVertexNormals(); return geo;
}
export function taskaEpit(torzs, testMesh, anyag) {
  const T = new THREE.Group(); torzs.add(T);
  const vaszon = anyag("#e0393f", { roughness: 0.75, clearcoat: 0, sheen: 0.4, sheenRoughness: 0.6 }), sotet = anyag("#b3242d", { roughness: 0.75, clearcoat: 0 }), disz = anyag("#ffc93d", { roughness: 0.5, clearcoat: 0.3 }), fem = anyag("#f4f6fb", { roughness: 0.25, metalness: 0.5 }), viz = anyag("#58c7f3", { roughness: 0.15, transmission: 0 }), feher = anyag("#ffffff", { roughness: 0.4 }), zold = anyag("#17995a", { roughness: 0.5 });
  const h = new THREE.Group(); h.position.set(0, 0.1, -0.98); h.rotation.x = 0.06; T.add(h);   // maga a táska (z-ben hátrafelé nő)
  const add = (geo, m, x, y, z, szulo = h) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.userData.sima = true; szulo.add(o); return o; };
  add(new RoundedBoxGeometry(1.42, 1.3, 0.6, 5, 0.22), vaszon, 0, 0, -0.1);
  const fedo = add(new RoundedBoxGeometry(1.48, 0.66, 0.64, 5, 0.2), sotet, 0, 0.36, -0.14); fedo.rotation.x = 0.03;   // hajtóka
  add(new RoundedBoxGeometry(1.0, 0.56, 0.24, 5, 0.1), disz, 0, -0.32, -0.44);   // elülső zseb
  add(new RoundedBoxGeometry(1.03, 0.16, 0.27, 4, 0.07), sotet, 0, -0.09, -0.44);
  for (const s of [-1, 1]) {
    add(new RoundedBoxGeometry(0.13, 0.5, 0.05, 3, 0.02), disz, s * 0.42, 0.14, -0.475); add(new RoundedBoxGeometry(0.2, 0.15, 0.07, 3, 0.03), fem, s * 0.42, 0.02, -0.5);   // csatok
    add(new RoundedBoxGeometry(0.26, 0.52, 0.4, 4, 0.1), sotet, s * 0.76, -0.3, -0.08);   // oldalzseb
  }
  // kis levél a hajtókán (a Kuko jele)
  const l = new THREE.Shape(); l.moveTo(-0.17, -0.17); l.bezierCurveTo(-0.25, 0.08, -0.06, 0.24, 0.22, 0.22); l.bezierCurveTo(0.24, -0.06, 0.08, -0.25, -0.17, -0.17);
  const lev = new THREE.Group(); lev.position.set(0, 0.4, -0.455); lev.rotation.y = Math.PI; h.add(lev);
  add(new THREE.ExtrudeGeometry(l, { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }), feher, 0, 0, 0, lev);
  const er = (x1, y1, x2, y2) => { const o = add(new RoundedBoxGeometry(Math.hypot(x2 - x1, y2 - y1), 0.03, 0.03, 2, 0.012), zold, (x1 + x2) / 2, (y1 + y2) / 2, 0.045, lev); o.rotation.z = Math.atan2(y2 - y1, x2 - x1); };
  er(-0.27, -0.27, 0.13, 0.13); er(-0.03, -0.03, -0.03, 0.12); er(-0.03, -0.03, 0.12, -0.03);   // erezet, szár
  const fog = add(new THREE.TorusGeometry(0.17, 0.045, 10, 24, Math.PI), sotet, 0, 0.66, -0.1); fog.scale.y = 0.9;   // fogantyú
  add(new THREE.CylinderGeometry(0.13, 0.13, 0.56, 20), viz, 0.8, -0.02, -0.08); add(new THREE.CylinderGeometry(0.09, 0.12, 0.13, 18), feher, 0.8, 0.31, -0.08);   // kulacs
  const vonalzo = add(new RoundedBoxGeometry(0.13, 0.8, 0.03, 2, 0.012), disz, -0.78, 0.08, -0.08); vonalzo.rotation.z = 0.1;
  // pántok: a test felszínére vetítjük (sugár a tengelytől kifelé), kicsit kiemelve
  const lo = new THREE.Raycaster(), M = testMesh, regi = [M.matrixWorld.clone(), M.matrixAutoUpdate]; M.matrixWorld.identity();
  const fel = (irany, kozep, e = 0.105) => { const d = irany.clone().normalize(); lo.set(kozep.clone().addScaledVector(d, 3), d.clone().negate()); const t = []; M.raycast(lo, t); t.sort((a, b) => a.distance - b.distance); return [t.length ? t[0].point.clone().addScaledVector(d, e) : kozep.clone().addScaledVector(d, 0.95), d]; };
  for (const s of [-1, 1]) {
    const ut = [], nm = [], x = s * 0.47;
    for (const [fok, xx] of [[142, 0.44], [118, 0.46], [94, 0.48], [70, 0.5], [48, 0.52], [26, 0.55], [6, 0.6], [-12, 0.68]]) { const a = fok * Math.PI / 180, [p, n] = fel(V(0, Math.sin(a), Math.cos(a)), V(s * xx, 0, 0)); ut.push(p); nm.push(n.lerp(V(s, 0, 0), 0.18).normalize()); }
    for (const [fok, y] of [[52, -0.32], [80, -0.4], [115, -0.42]]) { const a = fok * Math.PI / 180, [p, n] = fel(V(s * Math.sin(a), 0, Math.cos(a)), V(0, y, 0)); ut.push(p); nm.push(n); }
    ut.unshift(V(x, 0.62, -0.98)); nm.unshift(V(0, 1, -0.3)); ut.push(V(s * 0.62, -0.38, -0.98)); nm.push(V(s, 0, -0.4));
    add(szalag(ut, nm, 0.1, 0.03), vaszon, 0, 0, 0, T);
    const cs = add(new RoundedBoxGeometry(0.25, 0.13, 0.07, 3, 0.03), disz, 0, 0, 0, T); cs.position.copy(ut[6]).addScaledVector(nm[6], 0.03); cs.quaternion.setFromUnitVectors(V(0, 0, 1), nm[6]);   // állító csat a mellkason
  }
  M.matrixWorld.copy(regi[0]);
  T.traverse((o) => { if (o.isMesh) o.userData.sima = true; });
  return { g: T, h, vaszon, sotet, disz, szin: "", leng: 0, v: 0, y: 0 };
}
export function taskaFrissit(K, dt, y, dol) {
  const sz = document.documentElement.dataset.taska || "piros";
  if (sz !== K.szin) { K.szin = sz; K.g.visible = sz !== "nincs"; const c = TASKA_SZIN[sz]; if (c) { K.vaszon.color.set(c[0]); K.sotet.color.set(c[1]); K.disz.color.set(c[2]); } }
  // ugráskor, lépéskor utánaleng
  const d = Math.min(0.05, dt || 0.03), gy = (y - K.y) / Math.max(d, 0.008); K.y = y; K.v += (-60 * K.leng - 7 * K.v - Math.max(-6, Math.min(6, gy)) * 1.2) * d; K.leng = Math.max(-0.16, Math.min(0.16, K.leng + K.v * d));
  K.h.rotation.x = 0.06 + K.leng; K.h.rotation.z = -dol * 0.25; K.h.position.y = 0.1 + K.leng * 0.35;
}
