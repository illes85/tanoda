// Lexi „huncut” arca (Illés választása, 2026-12-29): a fej felületére simuló száj, szemhéj, szemöldök, pír, orrlyuk és egy kis kilógó fog.
// A dino.js hívja, amikor a fej modellje betöltődött: arcFormaz() alakít a fejen, arcEpit() felépíti az arcot, és visszaad egy képkockánként hívható beállítót.
import * as THREE from "three";

// Az arc méretei a fej koordinátáiban
const A = { pofi: 0.09, orr: 0.05, szajY: -0.35, szajW: 0.38, iv: 0.15, ferde: 0.05, nyit: 0.32, vast: 0.026, pir: 0.38, szemX: 0.44, szemY: 0.24, szemZ: 0.8, irisz: 1.08, hej: 0.68,
  szoY: 0.79, szoH: 0.2, szoIv: 0.03, szoR: 0.066, szoFel: 0.07, fog: 0.42 };
const lepcso = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const domb = (t) => Math.sin(Math.PI * Math.min(0.96, Math.max(0.04, t)));

/** Pufibb pofi, kerekebb orr: a fej csúcspontjait tolja el a normálisuk mentén (a bunda ráültetése előtt). */
export function arcFormaz(geo) {
  const P = geo.attributes.position, N = geo.attributes.normal;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (z <= 0.2) continue;
    const d = A.pofi * Math.exp(-(((Math.abs(x) - 0.62) / 0.26) ** 2) - ((y + 0.3) / 0.24) ** 2) + A.orr * Math.exp(-((x / 0.36) ** 2) - ((y + 0.13) / 0.17) ** 2) * lepcso(0.6, 1, z);
    P.setXYZ(i, x + N.getX(i) * d, y + N.getY(i) * d, z + N.getZ(i) * d);
  }
  P.needsUpdate = true; geo.computeVertexNormals();
}

/** Magasságtérkép: adott (x, y) pontnál hol van a fej elülső felülete. */
function feluletZ(geo) {
  const P = geo.attributes.position, I = geo.index, G = 90, X0 = -1.1, Y0 = -1, L = 2.2, H = new Float32Array((G + 1) * (G + 1));
  for (let t = 0; t < I.count; t += 3) {
    const [p, q, r] = [0, 1, 2].map((k) => { const i = I.getX(t + k); return [(P.getX(i) - X0) / L * G, (P.getY(i) - Y0) / L * G, P.getZ(i)]; });
    const den = (q[1] - r[1]) * (p[0] - r[0]) + (r[0] - q[0]) * (p[1] - r[1]);
    if (Math.max(p[2], q[2], r[2]) < 0 || Math.abs(den) < 1e-9) continue;
    const i1 = Math.min(G, Math.max(p[0], q[0], r[0])), j0 = Math.max(0, Math.ceil(Math.min(p[1], q[1], r[1]))), j1 = Math.min(G, Math.max(p[1], q[1], r[1]));
    for (let i = Math.max(0, Math.ceil(Math.min(p[0], q[0], r[0]))); i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const u = ((q[1] - r[1]) * (i - r[0]) + (r[0] - q[0]) * (j - r[1])) / den, v = ((r[1] - p[1]) * (i - r[0]) + (p[0] - r[0]) * (j - r[1])) / den, w = 1 - u - v;
      if (u < -1e-3 || v < -1e-3 || w < -1e-3) continue;
      const z = u * p[2] + v * q[2] + w * r[2], k = j * (G + 1) + i; if (z > H[k]) H[k] = z;
    }
  }
  return (x, y) => {
    const fx = Math.min(G - 0.001, Math.max(0, (x - X0) / L * G)), fy = Math.min(G - 0.001, Math.max(0, (y - Y0) / L * G)), i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j, k = j * (G + 1) + i;
    return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + G + 1] * (1 - a) + H[k + G + 2] * a) * b;
  };
}

/** Elvékonyodó cső, amelynek a vonala menet közben átrajzolható (száj, szemöldök). */
function cso(n, k8, anyag) {
  const g = new THREE.BufferGeometry(), ix = []; g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * k8 * 3), 3));
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < k8; k++) { const a = i * k8 + k, b = i * k8 + (k + 1) % k8; ix.push(a, a + k8, b, b, a + k8, b + k8); }
  g.setIndex(ix); const mesh = new THREE.Mesh(g, anyag); mesh.frustumCulled = false;
  mesh.userData.rajz = (pont, sugar) => {
    const P = g.attributes.position;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), p = pont(t), q = pont(Math.min(1, t + 0.01)), o = pont(Math.max(0, t - 0.01)), dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1, r = sugar(t);
      for (let k = 0; k < k8; k++) { const a = k / k8 * 6.2832, c = Math.cos(a) * r; P.setXYZ(i * k8 + k, p[0] - dy / l * c, p[1] + dx / l * c, p[2] + Math.sin(a) * r); }
    }
    P.needsUpdate = true; g.computeVertexNormals();
  };
  return mesh;
}

