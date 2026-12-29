// Megnyerhető kiegészítők (fejre és nyakba): a <html data-fejdisz="…" data-nyakdisz="…"> alapján azonnal cserélődnek.
// Minden darab a fej, illetve a nyak középpontjához készül a dínó méretében; Lapinál kisebbítve ül a könyv tetejére.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { anyagtar, arnyal, oltes } from "./anyagok.js";
const V = (x, y, z) => new THREE.Vector3(x, y, z), G = THREE;
export const FEJDISZEK = ["bojtos", "fedora", "fulhallgato", "szalma", "varazslo", "pilota", "baber"], NYAKDISZEK = ["sal", "csokor"];
// a kalapok és sapkák az egész fejtetőt fedik; a többi alatt látszik a taraj
export const FEDO = ["bojtos", "fedora", "szalma", "varazslo"];
export function csillagForma(r, b = 0.45) { const s = new G.Shape(); for (let i = 0; i < 10; i++) { const w = i * Math.PI / 5 + Math.PI / 2, q = i % 2 ? r * b : r; s[i ? "lineTo" : "moveTo"](Math.cos(w) * q, Math.sin(w) * q); } s.closePath(); return new G.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 3 }); }
const forgat = (m) => { for (const t of [m.map, m.bumpMap]) { t.center.set(0.5, 0.5); t.rotation = Math.PI / 2; } return m; };
const profil = (pt, n = 60, k = 96) => new G.LatheGeometry(new G.SplineCurve(pt.map(([x, y]) => new G.Vector2(x, y))).getPoints(n), k);
const kor = (r, y, n = 48) => new G.CatmullRomCurve3([...Array(n)].map((_, i) => V(Math.sin(i / n * Math.PI * 2) * r, y, Math.cos(i / n * Math.PI * 2) * r)), true);
const epitok = (anyag) => {
  const A = anyagtar(anyag), uj = () => { const g = new G.Group(); g.add2 = (geo, m, x = 0, y = 0, z = 0, sz = g) => { const o = new G.Mesh(geo, m); o.position.set(x, y, z); sz.add(o); return o; }; return g; };
  // gyapjúbojt: sok-sok rövid fonalszál
  const bojt = (r, szinek) => { const n = 620, m = new G.InstancedMesh(new G.CapsuleGeometry(0.014, r * 0.55, 2, 5), A.cerna("#ffffff"), n), M = new G.Matrix4(), Q = new G.Quaternion(), c = new G.Color(); for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, q = Math.sqrt(1 - y * y), w = i * 2.39996, d = V(Math.cos(w) * q, y, Math.sin(w) * q); Q.setFromUnitVectors(V(0, 1, 0), d.clone().add(V(Math.sin(i * 7.1) * 0.16, Math.sin(i * 3.7) * 0.16 - 0.08, Math.sin(i * 5.3) * 0.16)).normalize()); M.compose(d.multiplyScalar(r * (0.66 + 0.07 * Math.sin(i * 12.9))), Q, V(1, 1, 1)); m.setMatrixAt(i, M); m.setColorAt(i, c.set(szinek[i % szinek.length])); } m.raycast = () => {}; return m; };
  return {
    bojtos() {   // kötött gyapjúsapka: mélybordó, nyers színű csíkkal, bordás visszahajtott szegéllyel
      const g = uj(), geo = new G.SphereGeometry(1.12, 112, 48, 0, Math.PI * 2, 0, 1.02), p = geo.attributes.position, sz = [], c1 = new G.Color("#7a2f3a"), c2 = new G.Color("#e8dcc4");
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), c = (y > 0.8 && y < 0.845) || (y > 0.875 && y < 0.92) ? c2 : c1; p.setXYZ(i, x, 0.6 + (y - 0.6) * 1.72, z); sz.push(c.r, c.g, c.b); }
      geo.setAttribute("color", new G.Float32BufferAttribute(sz, 3)); geo.computeVertexNormals(); g.add2(geo, A.kotott("#ffffff", 7, 2.6, { vertexColors: true }));
      const sg = new G.TorusGeometry(0.95, 0.15, 24, 176), q = sg.attributes.position; for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getY(i), q.getX(i)), k = 1 + 0.022 * Math.sin(a * 44); q.setXYZ(i, q.getX(i) * k, q.getY(i) * k, q.getZ(i) * 1.25); } sg.computeVertexNormals();
      const o = g.add2(sg, A.kotott("#682631", 9, 1, { bumpScale: 1.4 }), 0, 0.62, 0); o.rotation.x = Math.PI / 2; const cimke = g.add2(new RoundedBoxGeometry(0.24, 0.15, 0.025, 3, 0.01), A.bor("#9a6a3f"), 0.42, 0.62, 1.035); cimke.rotation.y = 0.4;
      const b = bojt(0.3, ["#e8dcc4", "#d9cab0", "#7a2f3a", "#f0e7d4"]); b.position.y = 1.62; g.add(b); g.rotation.set(-0.3, 0, 0.06); return g;
    },
    fedora() {   // nemezkalap: behajtott tető, ripszszalag, enyhén lehajló karima
      const g = uj(), m = A.barsony("#454a52", "#aab0ba", { side: G.DoubleSide }), t = profil([[0, 1.3], [0.3, 1.36], [0.52, 1.4], [0.63, 1.31], [0.68, 1.08], [0.74, 0.8]], 50), p = t.attributes.position;
      for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const f = Math.max(0, (y - 0.95) / 0.45); y -= f * 0.2 * Math.exp(-Math.pow(x / 0.2, 2)) * (z > -0.5 ? 1 : 0.6); const cs = Math.exp(-Math.pow((z - 0.5) / 0.26, 2)) * f; x *= 1 - 0.3 * cs; y += 0.05 * f * (z > 0 ? 1 : 0.3); p.setXYZ(i, x * 0.97, y, z * 1.06); } t.computeVertexNormals(); g.add2(t, m);
      const k = profil([[0.72, 0.8], [0.86, 0.77], [1.05, 0.79], [1.2, 0.84], [1.215, 0.82], [1.05, 0.755], [0.72, 0.755]], 36), q = k.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), r = Math.hypot(x, z); q.setY(i, q.getY(i) + (r - 0.72) * (0.22 * Math.abs(x / r) - (z > 0 ? 0.24 : -0.16) * Math.pow(z / r, 2))); } k.computeVertexNormals(); g.add2(k, m);
      const sz = g.add2(new G.CylinderGeometry(0.715, 0.76, 0.2, 72, 1, true), A.vaszon("#7a2f3a", 14, 1, { side: G.DoubleSide, bumpScale: 0.8 }), 0, 0.89, 0); sz.scale.set(0.98, 1, 1.07); const cs = g.add2(new RoundedBoxGeometry(0.07, 0.2, 0.2, 3, 0.02), sz.material, -0.755, 0.89, 0.06); cs.rotation.z = -0.1;
      g.children.forEach((o) => (o.position.y -= 0.02)); g.rotation.set(-0.24, 0, 0.07); return g;
    },
    fulhallgato(rx, rz, n) {   // fejhallgató: bőrpánt, dió burkolat, sárgaréz részletek
      const g = uj(), w = n > 2 ? 1.36 : 1.2, bor = A.bor("#3a2b24", 3, 1), dio = A.bor("#7a5234", 1, 1, { roughness: 0.38, clearcoat: 0.6, bumpScale: 0.4 }), rez = A.rez(), H = new G.Group(); g.add(H); H.position.set(0, n > 2 ? 0 : 0.06, -0.12);
      const iv = (r, m) => [...Array(33)].map((_, i) => { const a = (i / 32 - 0.5) * 2 * m; return V(Math.sin(a) * r, Math.cos(a) * (n > 2 ? 0.98 : 1.12), 0); });
      const p1 = g.add2(new G.TubeGeometry(new G.CatmullRomCurve3(iv(w, 0.95)), 80, 0.075, 14), bor, 0, 0, 0, H); p1.scale.z = 2.1; for (const z of [-0.1, 0.1]) H.add(oltes(new G.CatmullRomCurve3(iv(w + 0.055, 0.88).map((p) => p.multiply(V(1, 1.05, 1)))), 58, A.cerna("#c9a36a"), V(0, 0, z), 0.018, 0.006));
      for (const z of [-0.06, 0.06]) g.add2(new G.TubeGeometry(new G.CatmullRomCurve3(iv(w + 0.02, 1.42)), 80, 0.02, 10), rez, 0, 0, z, H);
      for (const s of [-1, 1]) { const c = new G.Group(); c.position.set(s * (w + 0.03), 0.05, 0); c.rotation.z = -s * (Math.PI / 2 - 0.05); H.add(c); const l = (geo, m, y) => g.add2(geo, m, 0, y, 0, c);
        l(profil([[0, -0.06], [0.3, -0.06], [0.37, 0], [0.37, 0.08], [0.33, 0.13], [0, 0.13]], 40, 56), bor, -0.03); const pr = new G.TorusGeometry(0.3, 0.095, 16, 56); const o = l(pr, bor, -0.06); o.rotation.x = Math.PI / 2; l(new G.CylinderGeometry(0.315, 0.345, 0.07, 56), dio, 0.13); const gy = l(new G.TorusGeometry(0.335, 0.018, 10, 56), rez, 0.105); gy.rotation.x = Math.PI / 2; const g2 = l(new G.TorusGeometry(0.16, 0.012, 8, 40), rez, 0.166); g2.rotation.x = Math.PI / 2; l(new G.CylinderGeometry(0.055, 0.055, 0.02, 24), rez, 0.17); }
      return g;
    },
    szalma() {   // fonott szalmakalap sötét szalaggal
      const g = uj(), m = A.fonat("#efd6a4", 9, 5, { side: G.DoubleSide }); g.add2(arnyal(profil([[0, 1.36], [0.4, 1.35], [0.56, 1.28], [0.64, 1.12], [0.69, 0.8], [0.8, 0.76], [1.02, 0.77], [1.22, 0.83], [1.24, 0.8], [1.02, 0.72], [0.7, 0.71]]), 0.75), Object.assign(m, { vertexColors: true }));
      const sz = A.vaszon("#2f3f52", 14, 1, { side: G.DoubleSide, bumpScale: 0.8 }); g.add2(new G.CylinderGeometry(0.685, 0.715, 0.17, 64, 1, true), sz, 0, 0.89, 0); const cs = g.add2(new RoundedBoxGeometry(0.07, 0.17, 0.2, 3, 0.02), sz, -0.71, 0.89, 0.05); cs.rotation.z = -0.1; const sr = g.add2(new G.TorusGeometry(1.235, 0.018, 8, 96), A.bor("#8a6238"), 0, 0.815, 0); sr.rotation.x = Math.PI / 2;
      g.children.forEach((o) => (o.position.y -= 0.02)); g.rotation.x = -0.24; return g;
    },
    varazslo() {   // éjkék bársony varázslósüveg hímzett csillagokkal, bőrszíjjal
      const g = uj(), m = A.barsony("#262b4d", "#8f9ce0", { side: G.DoubleSide }), geo = new G.CylinderGeometry(0.02, 0.62, 1.12, 64, 40), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const u = (p.getY(i) + 0.56) / 1.12, h = Math.max(0, u - 0.5), a = Math.atan2(p.getZ(i), p.getX(i)), r = 1 - 0.1 * Math.sin(u * 9) + 0.05 * Math.sin(u * 26 + a * 2) * (1 - u); p.setX(i, p.getX(i) * r + h * h * 1.5); p.setZ(i, p.getZ(i) * r); p.setY(i, p.getY(i) - h * h * 0.75); } geo.computeVertexNormals(); g.add2(geo, m, 0, 1.33, 0);
      const kr = profil([[0.55, 0.8], [0.8, 0.79], [1.05, 0.84], [1.16, 0.9], [1.17, 0.87], [1.05, 0.79], [0.6, 0.74]], 40), q = kr.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), r = Math.hypot(x, z); q.setY(i, q.getY(i) + Math.max(0, r - 0.7) * 0.13 * Math.sin(Math.atan2(z, x) * 3 + 0.6)); } kr.computeVertexNormals(); g.add2(kr, m);
      g.add2(new G.CylinderGeometry(0.59, 0.635, 0.13, 64, 1, true), A.bor("#6d4228", 6, 0.5, { side: G.DoubleSide }), 0, 0.88, 0); const cs = new G.Group(), rez = A.rez(); cs.position.set(0, 0.88, 0.64); cs.rotation.x = -0.15; g.add(cs); for (const x of [-0.11, 0.11]) g.add2(new RoundedBoxGeometry(0.035, 0.21, 0.045, 3, 0.014), rez, x, 0, 0, cs); for (const y of [-0.09, 0.09]) g.add2(new RoundedBoxGeometry(0.25, 0.035, 0.045, 3, 0.014), rez, 0, y, 0, cs);
      const ar = A.arany({ roughness: 0.42 }); for (const [w, y, r] of [[0.35, 1.17, 0.1], [-0.55, 1.3, 0.07], [0.95, 1.36, 0.06], [-0.05, 1.45, 0.05], [2.4, 1.15, 0.09], [3.5, 1.2, 0.08], [-1.5, 1.12, 0.085]]) { const u = (y - 0.77) / 1.12, R = 0.62 + (0.02 - 0.62) * u + 0.005, o = g.add2(csillagForma(r, 0.4), ar, Math.sin(w) * R * (1 - 0.1 * Math.sin(u * 9)) + Math.pow(Math.max(0, u - 0.5), 2) * 1.5, y, Math.cos(w) * R * (1 - 0.1 * Math.sin(u * 9))); o.rotation.set(0, w, 0); o.rotateX(-0.45); o.rotateZ(w); }
      g.children.forEach((o) => (o.position.y -= 0.02)); g.rotation.x = -0.24; return g;
    },
    pilota(rx, rz, n) {   // homlokra tolt pilótaszemüveg: bőrszíj, rézkeret, füstüveg
      const g = uj(), bor = A.bor("#6d4228", 5, 1), sotet = A.bor("#3f2a1f", 2, 1), rez = A.rez(), lapos = n > 2, sz = g.add2(new G.TubeGeometry(gyuru(lapos ? 1.24 : 0.99, lapos ? 0.66 : 1.0, lapos ? 6 : 2), 120, 0.05, 12, true), bor, 0, 0, 0); sz.scale.y = 2.1;
      const uv = anyag("#3c4a50", { roughness: 0.06, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 3 });
      for (const s of [-1, 1]) { const c = new G.Group(); c.position.set(s * 0.36, 0.02, lapos ? 0.68 : 0.93); c.rotation.set(-0.12, s * (lapos ? 0.05 : 0.34), 0); g.add(c); const pr = g.add2(new G.TorusGeometry(0.27, 0.085, 16, 48), sotet, 0, 0, 0, c); pr.scale.set(1.06, 0.95, 1.1);
        const k = g.add2(new G.CylinderGeometry(0.265, 0.29, 0.14, 48, 1, true), rez, 0, 0, 0.09, c); k.rotation.x = Math.PI / 2; k.material.side = G.DoubleSide; g.add2(new G.TorusGeometry(0.265, 0.03, 12, 48), rez, 0, 0, 0.16, c); const u = g.add2(new G.SphereGeometry(0.26, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), uv, 0, 0, 0.12, c); u.rotation.x = Math.PI / 2; u.scale.y = 0.32;
        for (let i = 0; i < 6; i++) g.add2(new G.SphereGeometry(0.016, 10, 8), rez, Math.cos(i * Math.PI / 3) * 0.265, Math.sin(i * Math.PI / 3) * 0.265, 0.19, c); }
      const h = g.add2(new G.CapsuleGeometry(0.03, 0.1, 4, 10), rez, 0, 0.05, lapos ? 0.76 : 1.08); h.rotation.z = Math.PI / 2; const K = new G.Group(); K.add(g); K.position.y = 0; g.position.set(0, lapos ? 0.9 : 0.6, lapos ? 0 : 0); g.rotation.x = lapos ? -0.05 : -0.36; return K;
    },
    baber(rx, rz, n) {   // arany babérkoszorú: két ág, hátul összefogva, elöl nyitott
      const g = uj(), ar = A.arany(), s = new G.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.1, 0.06, 0.1, 0.22, 0, 0.36); s.bezierCurveTo(-0.1, 0.22, -0.1, 0.06, 0, 0);
      const lg = new G.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 10 }), p = lg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + Math.abs(p.getX(i)) * 0.45 + Math.pow(p.getY(i), 2) * 0.55); lg.computeVertexNormals();
      const lapos = n > 2, kr = gyuru(lapos ? 1.14 : 0.95, lapos ? 0.62 : 0.97, lapos ? 5 : 2), db = 15, lev = new G.InstancedMesh(lg, ar, db * 6), M = new G.Matrix4(), Q = new G.Quaternion(); let k = 0; g.add2(new G.TubeGeometry(kr, 120, 0.03, 10, true), ar);
      for (const o of [-1, 1]) for (let i = 0; i < db; i++) { const u = 0.5 - o * (0.5 - (i + 0.6) / db * 0.45), b = (u + 1) % 1, q = kr.getPointAt(b), t = kr.getTangentAt(b).multiplyScalar(kr.getPointAt((b + 0.01) % 1).z > q.z ? 1 : -1), ki = V(q.x, 0, q.z).normalize();
        for (const e of [-1, 0, 1]) { const ir = t.clone().multiplyScalar(0.8).addScaledVector(V(0, 1, 0), e * 0.62 + 0.12).addScaledVector(ki, e ? 0.16 : 0.34).normalize(), x = ir.clone().cross(ki).normalize(), z = x.clone().cross(ir); Q.setFromRotationMatrix(new G.Matrix4().makeBasis(x, ir, z)); M.compose(q.clone().addScaledVector(ki, 0.02), Q, V(1, 1, 1).multiplyScalar(0.98 - 0.02 * i + (e ? 0 : 0.08))); lev.setMatrixAt(k++, M); } }
      lev.raycast = () => {}; g.add(lev); const bo = new G.InstancedMesh(new G.SphereGeometry(0.042, 14, 10), ar, 14); for (let i = 0; i < 14; i++) { const q = kr.getPointAt((i + 0.5) / 14), ki = V(q.x, 0, q.z).normalize(); M.makeTranslation(q.x + ki.x * 0.09, q.y + (i % 2 ? 0.09 : -0.07), q.z + ki.z * 0.09); bo.setMatrixAt(i, M); } bo.raycast = () => {}; g.add(bo);
      const K = new G.Group(); K.add(g); g.position.set(0, lapos ? 0.9 : 0.7, 0); g.rotation.x = lapos ? -0.08 : -0.36; return K;
    },
    // --- nyakdíszek: rx, rz = a nyak ellipszise, n = mennyire szögletes (Lapi könyv alakú)
    sal(rx, rz, n) {   // vastag kötött sál, a végén sötét csíkokkal és rojttal
      const g = uj(), m = forgat(A.kotott("#c4a078", 1.2, 13)), geo = new G.TubeGeometry(gyuru(rx, rz, n), 140, 0.155, 18, true); g.add2(geo, m).scale.y = 1.18; const k2 = g.add2(new G.TubeGeometry(gyuru(rx * 1.04, rz * 1.05, n), 140, 0.11, 14, true), m, 0, -0.12, 0.01); k2.rotation.z = 0.05;
      const lo = new G.Group(); lo.position.set(rx * 0.5, -0.06, rz * (n > 2 ? 1 : 0.9) + 0.1); g.add(lo); g.leng = lo; const m2 = A.kotott("#ffffff", 1, 2, { vertexColors: true }), cs = A.cerna("#c4a078"); g.add2(new G.SphereGeometry(0.17, 28, 20), A.kotott("#b8946c", 2, 1), 0, 0, 0.02, lo).scale.set(1.05, 1, 0.85);
      const c1 = new G.Color("#c4a078"), c2 = new G.Color("#3a4456"), c3 = new G.Color("#7a2f3a");
      for (const [x, h, r] of [[-0.06, 0.62, -0.1], [0.13, 0.5, 0.22]]) { const q = new G.Group(); q.rotation.z = r; q.rotation.x = -0.05; lo.add(q); const geo2 = new G.BoxGeometry(0.27, h, 0.085, 10, 36, 4), p = geo2.attributes.position, sz = [], uv = geo2.attributes.uv; for (let i = 0; i < p.count; i++) { const v = p.getY(i) / h + 0.5, e = 1 - Math.pow(Math.abs(p.getX(i)) / 0.135, 4) * 0.55, c = v < 0.1 || (v > 0.17 && v < 0.27) ? c2 : v > 0.31 && v < 0.35 ? c3 : c1; p.setZ(i, p.getZ(i) * e); uv.setXY(i, p.getX(i) / 0.27 + 0.5, v); sz.push(c.r, c.g, c.b); } geo2.setAttribute("color", new G.Float32BufferAttribute(sz, 3)); geo2.computeVertexNormals();
        g.add2(geo2, m2, x, -h / 2 - 0.04, x > 0 ? -0.03 : 0.04, q); for (let i = 0; i < 8; i++) { const f = g.add2(new G.CapsuleGeometry(0.013, 0.1, 3, 6), cs, x - 0.115 + i * 0.033, -h - 0.09, x > 0 ? -0.03 : 0.04, q); f.rotation.z = Math.sin(i * 5) * 0.12; } }
      return g;
    },
    csokor(rx, rz, n) {   // bársony csokornyakkendő
      const g = uj(), m = A.barsony("#6a2433", "#e08a98"), t = new G.Group(); t.position.set(0, -0.02, rz + 0.13); g.add(t); if (n <= 2) { const sz = g.add2(new G.TubeGeometry(gyuru(rx * 0.95, rz * 0.97, n), 90, 0.035, 10, true), m); sz.scale.y = 1.9; }
      for (const s of [-1, 1]) { const geo = new G.SphereGeometry(0.29, 56, 36), p = geo.attributes.position; for (let j = 0; j < p.count; j++) { const x = p.getX(j), y = p.getY(j), u = (x / 0.29 + 1) / 2, r = 0.02 * Math.sin(y / 0.29 * 7) * (1 - u); p.setX(j, x + Math.max(0, u - 0.75) * 0.12 * (1 - Math.pow(y / 0.29, 2)) * -0.6); p.setY(j, y * (0.32 + 0.72 * Math.pow(u, 0.8))); p.setZ(j, p.getZ(j) * (0.42 + 0.1 * u) + (p.getZ(j) > 0 ? r : 0)); } geo.computeVertexNormals(); const o = g.add2(geo, m, s * 0.3, 0, 0, t); o.rotation.y = s < 0 ? Math.PI : 0; if (s < 0) o.scale.z = 1; }
      const k = g.add2(new RoundedBoxGeometry(0.16, 0.23, 0.2, 5, 0.06), A.barsony("#571b28", "#e08a98"), 0, 0, 0.04, t); k.rotation.z = 0.03; return g;
    },
  };
};
function gyuru(rx, rz, n) { const p = [], f = (v) => Math.sign(v) * Math.pow(Math.abs(v), 2 / n); for (let i = 0; i < 40; i++) { const w = i / 40 * Math.PI * 2; p.push(V(f(Math.sin(w)) * rx, 0, f(Math.cos(w)) * rz)); } return new G.CatmullRomCurve3(p, true); }

