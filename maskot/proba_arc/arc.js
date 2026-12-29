import * as THREE from "three";
// PRÓBA: új arc – a fej felületére simuló száj, szemhéj, szemöldök, pír. A régi (elrejtett) arcrészek pózából olvassa, mit kell mutatnia.
const sima01 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function ujArc(D, anyag, SZ, V) {
  const fejM = D.fej.children.find((m) => m.isMesh && m.visible && m.geometry.attributes.position.count > 3000), geo = fejM.geometry, P = geo.attributes.position, N = geo.attributes.normal;
  for (let i = 0; i < P.count; i++) {   // pufi pofik, kerekebb orr
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i); let d = 0;
    if (z > 0.2) { d += V.pofi * Math.exp(-(((Math.abs(x) - 0.62) / 0.26) ** 2) - ((y + 0.3) / 0.24) ** 2); d += V.orr * Math.exp(-((x / 0.36) ** 2) - ((y + 0.13) / 0.17) ** 2) * sima01(0.6, 1, z); }
    P.setXYZ(i, x + N.getX(i) * d, y + N.getY(i) * d, z + N.getZ(i) * d);
  }
  P.needsUpdate = true; geo.computeVertexNormals();
  // magasságtérkép: adott (x, y)-nál hol van a fej elülső felülete
  const G = 90, X0 = -1.1, Y0 = -1, L = 2.2, H = new Float32Array((G + 1) * (G + 1)).fill(-9), I = geo.index;
  for (let t = 0; t < I.count; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => I.getX(t + k)), p = [a, b, c].map((k) => [(P.getX(k) - X0) / L * G, (P.getY(k) - Y0) / L * G, P.getZ(k)]);
    if (Math.max(p[0][2], p[1][2], p[2][2]) < 0) continue; const den = (p[1][1] - p[2][1]) * (p[0][0] - p[2][0]) + (p[2][0] - p[1][0]) * (p[0][1] - p[2][1]); if (Math.abs(den) < 1e-9) continue;
    for (let i = Math.max(0, Math.ceil(Math.min(p[0][0], p[1][0], p[2][0]))); i <= Math.min(G, Math.max(p[0][0], p[1][0], p[2][0])); i++) for (let j = Math.max(0, Math.ceil(Math.min(p[0][1], p[1][1], p[2][1]))); j <= Math.min(G, Math.max(p[0][1], p[1][1], p[2][1])); j++) {
      const u = ((p[1][1] - p[2][1]) * (i - p[2][0]) + (p[2][0] - p[1][0]) * (j - p[2][1])) / den, v = ((p[2][1] - p[0][1]) * (i - p[2][0]) + (p[0][0] - p[2][0]) * (j - p[2][1])) / den, w = 1 - u - v;
      if (u < -1e-3 || v < -1e-3 || w < -1e-3) continue; const z = u * p[0][2] + v * p[1][2] + w * p[2][2], k = j * (G + 1) + i; if (z > H[k]) H[k] = z;
    }
  }
  const zH = (x, y) => { const fx = Math.min(G - 0.001, Math.max(0, (x - X0) / L * G)), fy = Math.min(G - 0.001, Math.max(0, (y - Y0) / L * G)), i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j, h = (q, r) => Math.max(0, H[r * (G + 1) + q]); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
  // elvékonyodó, felületre simuló cső
  const cso = (n, r8 = 8) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * r8 * 3), 3)); const ix = []; for (let i = 0; i < n - 1; i++) for (let k = 0; k < r8; k++) { const a = i * r8 + k, b = i * r8 + (k + 1) % r8; ix.push(a, a + r8, b, b, a + r8, b + r8); } g.setIndex(ix); return { g, n, r8 }; };
  const csoRajz = (C, pont, sugar) => { const A = C.g.attributes.position; for (let i = 0; i < C.n; i++) { const t = i / (C.n - 1), p = pont(t), q = pont(Math.min(1, t + 0.01)), o = pont(Math.max(0, t - 0.01)), dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1, r = sugar(t); for (let k = 0; k < C.r8; k++) { const a = k / C.r8 * 6.2832, c = Math.cos(a) * r; A.setXYZ(i * C.r8 + k, p[0] - dy / l * c, p[1] + dx / l * c, p[2] + Math.sin(a) * r); } } A.needsUpdate = true; C.g.computeVertexNormals(); };
  const sotet = "#" + new THREE.Color(SZ.sotet).multiplyScalar(0.28).getHexString();
  const vonal = anyag(sotet, { roughness: 0.6, clearcoat: 0.1 }), bor = anyag(SZ.bor, { roughness: 0.8, clearcoat: 0, sheen: 0.6, sheenRoughness: 0.4, sheenColor: new THREE.Color(SZ.feny) });
  const F = new THREE.Group(); D.fej.add(F);
  // száj
  const Y = V.szajY, w = V.szajW, n = 34, m = 16, ajak = cso(n), also = cso(n), ajakM = new THREE.Mesh(ajak.g, vonal), alsoM = new THREE.Mesh(also.g, vonal); F.add(ajakM, alsoM);
  const bel = new THREE.BufferGeometry(); bel.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * m * 3), 3)); bel.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * m * 3), 3)); { const ix = []; for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j; ix.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); } bel.setIndex(ix); }
  const belM = new THREE.Mesh(bel, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); F.add(belM);
  const fogA = anyag("#fffaf0", { roughness: 0.25, clearcoat: 0.8 }), fogak = (V.fog || []).map((x) => { const f = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), fogA); f.scale.set(0.8, 1.15, 0.5); F.add(f); f.userData.x = x; return f; });
  const cS = new THREE.Color("#3a0d18"), cM = new THREE.Color("#7a1f33"), cN = new THREE.Color("#ff7d96"), cT = new THREE.Color();
  const szajRajz = (mos, ny) => {
    const W = w * (1 - 0.12 * ny), felso = (t) => { const x = 2 * t - 1; return [x * W, Y + mos * V.iv * (1 - 0.5 * ny) * (x * x - 0.45) + V.ferde * x * mos + ny * 0.03]; }, le = (t) => { const x = 2 * t - 1, f = felso(t); return [f[0] * (1 - 0.06 * ny), f[1] - ny * V.nyit * Math.pow(Math.max(0, 1 - x * x), 0.62)]; }, ra = (p, e) => [p[0], p[1], zH(p[0], p[1]) + e + 0.012];
    csoRajz(ajak, (t) => ra(felso(t), 0.03), (t) => 0.004 + V.vast * Math.pow(Math.sin(Math.PI * Math.min(0.96, Math.max(0.04, t))), 0.55)); alsoM.visible = belM.visible = ny > 0.05;
    if (belM.visible) { csoRajz(also, (t) => ra(le(t), 0.03), (t) => 0.004 + V.vast * 0.75 * Math.pow(Math.sin(Math.PI * Math.min(0.96, Math.max(0.04, t))), 0.5));
      const A = bel.attributes.position, C = bel.attributes.color; for (let i = 0; i < n; i++) { const t = i / (n - 1), a = felso(t), b = le(t); for (let j = 0; j < m; j++) { const v = j / (m - 1), x = a[0] + (b[0] - a[0]) * v, y = a[1] + (b[1] - a[1]) * v; A.setXYZ(i * m + j, x, y, zH(x, y) + 0.036); const ty = (y - (Y - mos * V.iv * 0.45 - ny * V.nyit * 0.98)) / (ny * V.nyit * 0.52), ny2 = (x / (W * 0.6)) ** 2 + ty * ty; cT.copy(cS).lerp(cM, v * 0.9).lerp(cN, 1 - sima01(0.75, 1.0, ny2)); C.setXYZ(i * m + j, cT.r, cT.g, cT.b); } } A.needsUpdate = C.needsUpdate = true; }
    for (const f of fogak) { const p = felso(0.5 + f.userData.x / 2); f.visible = mos > 0; f.position.set(p[0], p[1] - 0.045, zH(p[0], p[1]) + 0.035); }
  };
  // orrlyuk, pír
  for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), vonal); o.scale.set(1.05, 0.62, 0.4); o.rotation.z = s * 0.45; o.position.set(s * 0.13, -0.17, zH(s * 0.13, -0.17) + 0.02); F.add(o); }
  const pc = document.createElement("canvas"); pc.width = pc.height = 64; { const x = pc.getContext("2d"), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, "rgba(255,110,140,.85)"); g.addColorStop(0.5, "rgba(255,120,150,.5)"); g.addColorStop(1, "rgba(255,120,150,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace;
  for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(V.pir * 1.25, V.pir, 14, 10), A = g.attributes.position; for (let i = 0; i < A.count; i++) { const x = A.getX(i) + s * 0.66, y = A.getY(i) - 0.27; A.setXYZ(i, x, y, zH(x, y) + 0.06); } F.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: pt, transparent: true, depthWrite: false }))); }
  // szemek: nagyobb szivárványhártya, fölső és alsó szemhéj
  const hejak = D.szem.map((sz, i) => {
    const s = i ? 1 : -1, cs = sz.csoport; cs.position.set(s * V.szemX, V.szemY, V.szemZ); cs.rotation.y = s * 0.13; const g = new THREE.Group(); g.scale.set(1.05 * V.szem, 1.13 * V.szem, 0.56 * V.szem); g.position.copy(cs.position); g.rotation.copy(cs.rotation); D.fej.add(g);
    cs.children.forEach((c) => { if (c.geometry && c.geometry.parameters.thetaLength < 1) c.visible = false; }); sz.pup.scale.set(V.irisz, V.irisz, V.irisz * 0.85);
    const fel = new THREE.Mesh(new THREE.SphereGeometry(0.352, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), bor), al = new THREE.Mesh(new THREE.SphereGeometry(0.348, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), bor); bor.side = THREE.DoubleSide;
    const pilla = new THREE.Mesh(new THREE.TorusGeometry(0.353, 0.014, 8, 60), vonal); pilla.rotation.x = Math.PI / 2; fel.add(pilla); g.add(fel, al); return { fel, al, g };
  });
  D.szemuveg.children.forEach((o) => { o.position.y += V.szemY - 0.3 + 0.03; o.position.z += 0.1; if (Math.abs(o.position.x) > 0.3 && Math.abs(o.position.x) < 0.6) o.position.x = Math.sign(o.position.x) * V.szemX * 1.02; });
  // szemöldök
  const szo = D.szemoldok.map((b, i) => { b.visible = false; const s = i ? 1 : -1, C = cso(20, 10), o = new THREE.Mesh(C.g, anyag("#" + new THREE.Color(SZ.sotet).multiplyScalar(0.45).getHexString(), { roughness: 0.85, clearcoat: 0, sheen: 0.7, sheenRoughness: 0.5, sheenColor: new THREE.Color(SZ.bor) })); F.add(o); return { o, C, s }; });
  const szoRajz = (q, dy, forg, bal) => { const { C, s } = q, h = V.szoH; csoRajz(C, (t) => { const u = (t - 0.5) * 2, x = s * V.szemX * 1.0 + s * u * h, y = V.szoY + dy + V.szoIv * (1 - u * u) - u * forg * 0.15 + (bal ? V.szoFel : 0); return [x, y, zH(x, y) + 0.085]; }, (t) => 1.25 * V.szoR * (0.35 + 0.65 * Math.pow(Math.sin(Math.PI * Math.min(0.97, 0.12 + t * 0.85)), 0.7))); };
  D.mosoly.parent.visible = false; for (const o of [...D.fej.children]) if (o.isMesh && o !== fejM && o.visible && (o.material.color.getHexString() === "ff7fa3" || o.geometry.parameters.radius === 0.045)) o.visible = false;
  return () => {   // képkockánként, a dinoFrissit után
    const ny = D.szaj.visible ? D.szaj.scale.y : 0; szajRajz(D.mosoly.scale.y, ny);
    D.szem.forEach((sz, i) => { const cs = sz.csoport, q = Math.min(1.12, cs.scale.y), H2 = hejak[i]; cs.scale.set(V.szem, V.szem, V.szem * 0.94); const oro = ny > 0.25 && q > 0.3 && D.mosoly.scale.y > 0 ? 1 : 0, cel = V.hej * Math.min(1.25, oro ? 0.95 : q), fEl = Math.max(-0.22, cel - (1 - cel) * 0.12 * (q < 0.3 ? 1 : 0)); H2.fel.rotation.x = -Math.asin(Math.max(-0.42, q < 0.3 ? -0.3 + q * 0.4 : fEl)) ; H2.fel.rotation.order = 'ZXY'; { const b = D.szemoldok[i], f = (b.rotation.z - Math.PI / 2) * (i ? -1 : 1); H2.fel.rotation.z = (i ? -1 : 1) * Math.max(-0.1, f) * 0.75; } H2.al.rotation.x = Math.PI - Math.asin(q < 0.3 ? -0.34 : -0.86 + oro * 0.42 + (1 - Math.min(1, q)) * 0.12); H2.g.scale.set(1.05 * V.szem, 1.13 * V.szem, 0.76 * V.szem); });
    szo.forEach((q, i) => { const b = D.szemoldok[i], f = (b.rotation.z - Math.PI / 2) * (i ? -1 : 1); szoRajz(q, (b.position.y - 0.86) * 0.7, f, i === 1); });
  };
}
export const VALT = {
  szelid: { pofi: 0.07, orr: 0.05, szajY: -0.4, szajW: 0.34, iv: 0.17, ferde: 0, nyit: 0.3, vast: 0.021, pir: 0.42, szemX: 0.44, szemY: 0.25, szemZ: 0.8, szem: 1.02, irisz: 1.12, hej: 0.8, szoY: 0.77, szoH: 0.17, szoIv: 0.05, szoR: 0.05, szoFel: 0 },
  huncut: { pofi: 0.09, orr: 0.05, szajY: -0.4, szajW: 0.38, iv: 0.15, ferde: 0.05, nyit: 0.32, vast: 0.022, pir: 0.38, szemX: 0.44, szemY: 0.25, szemZ: 0.8, szem: 1.0, irisz: 1.08, hej: 0.68, szoY: 0.77, szoH: 0.19, szoIv: 0.03, szoR: 0.055, szoFel: 0.04, fog: [0.42] },
  babas:  { pofi: 0.12, orr: 0.03, szajY: -0.38, szajW: 0.22, iv: 0.12, ferde: 0, nyit: 0.25, vast: 0.02, pir: 0.5, szemX: 0.45, szemY: 0.22, szemZ: 0.79, szem: 1.13, irisz: 1.22, hej: 0.86, szoY: 0.79, szoH: 0.11, szoIv: 0.03, szoR: 0.045, szoFel: 0 },
};