let pirKep = null;   // a pír puha szélű foltja (egyszer készül el)
function pirTextura() {
  if (pirKep) return pirKep;
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, "rgba(255,110,140,.85)"); g.addColorStop(0.5, "rgba(255,120,150,.5)"); g.addColorStop(1, "rgba(255,120,150,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  pirKep = new THREE.CanvasTexture(c); pirKep.colorSpace = THREE.SRGBColorSpace; return pirKep;
}

/** Felépíti az arcot. regi: a fej egyszerű, tartalék arcrészei, amelyeket elrejt. Vissza: beallit({mosoly, nyit, szem: [b, j], szoY: [b, j], szoForg: [b, j]}) */
export function arcEpit(D, geo, anyag, SZ, regi) {
  const zH = feluletZ(geo), F = new THREE.Group(); D.fej.add(F); D.fejZ = zH;
  for (const o of regi) o.visible = false;
  const arnyalt = (m) => "#" + new THREE.Color(SZ.sotet).multiplyScalar(m).getHexString();
  const vonal = anyag(arnyalt(0.28), { roughness: 0.6, clearcoat: 0.1 });
  const bor = anyag(SZ.bor, { roughness: 0.8, clearcoat: 0, sheen: 0.6, sheenRoughness: 0.4, sheenColor: new THREE.Color(SZ.feny), side: THREE.DoubleSide });
  const szoA = anyag(arnyalt(0.45), { roughness: 0.85, clearcoat: 0, sheen: 0.7, sheenRoughness: 0.5, sheenColor: new THREE.Color(SZ.bor) });

  // száj: felső és alsó ajakvonal, közte a szájüreg a nyelvvel, meg a fog
  const n = 34, m = 16, felsoM = cso(n, 8, vonal), alsoM = cso(n, 8, vonal), bel = new THREE.BufferGeometry(), ix = [];
  for (const nev of ["position", "color"]) bel.setAttribute(nev, new THREE.BufferAttribute(new Float32Array(n * m * 3), 3));
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j; ix.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); }
  bel.setIndex(ix); const belM = new THREE.Mesh(bel, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); belM.frustumCulled = false;
  const fog = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), anyag("#fffaf0", { roughness: 0.25, clearcoat: 0.8 })); fog.scale.set(0.8, 1.15, 0.5);
  F.add(felsoM, alsoM, belM, fog);
  const cS = new THREE.Color("#3a0d18"), cM = new THREE.Color("#7a1f33"), cN = new THREE.Color("#ff7d96"), cT = new THREE.Color();
  const szajRajz = (mos, ny) => {
    const W = A.szajW * (1 - 0.12 * ny), ra = (p) => [p[0], p[1], zH(p[0], p[1]) + 0.042];
    const felso = (t) => { const x = 2 * t - 1; return [x * W, A.szajY + mos * A.iv * (1 - 0.5 * ny) * (x * x - 0.45) + A.ferde * x * mos + ny * 0.03]; };
    const also = (t) => { const x = 2 * t - 1, f = felso(t); return [f[0] * (1 - 0.06 * ny), f[1] - ny * A.nyit * Math.pow(Math.max(0, 1 - x * x), 0.62)]; };
    felsoM.userData.rajz((t) => ra(felso(t)), (t) => 0.004 + A.vast * Math.pow(domb(t), 0.55));
    alsoM.visible = belM.visible = ny > 0.05;
    if (belM.visible) {
      alsoM.userData.rajz((t) => ra(also(t)), (t) => 0.004 + A.vast * 0.75 * Math.pow(domb(t), 0.5));
      const P = bel.attributes.position, C = bel.attributes.color;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1), a = felso(t), b = also(t);
        for (let j = 0; j < m; j++) {
          const v = j / (m - 1), x = a[0] + (b[0] - a[0]) * v, y = a[1] + (b[1] - a[1]) * v; P.setXYZ(i * m + j, x, y, zH(x, y) + 0.036);
          const ty = (y - (A.szajY - mos * A.iv * 0.45 - ny * A.nyit * 0.98)) / (ny * A.nyit * 0.52); cT.copy(cS).lerp(cM, v * 0.9).lerp(cN, 1 - lepcso(0.75, 1, (x / (W * 0.6)) ** 2 + ty * ty)); C.setXYZ(i * m + j, cT.r, cT.g, cT.b);
        }
      }
      P.needsUpdate = C.needsUpdate = true;
    }
    const p = felso(0.5 + A.fog / 2); fog.visible = mos > 0.25; fog.position.set(p[0], p[1] - 0.045, zH(p[0], p[1]) + 0.035);
  };

  // orrlyukak, pír
  for (const s of [-1, 1]) {
    const o = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), vonal); o.scale.set(1.05, 0.62, 0.4); o.rotation.z = s * 0.45; o.position.set(s * 0.13, -0.17, zH(s * 0.13, -0.17) + 0.02); F.add(o);
    const g = new THREE.PlaneGeometry(A.pir * 1.25, A.pir, 14, 10), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i) + s * 0.66, y = P.getY(i) - 0.27; P.setXYZ(i, x, y, zH(x, y) + 0.06); }
    F.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: pirTextura(), transparent: true, depthWrite: false })));
  }

  // szemhéjak: fölül mozgó félgömb szempillavonallal, alul egy másik, ami nevetéskor feljebb csúszik
  const hejak = D.szem.map((sz, i) => {
    const s = i ? 1 : -1, g = new THREE.Group(); sz.csoport.position.set(s * A.szemX, A.szemY, A.szemZ); sz.csoport.rotation.y = s * 0.13; sz.pup.scale.set(A.irisz, A.irisz, A.irisz * 0.85);
    g.position.copy(sz.csoport.position); g.rotation.copy(sz.csoport.rotation); g.scale.set(1.05, 1.13, 0.82); F.add(g);
    const fel = new THREE.Mesh(new THREE.SphereGeometry(0.352, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), bor), al = new THREE.Mesh(new THREE.SphereGeometry(0.348, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), bor);
    const pilla = new THREE.Mesh(new THREE.TorusGeometry(0.353, 0.014, 8, 60), vonal); pilla.rotation.x = Math.PI / 2; fel.add(pilla); fel.rotation.order = "ZXY";
    const ivel = cso(22, 8, vonal); ivel.userData.rajz((t) => { const u = 2 * t - 1, x = u * 0.235, y = 0.15 * (1 - u * u) - 0.06; return [x, y, Math.sqrt(0.376 * 0.376 - x * x - y * y)]; }, (t) => 0.01 + 0.03 * Math.pow(domb(t), 0.5)); ivel.visible = false;   // nevető szem: fölfelé ívelt, csukott szemvonal
    g.add(fel, al, ivel); return { fel, al, pilla, ivel };
  });
  // a szemüveg kicsit kisebb és lejjebb ül, hogy a szemöldök kilátsszon fölötte
  for (const o of D.szemuveg.children) { const x = Math.abs(o.position.x); o.position.y += A.szemY - 0.3; o.position.z += 0.1; if (x > 0.3 && x < 0.6) { o.position.x = Math.sign(o.position.x) * A.szemX; o.scale.setScalar(0.95); } }

  const kiemel = (x, y, d) => { let z = 0; for (const e of [-0.08, -0.04, 0, 0.04, 0.08]) z += (zH(x + e, y) + zH(x, y + e)) / 10; const a = x / 1.08, b = y / 0.9, l = Math.hypot(a, b, z); return [x + a / l * d, y + b / l * d, z + z / l * d]; };   // a gömbölyű fejre merőlegesen emeli ki, így a bunda sehol nem nyeli el
  const szo = D.szemoldok.map(() => { const o = cso(20, 10, szoA); F.add(o); return o; }); D.szoUj = szo;
  const szoRajz = (i, dy, forg) => { const s = i ? 1 : -1; szo[i].userData.rajz((t) => { const u = 2 * t - 1, x = s * (A.szemX + u * A.szoH), y = A.szoY + dy + A.szoIv * (1 - u * u) - u * forg * 0.15 + (i ? A.szoFel : 0); return kiemel(x, y, 0.09); }, (t) => A.szoR * (0.35 + 0.65 * Math.pow(Math.sin(Math.PI * Math.min(0.97, 0.12 + t * 0.85)), 0.7))); };

  let szajK = "", szoK = ["", ""];   // csak akkor rajzolunk újra, ha tényleg változott
  return ({ mosoly, nyit, szem, szoY, szoForg, vidam }) => {
    const k = mosoly.toFixed(2) + "/" + nyit.toFixed(2); if (k !== szajK) { szajK = k; szajRajz(mosoly, nyit > 0.04 ? nyit : 0); }
    const nevet = nyit > 0.25 && mosoly > 0;
    hejak.forEach((h, i) => {
      const q = vidam ? Math.min(szem[i], 0.29) : Math.min(1.12, szem[i]), csukva = q < 0.3; h.ivel.visible = !!vidam; h.pilla.visible = !vidam;
      const pp = D.szem[i].pup.position, ki = Math.min(1, 0.085 / (Math.hypot(pp.x, pp.y) || 1)); pp.x *= ki; pp.y *= ki; pp.z = 0.09 - (pp.x * pp.x + pp.y * pp.y) * 1.1;   // oldalra-felfelé nézve hátrébb gördül, hogy ne bújjon át a szemhéjon
      D.szem[i].csoport.scale.set(1, 1, 0.94);   // a pislogást a szemhéj csinálja, nem a szem lapul össze
      h.fel.rotation.x = -Math.asin(vidam ? -0.36 : csukva ? -0.3 + q * 0.4 : A.hej * Math.min(1.25, nevet ? 0.95 : q)); h.fel.rotation.z = (i ? -1 : 1) * Math.max(-0.1, szoForg[i]) * 0.75;
      h.al.rotation.x = Math.PI - Math.asin(vidam ? -0.24 : csukva ? -0.34 : -0.86 + (nevet ? 0.42 : 0) + (1 - Math.min(1, q)) * 0.12);
      const sk = szoY[i].toFixed(3) + "/" + szoForg[i].toFixed(2); if (sk !== szoK[i]) { szoK[i] = sk; szoRajz(i, szoY[i] * 0.7, szoForg[i]); }
    });
  };
}