// fej, nyak: hova kerüljön; nyakM = [rx, rz, szögletesség]
export function kiegEpit(fej, nyak, anyag, nyakM) { return { fej, nyak, anyag, nyakM, ep: epitok(anyag), kesz: {}, f: null, n: null, fNev: "", nNev: "", e: 0, v: 0, y: 0, vy: 0 }; }
function be(K, nev, hova) {
  if (!nev) return null;
  if (!K.kesz[nev]) { const g = K.kesz[nev] = K.ep[nev](...K.nyakM); g.traverse((o) => { if (o.isMesh) { o.userData.sima = true; o.castShadow = o.receiveShadow = true; } }); hova.add(g); }
  if (!K.lapos && FEDO.includes(nev)) K.kesz[nev].position.z = -0.08; K.kesz[nev].visible = true; return K.kesz[nev];
}
export function kiegFrissit(K, dt, y, ossz) {
  const D = document.documentElement.dataset, f = FEJDISZEK.includes(D.fejdisz) ? D.fejdisz : "", n = NYAKDISZEK.includes(D.nyakdisz) ? D.nyakdisz : "";
  if (f !== K.fNev) { if (K.f) K.f.visible = false; K.fNev = f; K.f = be(K, f, K.fej); }
  if (n !== K.nNev) { if (K.n) K.n.visible = false; K.nNev = n; K.n = be(K, n, K.nyak); }
  // ugráskor a sapka kicsit megemelkedik és visszahuppan, a sál vége leng
  const d = Math.min(0.05, dt || 0.03), vy = (y - K.y) / Math.max(d, 0.008), gy = Math.max(-30, Math.min(30, (vy - K.vy) / Math.max(d, 0.008))); K.y = y; K.vy = vy;
  K.v += (-190 * K.e - 15 * K.v - gy * 0.55) * d; K.e = Math.max(0, Math.min(0.13, K.e + K.v * d)); if (K.e === 0 && K.v < 0) K.v = 0;
  if (K.f) { K.f.position.y = FEDO.includes(f) ? K.e : K.e * 0.4; if (K.lapos && FEDO.includes(f)) K.f.rotation.x = -0.06; } if (K.n && K.n.leng) { K.n.leng.rotation.z = Math.sin(ossz * 1.9) * 0.05 + K.e * 1.2; K.n.leng.rotation.x = -K.e * 2; }
}
