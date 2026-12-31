// A kabala közeli jelenetei: a képernyő alja egy asztal széle, a kabala mögüle bukkan fel, felmászik rá, kihajol az üveghez, kopog, leül…
// Itt csak a MOZGÁS van (kulcskockák + rugók, amelyek a lendületet és az utánlengést adják); a szöveg és a hang a web/index.html KOZELROL jeleneteiben.
// Világ: y = 0 az asztallap, z = 0 az asztal innenső (felénk eső) éle, z = HZ a túlsó, UVEG a képernyő „üvegének” síkja.
import * as THREE from "three";

const HZ = -2, UVEG = 2, KAM_Y = 2.7, KAM_Z = 7, NEZ_Y = 1.75, FOV = 46;
const TG = Math.tan((FOV * Math.PI) / 360), DOL = Math.atan2(KAM_Y - NEZ_Y, KAM_Z), CD = Math.cos(DOL), SD = Math.sin(DOL);
// világpont → képpont a w×h-s színpadon, és vissza az üveg síkjára
function vetit(w, h, x, y, z) { const dy = y - KAM_Y, dz = KAM_Z - z, m = dz * CD - dy * SD, f = dy * CD + dz * SD, k = h / 2 / TG / m; return [w / 2 + x * k, h / 2 - f * k]; }
function uvegre(w, h, px, py) { const a = (px - w / 2) / (h / 2) * TG, b = (h / 2 - py) / (h / 2) * TG, m = (KAM_Z - UVEG) / (CD + b * SD); return [a * m, KAM_Y + (b * CD - SD) * m]; }

// Méretek kabalánként: szem- és állmagasság, legfelső pont (talptól), a kéz oldaltávolsága
export const TEST = { dino: { szem: 2.75, all: 1.62, teteje: 4.1, kez: 0.8, hatra: 0, be: -0.3 }, lapi: { lab: 0.45, szem: 1.62, all: 0.75, teteje: 3.4, kez: 0.95, hatra: 0.35, be: -0.85 } };

const lagy = (u) => u * u * (3 - 2 * u);
const kever = (a, b, u) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * u) : a + (b - a) * u);
// kulcskockák: [[idő, érték, (opc.) "gyors"|"lassu"], …]
function kf(t, p) {
  if (t <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) if (t < p[i][0]) { const [t0, a] = p[i - 1], [t1, b, e] = p[i]; let u = (t - t0) / (t1 - t0); u = e === "gyors" ? u * u : e === "lassu" ? 1 - (1 - u) * (1 - u) : e === "egyenes" ? u : lagy(u); return kever(a, b, u); }
  return p[p.length - 1][1];
}
// Másodrendű „rugó”: f = milyen gyorsan követ, z = mennyire csillapodik (<1: túllendül), r = kezdeti reakció (<0: ellenmozdulattal indul)
class Rugo {
  constructor(f, z, r, x) { const w = 2 * Math.PI * f; this.k1 = z / (Math.PI * f); this.k2 = 1 / (w * w); this.k3 = (r * z) / w; this.xp = x; this.y = x; this.v = 0; }
  lep(dt, x) { const xd = (x - this.xp) / dt; this.xp = x; const k2 = Math.max(this.k2, dt * dt / 2 + dt * this.k1 / 2, dt * this.k1); this.y += dt * this.v; this.v += dt * (x + this.k3 * xd - this.y - this.k1 * this.v) / k2; return this.y; }
  ugrik(x) { this.xp = this.y = x; this.v = 0; }
}
const RUGOK = { x: [3.2, 0.95, 1], y: [3.6, 0.72, 1], z: [3.2, 0.95, 1], yaw: [2.4, 0.75, 0.4], dol: [2.3, 0.5, 0.4], hajl: [2.6, 0.6, 0.4], dont: [2.4, 0.7, 0.5], gug: [4, 0.5, 1], fx: [2.4, 0.5, -0.5], fy: [2.6, 0.62, -0.4], fz: [1.9, 0.45, -0.3], nx: [6, 1, 0], ny: [6, 1, 0],
  lL0: [6, 0.8, 1], lL1: [6, 0.8, 1], lL2: [6, 0.8, 1], lR0: [6, 0.8, 1], lR1: [6, 0.8, 1], lR2: [6, 0.8, 1], kL0: [9, 0.8, 1], kL1: [9, 0.8, 1], kL2: [9, 0.8, 1], kR0: [9, 0.8, 1], kR1: [9, 0.8, 1], kR2: [9, 0.8, 1], kLw: [6, 1, 1], kRw: [6, 1, 1], leng: [5, 1, 1], nyit: [11, 0.8, 1] };
// y, z, x: hely; yaw: fordulás; dol: oldalra dőlés (talp körül); dont: előredőlés (talp körül); hajl: derékból hajlás; gug: guggolás; f*: fej; n*: pillantás
// k*: a kéz helye a világban + súly (0: a gesztus szerinti kéz); l*: láb [emelés, előre, szög a csípőnél]
const ALAP = () => ({ x: 0, y: 0, z: -0.95, yaw: 0, dol: 0, dont: 0, hajl: 0, gug: 0, fx: 0, fy: 0, fz: 0, nx: 0, ny: 0, kL: [0, 0, 0], kLw: 0, kR: [0, 0, 0], kRw: 0, lL: [0, 0, 0], lR: [0, 0, 0], leng: 0, nyit: 0, okol: 0, tar: 0 });   // nyit: a szája (0: az arckifejezés szerint); tar: integető, felénk fordított tenyér
const mas = (c) => ({ ...c, okol: 0, tar: 0, kL: [...c.kL], kR: [...c.kR], lL: [...c.lL], lR: [...c.lR] });
const elNe = (s, x, g) => [x + s * g.kez, 0.14, HZ + 0.2];   // a mancs helye az asztal túlsó szélén
const LEPES = 0.52;
// Nevetés a saját viccén: o.ido a felvétel hossza, o.cs a „ha” ütések [mikor, mekkora]; a teste és a szája pontosan ezekre rázkódik (a hangok: web/nevetes/, maskot/nevetes_csomagol.py)
const HA = (u, o, elo = 0.05, le = 0.2) => { let m = 0; for (const [t, e] of o.cs || []) { const d = u - (o.kes || 0) - t; if (d > -elo && d < le) m = Math.max(m, e * (d < 0 ? 1 + d / elo : (1 - d / le) ** 1.4)); } return m; };
const nevet = (test) => ({ h: (o) => (o.kes || 0) + o.ido + 0.45, f(u, c, k, o, g, S) {
  const v = S.h - 0.4, e = kf(u, [[0, 0], [0.22, 1, "lassu"], [v, 1], [S.h, 0]]), l = HA(u, o) * e, lapi = g.all < 1, d = (a, b) => (lapi ? b : a), y0 = c.y;
  c.nyit = l * 0.95 + (u < v ? 0.12 * e : 0); c.gug = k.gug + 0.34 * l; c.y = y0 + 0.05 * l; const r = Math.sin(u * 9) * 0.1 * e; c.lL = [0, 0, -1.38 + r]; c.lR = [0, 0, -1.38 - r];
  const kez = (n, x, y, z, w = 1) => { c[n] = [k.x + x, y0 + y, k.z + z]; c[n + "w"] = w * e; };   // a mancs helye a testhez képest
  test({ u, c, k, o, g, e, l, v, d, kez });
} });
const HAS = (s) => (n, d, l, kez) => kez(n, s * d(0.36, 0.62), d(1.08, 0.95) - l * 0.06, d(1.12, 0.72));   // a hasát fogja
const HASL = HAS(-1), HASR = HAS(1);

// Minden mozdulat: h (hossz, mp; lehet függvény), f(u, c, k, o, g, S): u idő a mozdulat kezdete óta, c a kitöltendő célállapot (a mostaniból indul), k a kezdőállapot; e: hang-/érintésesemények [mp, név, kéz?]
const M = {
  all: { h: 0.6, f(u, c, k) { for (const n of ["dol", "dont", "hajl", "gug", "fx", "fy", "fz", "yaw", "nx", "ny", "leng", "y"]) c[n] = kf(u, [[0, k[n]], [0.45, 0]]); c.z = kf(u, [[0, k.z], [0.45, Math.min(k.z, -0.8)]]); c.kLw = c.kRw = kf(u, [[0, Math.max(k.kLw, k.kRw)], [0.25, 0]]); for (const l of ["lL", "lR"]) c[l] = kf(u, [[0, k[l]], [0.4, [0, 0, 0]]]); } },
  // a szeme az asztal fölé bukkan, a két mancsa rákoppan a szélére, körülnéz, aztán kidugja az egész fejét
  kukkant: { h: (o) => (o.gyors ? 0.75 : 2.1), indul(o, g) { return { ...ALAP(), x: o.x || 0, y: -g.teteje - 0.3, z: HZ - 1.35 }; },
    f(u, c, k, o, g) {
      const x = o.x || 0, d = o.dol ?? 0.14; c.x = x;
      if (o.gyors) { c.y = kf(u, [[0, k.y], [0.3, -g.all + 0.25, "lassu"], [0.55, -g.all]]); c.z = kf(u, [[0, k.z], [0.5, HZ - 1]]); c.dol = kf(u, [[0, 0], [0.3, d], [0.7, d * 0.7]]); }
      else {
        c.y = kf(u, [[0, k.y], [0.42, 0.2 - g.szem, "lassu"], [1.4, 0.24 - g.szem], [1.56, 0.02 - g.szem], [1.9, -g.all, "lassu"]]);
        c.z = kf(u, [[0, k.z], [1.5, HZ - 1.35], [1.9, HZ - 1]]); c.dol = kf(u, [[0, 0], [0.45, d], [0.95, d], [1.2, -d], [1.5, -d * 0.6], [1.9, 0]]);
        c.fy = kf(u, [[0.8, 0], [0.98, -0.38], [1.18, -0.38], [1.38, 0.4], [1.52, 0.4], [1.75, 0]]); c.nx = kf(u, [[0.7, 0], [0.8, -0.9], [1.14, -0.9], [1.24, 0.9], [1.5, 0.9], [1.6, 0]]);
        c.fx = kf(u, [[0, -0.1], [1.5, -0.05], [1.9, 0]]);
      }
      const t = o.gyors ? 0.12 : 0.45, t2 = o.gyors ? 0.2 : 0.7;
      for (const [n, s, t0] of [["kL", -1, t], ["kR", 1, t2]]) { const v = elNe(s, x, g), sz = o.gyors ? v[0] : v[0] + s * (g.szele || 0.42); c[n] = kf(u, [[t0, [sz, -0.9, HZ - 0.35]], [t0 + 0.13, [sz, 0.75, HZ - 0.1], "lassu"], [t0 + 0.24, [sz, v[1], v[2]], "gyors"], [1.5, [sz, v[1], v[2]]], [1.85, v]]); c[n + "w"] = u > 0.02 ? 1 : 0; }
    }, e: (o) => (o.gyors ? [[0.3, "mancs"]] : [[0.69, "mancs"], [0.94, "mancs"]]) },
  // gyorsan lebukik; a mancsa csúszik le utoljára
  lebuk: { h: 0.45, f(u, c, k, o, g) { c.y = kf(u, [[0, k.y], [0.1, k.y + 0.16], [0.42, -g.teteje - 0.4, "gyors"]]); c.z = kf(u, [[0, k.z], [0.4, HZ - 1.3]]); c.hajl = kf(u, [[0, k.hajl], [0.2, 0]]); c.dol = k.dol; for (const n of ["kL", "kR"]) c[n] = kf(u, [[0.2, k[n]], [0.42, [k[n][0], -1.2, HZ - 0.4], "gyors"]]); } },
  // felmászik az asztalra: lendületet vesz, feltolja magát, átveti az egyik lábát, felhúzza a másikat, felegyenesedik
  felmaszik: { h: 1.95, f(u, c, k, o, g) {
      c.y = kf(u, [[0, k.y], [0.28, k.y - 0.42], [0.62, -0.72 + (g.all < 1 ? 0.35 : 0), "lassu"], [0.78, -0.62], [1.05, -0.3], [1.32, 0.16], [1.46, 0, "gyors"]]);
      c.z = kf(u, [[0, k.z], [0.28, k.z - 0.08], [0.62, HZ - 0.5], [1.05, HZ - 0.05], [1.4, HZ + 0.7]]);
      c.hajl = kf(u, [[0, k.hajl], [0.28, -0.08], [0.62, 0.5], [1.05, 0.62], [1.42, 0.3], [1.75, -0.08], [1.95, 0]]); c.gug = kf(u, [[0.28, 0], [0.9, 0.2], [1.3, 0.5], [1.48, 0.95], [1.8, 0]]);
      c.dol = kf(u, [[0, k.dol], [0.5, 0], [0.82, 0.24], [1.08, 0.16], [1.34, -0.1], [1.6, 0.03], [1.9, 0]]); c.fx = kf(u, [[0, k.fx], [0.24, -0.2], [0.62, -0.42], [1.05, -0.4], [1.5, 0.12], [1.85, 0]]); c.fz = kf(u, [[0.6, 0], [0.85, -0.16], [1.3, 0.08], [1.7, 0]]);
      c.yaw = kf(u, [[0.6, 0], [0.9, -0.16], [1.4, 0]]);
      c.lR = kf(u, [[0.5, [0, 0, 0]], [0.8, [0.95 * (g.lab || 1), 0.1, -1.1]], [0.92, [0.8 * (g.lab || 1), 0.2, -0.9]], [1.02, [0.9 * (g.lab || 1), 0.25, -1.0]], [1.36, [0, 0, 0]]]); c.lL = kf(u, [[0.55, [0, 0, 0]], [0.9, [0, -0.25, 0.5]], [1.14, [0.55, -0.1, 0.8]], [1.44, [0, 0, 0]]]);
      for (const [n, s] of [["kL", -1], ["kR", 1]]) { const v = elNe(s, k.x, g); c[n] = kf(u, [[0, k[n]], [0.3, v], [1.1, v], [1.3, [v[0], 0.35, HZ + 0.7]]]); c[n + "w"] = kf(u, [[1.22, 1], [1.45, 0]]); }
    }, e: () => [[0.42, "huzz"], [1.46, "dobb"]] },
  // séta: a lépések számát a távolság adja, a talp a földön marad, a test ring; o: x, z, fut
  lep: { h(o, k, g, S) { const d = Math.hypot((o.x ?? k.x) - k.x, ((o.z ?? k.z) - k.z) * 1.3); S.n = Math.max(2, Math.round(d / (o.fut ? 0.95 : LEPES))); return S.n * (o.fut ? 0.125 : 0.23) + 0.12; },
    f(u, c, k, o, g, S) {
      const cx = o.x ?? k.x, cz = o.z ?? k.z, T = S.h - 0.12, v = Math.min(1, u / T), e = o.fut ? v : kf(v, [[0, 0], [0.18, 0.1, "gyors"], [0.82, 0.9, "egyenes"], [1, 1, "lassu"]]), fa = v * S.n * Math.PI, el = v < 1 ? 1 : 0, irany = Math.abs(cx - k.x) > 0.5 ? Math.sign(cx - k.x) : 0;
      c.x = k.x + (cx - k.x) * e; c.z = k.z + (cz - k.z) * e; const s = Math.sin(fa);
      c.y = Math.abs(s) * (o.fut ? 0.2 : 0.07) * el; c.dol = s * (o.fut ? 0.05 : 0.09) * el; c.yaw = kf(u, [[0, k.yaw], [0.15, irany * (o.fut ? 1.15 : 0.75)], [T - 0.08, irany * (o.fut ? 1.15 : 0.75)], [T + 0.12, 0]]); c.fy = -c.yaw * 0.45; c.dont = o.fut ? 0.16 * el : 0; c.hajl = 0; c.gug = 0.08 * el; c.leng = s * (o.fut ? 1 : 0.55) * el;
      const lab = (f) => [Math.max(0, Math.sin(f)) * (o.fut ? 0.42 : 0.26) * el, Math.cos(f) * (o.fut ? -0.34 : -0.17) * el, Math.max(0, Math.sin(f)) * (o.fut ? 0.8 : 0.3) * el]; c.lL = lab(fa); c.lR = lab(fa + Math.PI); c.kLw = c.kRw = kf(u, [[0, Math.max(k.kLw, k.kRw)], [0.2, 0]]);
    }, e: (o, S) => Array.from({ length: S.n }, (_, i) => [(i + 1) * (o.fut ? 0.125 : 0.23), "lepes"]) },
  // odahajol a képernyőhöz (o.x: oldalra, o.m: mennyire), a kezeit az üvegre teszi, ha o.kez
  kihajol: { h: 0.75, f(u, c, k, o, g) { hajol(u, c, k, o, g); if (o.kez) for (const [n, s] of [["kL", -1], ["kR", 1]]) { const v = [k.x + s * (g.kez + 0.6), 1.75, UVEG]; c[n] = kf(u, [[0, k[n + "w"] > 0.5 ? k[n] : [k.x + s * g.kez, 1.2, 0.3]], [0.36 + (s > 0 ? 0.1 : 0), [v[0], 1.9, 1.3]], [0.52 + (s > 0 ? 0.1 : 0), v]]); c[n + "w"] = kf(u, [[0, k[n + "w"]], [0.2, 1]]); } }, e: (o) => (o.kez ? [[0.52, "uveg"], [0.62, "uveg"]] : []) },
  // öklével a kijelzőre koppint: a másik mancsával az üvegre támaszkodik, minden ütésnél a teste is velemozdul
  kopog: { h: (o) => 0.75 + (o.utem || [0, 0.3, 0.6]).at(-1) + 0.4, f(u, c, k, o, g) {
      hajol(u, c, k, { m: 0.95, x: -0.15 }, g); c.okol = 1; const x = k.x, ut = (o.utem || [0, 0.3, 0.6]).map((v) => v + 0.75), vegso = ut.at(-1);
      c.kL = kf(u, [[0, [x - g.kez, 1.1, 0.2]], [0.3, [x - g.kez - 0.65, 1.8, 1.2]], [0.45, [x - g.kez - 0.6, 1.4, UVEG]]]); c.kLw = kf(u, [[0, k.kLw], [0.2, 1], [vegso + 0.2, 1], [vegso + 0.4, 0]]);
      const hely = (e) => [x + 0.95 + e * 0.65, 2.05 + e * 0.75, UVEG - e * 1.25], p = [[0, [x + g.kez, 1.1, 0.2]], [0.5, hely(1.1)]]; ut.forEach((t) => p.push([t - 0.11, hely(1)], [t, hely(0), "gyors"], [t + 0.05, hely(0)], [t + 0.16, hely(0.75), "lassu"]));
      c.kR = kf(u, p); c.kRw = kf(u, [[0, k.kRw], [0.22, 1], [vegso + 0.18, 1], [vegso + 0.4, 0]]);
      for (const t of ut) { const e = Math.exp(-Math.pow((u - t - 0.02) / 0.06, 2)); c.hajl += e * 0.07; c.fx += e * 0.1; c.dol -= e * 0.035; }
      c.dol += kf(u, [[0.3, 0], [0.6, 0.1], [vegso + 0.1, 0.1], [vegso + 0.4, 0]]); c.fz = kf(u, [[0, k.fz], [0.5, 0.08], [vegso + 0.1, 0.08], [vegso + 0.4, -0.22]]);   // a végén félrebillentett fejjel hallgatózik
      c.nx = kf(u, [[0.35, 0.7], [vegso, 0.7], [vegso + 0.2, 0]]); c.ny = kf(u, [[0.35, -0.1], [vegso, -0.1], [vegso + 0.2, 0]]);
    }, e: (o) => [[0.45, "uveg", "kL"], ...(o.utem || [0, 0.3, 0.6]).map((v) => [v + 0.77, "kop", "kR"])] },
  // az orrát az üveghez nyomja, két mancsával rátámaszkodik
  orr: { h: 2.6, f(u, c, k, o, g) { hajol(u, c, k, { m: 1.25 }, g); c.z = kf(u, [[0, k.z], [0.35, -0.85], [0.75, -0.3, "gyors"], [2.2, -0.3], [2.6, -0.8]]); c.dont = kf(u, [[0, k.dont], [0.35, -0.08], [0.75, 0.42, "gyors"], [2.2, 0.42], [2.6, 0]]); c.hajl = kf(u, [[0, k.hajl], [0.35, -0.12], [0.75, 0.46], [2.2, 0.46], [2.6, 0]]); c.fx = kf(u, [[0, k.fx], [0.35, -0.05], [0.75, -0.68], [2.2, -0.68], [2.6, 0]]); c.y = kf(u, [[0.35, 0], [0.75, 0.25], [2.2, 0.25], [2.5, 0]]);
      c.fz = kf(u, [[0.9, 0], [1.25, 0.16], [1.7, -0.16], [2.2, 0]]); c.nx = kf(u, [[1.0, 0], [1.1, 0.8], [1.45, 0.8], [1.55, -0.8], [1.95, -0.8], [2.1, 0]]); c.gug = kf(u, [[0, 0], [0.35, 0.25], [0.75, 0], [2.6, 0]]);
      for (const [n, s] of [["kL", -1], ["kR", 1]]) { c[n] = kf(u, [[0, [k.x + s * g.kez, 1.2, 0.3]], [0.75, [k.x + s * (g.kez + 0.55), 1.75, UVEG]], [2.2, [k.x + s * (g.kez + 0.55), 1.62, UVEG]]]); c[n + "w"] = kf(u, [[0, k[n + "w"]], [0.3, 1], [2.25, 1], [2.5, 0]]); }
    }, e: () => [[0.78, "orr"], [0.8, "uveg", "kL"], [2.3, "cupp"]] },
  // köröző mozdulattal letörli a kijelzőt, a feje és a teste követi a kezét
  torol: { h: 2.7, f(u, c, k, o, g) { hajol(u, c, k, { m: 0.7 }, g); const a = Math.max(0, u - 0.5) * 5.2, x = Math.cos(a) * 0.95, y = Math.sin(a * 2) * 0.35, be = kf(u, [[0, 0], [0.5, 1], [2.35, 1], [2.65, 0]]);
      c.kR = [k.x + 0.35 + x * 1.1 * be, 2.35 + y * 1.3 * be, 0.6 + (UVEG - 0.6) * be]; c.kRw = be; c.kL = [k.x - g.kez - 0.55, 1.65, UVEG]; c.kLw = be; c.dol += -x * 0.09 * be; c.fy += x * 0.28 * be; c.fz -= x * 0.1 * be; c.nx = x * 0.8 * be; c.ny = y * be; },
    e: () => [0.55, 1.1, 1.7, 2.3].map((t, i) => [t, i % 2 ? "torol1" : "torol0", "kR"]) },
  // ujjával rajzol a párás üvegre: o.pontok a rajz pontjai az üveg síkján
  rajzol: { h: (o) => 0.55 + o.ido + 0.5, f(u, c, k, o, g) { hajol(u, c, k, { m: 0.55, x: -0.35 }, g); const v = Math.max(0, Math.min(0.999, (u - 0.55) / o.ido)), i = v * (o.pontok.length - 1), a = o.pontok[i | 0], b = o.pontok[Math.min(o.pontok.length - 1, (i | 0) + 1)], q = kever(a, b, i % 1);
      c.kR = kf(u, [[0, [k.x + g.kez, 1.2, 0.3]], [0.5, [...o.pontok[0], UVEG]]]); if (u > 0.5) c.kR = [...q, UVEG]; c.kRw = kf(u, [[0, k.kRw], [0.2, 1], [0.6 + o.ido, 1], [0.9 + o.ido, 0]]); c.kL = [k.x - g.kez - 0.5, 1.5, UVEG]; c.kLw = kf(u, [[0, k.kLw], [0.35, 1], [0.6 + o.ido, 1], [0.9 + o.ido, 0]]);
      c.fy = (q[0] - k.x) * 0.16; c.nx = (q[0] - k.x) * 0.7; c.ny = (q[1] - 2.6) * 0.7; c.fx -= (q[1] - 2.4) * 0.1; c.fz = kf(u, [[0, 0], [0.5, 0.12], [0.55 + o.ido, 0.12], [0.95 + o.ido, -0.12]]); } },
  // rálehel az üvegre: hátradől, nagy levegő, aztán előre
  lehel: { h: 1.25, f(u, c, k, o, g) { hajol(u, c, k, { m: 0.8 }, g); c.hajl = kf(u, [[0, k.hajl], [0.45, -0.2], [0.75, 0.45, "gyors"], [1.25, 0.3]]); c.fx = kf(u, [[0, k.fx], [0.45, -0.25], [0.75, -0.3], [1.25, -0.2]]); c.gug = kf(u, [[0, 0], [0.45, -0.25], [0.8, 0.2], [1.2, 0.1]]); }, e: () => [[0.72, "lehel"]] },
  // súgáshoz: körülnéz, aztán közel hajol, a kezét a szája mellé teszi
  sug: { h: 1.9, f(u, c, k, o, g) { const v = Math.max(0, u - 1.1); hajol(v, c, k, { m: 0.95, x: 0.3 }, g); if (v === 0) c.fx = 0; c.fy = kf(u, [[0, 0], [0.2, -0.5], [0.45, -0.5], [0.7, 0.5], [0.95, 0.5], [1.25, 0.12]]); c.nx = kf(u, [[0, 0], [0.12, -1], [0.45, -1], [0.58, 1], [0.95, 1], [1.2, 0]]); c.gug = kf(u, [[0, 0], [0.2, 0.3], [1, 0.3], [1.5, 0.15]]); c.dol += kf(u, [[1.1, 0], [1.6, -0.1]]);
      c.kL = kf(u, [[1, [k.x - g.kez, 1.3, 0.2]], [1.5, [k.x - 0.35, g.all + 0.5, 1.75]]]); c.kLw = kf(u, [[1, 0], [1.3, 1]]); } },
  // odapattan és leül az asztal szélére, a lábát lógázza
  leul: { h: 1.0, f(u, c, k, o, g) { const l = g.all < 1 ? 0.15 : 0; c.y = kf(u, [[0, k.y], [0.22, 0], [0.45, 0.4, "lassu"], [0.7, -0.27 - l, "gyors"]]); c.z = kf(u, [[0.2, k.z], [0.7, -0.95]]); c.gug = kf(u, [[0, k.gug], [0.2, 0.7], [0.4, -0.15], [0.68, 0], [0.76, 0.5], [1, 0.05]]); for (const n of ["dol", "dont", "hajl", "yaw", "fx", "fy", "fz"]) c[n] = kf(u, [[0, k[n]], [0.4, 0]]); c.kLw = c.kRw = kf(u, [[0, Math.max(k.kLw, k.kRw)], [0.2, 0]]);
      const be = kf(u, [[0.3, 0], [0.68, 1]]), w = Math.max(0, u - 0.8); c.lL = [0, 0, (-1.38 + Math.sin(w * 4.4) * 0.2) * be]; c.lR = [0, 0, (-1.38 + Math.sin(w * 4.4 + 2.6) * 0.2) * be]; if (u > 1) { c.dol = Math.sin(w * 2.2) * 0.035; c.fz = -Math.sin(w * 2.2) * 0.07; } }, e: () => [[0.72, "huppan"]] },
  // örömében felugrik
  ugrik: { h: 0.95, f(u, c, k, o) { const m = o.m || 0.75; c.gug = kf(u, [[0, k.gug], [0.2, 0.9], [0.34, -0.3], [0.62, 0], [0.7, 0.9], [0.95, 0]]); c.y = kf(u, [[0.18, 0], [0.42, m, "lassu"], [0.66, 0, "gyors"]]); for (const n of ["dol", "dont", "hajl", "yaw", "fy", "fz"]) c[n] = kf(u, [[0, k[n]], [0.3, 0]]); c.fx = kf(u, [[0, k.fx], [0.2, 0.15], [0.42, -0.2], [0.7, 0.18], [0.95, 0]]); c.z = kf(u, [[0, k.z], [0.4, Math.min(k.z, -0.5)]]); c.kLw = c.kRw = kf(u, [[0, Math.max(k.kLw, k.kRw)], [0.2, 0]]); const l = kf(u, [[0.2, 0], [0.42, 0.5], [0.64, 0]]); c.lL = [0, 0, l]; c.lR = [0, 0, -l * 0.6]; }, e: () => [[0.68, "dobb"]] },
  // hátat fordít, megrázza a táskáját, a válla fölött visszanéz, aztán visszafordul
  mutatja: { h: 3.5, f(u, c, k, o) { const e = kf(u, [[0, 0], [0.6, 1], [2.7, 1], [3.3, 0]]), r = u > 0.7 && u < 2.5 ? Math.sin((u - 0.7) * 12) : 0; c.yaw = (o.fok || 2.55) * e; c.dol = r * 0.06; c.y = Math.abs(r) * 0.07; c.gug = kf(u, [[0, k.gug], [0.12, 0.3], [0.35, 0], [2.6, 0], [2.75, 0.3], [3, 0]]); c.fy = kf(u, [[0, k.fy], [0.9, 0], [1.2, -0.95], [2.4, -0.95], [2.7, 0]]); for (const n of ["dont", "hajl", "fx", "fz"]) c[n] = kf(u, [[0, k[n]], [0.3, 0]]); c.kLw = c.kRw = kf(u, [[0, Math.max(k.kLw, k.kRw)], [0.2, 0]]); }, e: () => [[0.3, "lepes"], [0.55, "lepes"], [2.95, "lepes"], [3.2, "lepes"]] },
  megjelen: { h: 0, indul(o) { return { ...ALAP(), ...o }; }, f() {} },
  // tenyerét az üvegre teszi (pacsi): kicsit hívogatóan mozgatja
  tenyer: { h: 0.8, f(u, c, k, o, g) { hajol(u, c, k, { m: 0.8, x: -0.35 }, g); const w = u > 0.8 ? Math.sin((u - 0.8) * 5) : 0; c.kR = kf(u, [[0, [k.x + g.kez, 1.2, 0.3]], [0.35, [k.x + 1.25, 2.4, 1]], [0.55, [k.x + 0.9, 2.1, UVEG]]]); c.kR[1] += w * 0.05; c.kR[2] -= Math.max(0, w) * 0.3; c.kRw = kf(u, [[0, k.kRw], [0.2, 1]]); c.fz = kf(u, [[0, k.fz], [0.6, 0.12]]) + w * 0.03; }, e: () => [[0.56, "uveg", "kR"]] },
  // csiklandozzák: ültében összehúzza magát, kapálózik a lábával, ide-oda dől
  vihog: { h: 1.3, f(u, c, k, o) { const e = kf(u, [[0, 0], [0.12, 1], [0.9, 1], [1.3, 0]]); c.dol = Math.sin(u * 17) * 0.12 * e; c.fz = -Math.sin(u * 17 - 0.8) * 0.16 * e; c.gug = (0.35 + 0.25 * Math.sin(u * 23)) * e; c.fx = -0.22 * e; c.nyit = HA(u, o) * 0.6; const l = Math.sin(u * 4.4) * 0.3 * (1 - e), r = Math.sin(u * 19) * 0.55 * e; c.lL = [0, 0, -1.38 + r * 0.6 + l * 0.6]; c.lR = [0, 0, -1.38 - r * 0.6 - l * 0.6]; } },
  // hátravetett fejjel, a hasát fogva hahotázik
  hahota: nevet(({ u, c, k, e, l, d, kez }) => { c.hajl = k.hajl - 0.17 * e + 0.15 * l; c.fx = k.fx - 0.2 * e + 0.15 * l; c.fz = Math.sin(u * 2.4) * 0.12 * e; c.dol = Math.sin(u * 1.7) * 0.07 * e; HASL("kL", d, l, kez); HASR("kR", d, l, kez); }),
  // előregörnyedve csapkodja a térdét
  terdcsap: { ...nevet(({ u, c, k, o, e, l, v, d, kez }) => { const t = (u - 0.45) / 0.44, fel = t > 0 && u < v - 0.2 ? Math.max(0, Math.cos(t * 2 * Math.PI)) : 0; c.hajl = k.hajl + (0.3 + 0.08 * l) * e; c.fx = k.fx - 0.3 * e + 0.12 * l; c.dol = Math.sin(u * 2.1) * 0.08 * e; c.fz = -c.dol; HASL("kL", d, l, kez); kez("kR", d(0.5, 0.75), d(0.66, 0.6) + 0.85 * fel, d(1.15, 0.9)); }), e: (o) => Array.from({ length: Math.max(1, Math.floor((o.ido - 0.35) / 0.44)) }, (_, i) => [0.45 + (i + 0.5) * 0.44 - 0.09, "csap", "kR"]) },
  // hanyatt dől, és a lábával kalimpál
  hanyatt: nevet(({ u, c, k, e, l, v, d, kez }) => { const f = kf(u, [[0, 0], [0.16, -0.12], [0.62, 1, "lassu"], [v - 0.25, 1], [v + 0.35, 0]]), r = Math.sin(u * 14) * 0.5 * Math.max(0, f); c.dont = k.dont - d(0.95, 0.75) * f; c.dol = Math.sin(u * 2.7) * 0.13 * f; c.fx = k.fx + 0.42 * f + 0.14 * l; c.fz = Math.sin(u * 3.3) * 0.12 * e; c.y += 0.12 * Math.max(0, f); c.lL = [0, 0, -1.38 - 0.12 * f + r]; c.lR = [0, 0, -1.38 - 0.12 * f - r]; c.kLw = c.kRw = 0; c.leng = Math.sin(u * 12) * 0.7 * f; }),
  // a szája elé kapja a mancsát, próbálja visszatartani, aztán kirobban belőle
  visszafojt: nevet(({ u, c, k, o, e, l, d, kez }) => { const b = kf(u, [[o.kes - 0.1, 0], [o.kes + 0.12, 1, "lassu"]]), q = (1 - b) * e * Math.min(1, u * 1.4), re = Math.sin(u * 46) * 0.03 * q; c.gug = k.gug + 0.42 * q - 0.25 * b * (u < o.kes + 0.4 ? 1 : 0) + 0.34 * l; c.dol = re + Math.sin(u * 1.9) * 0.08 * b * e; c.hajl = k.hajl + 0.16 * q - 0.15 * b * e + 0.14 * l; c.fx = k.fx + 0.12 * q - 0.19 * b * e + 0.14 * l; c.nx = Math.sin(u * 5) * 0.8 * q; c.nyit *= b;
    for (const [n, s] of [["kL", -1], ["kR", 1]]) { const sz = [k.x + s * d(0.2, 0.08) + re, c.y + d(1.93, 0.86), k.z + d(1.5, 0.95)], ki = [k.x + s * 1.5, c.y + 2.6, k.z + 0.7], has = [k.x + s * d(0.36, 0.62), c.y + d(1.08, 0.95), k.z + d(1.12, 0.72)]; c[n] = kf(u, [[0, sz], [o.kes - 0.06, sz], [o.kes + 0.16, ki, "lassu"], [o.kes + 0.5, ki], [o.kes + 0.85, has]]); c[n + "w"] = kf(u, [[0, 0], [0.18, 1]]) * e; } }),
  // könnyesre neveti magát, a szemét törölgeti
  konnyes: nevet(({ u, c, k, e, l, v, d, kez }) => { const t = kf(u, [[v * 0.42, 0], [v * 0.42 + 0.3, 1], [v - 0.1, 1], [v + 0.2, 0]]); c.hajl = k.hajl - 0.12 * e * (1 - t) + 0.1 * t + 0.12 * l; c.fx = k.fx - 0.17 * e * (1 - t) + 0.12 * t + 0.12 * l; c.fz = 0.16 * t + Math.sin(u * 2.2) * 0.07 * e; HASL("kL", d, l, kez); const a = [k.x + d(0.36, 0.62), c.y + d(1.08, 0.95), k.z + d(1.12, 0.72)], b = [k.x + d(0.5, 0.62) + Math.sin(u * 11) * 0.12, c.y + d(2.62, 1.75), k.z + d(1.5, 0.95)]; c.kR = kever(a, b, t); c.kRw = e; }),
  // oldalra dől, és az ujja alatti peremet döngeti
  dongeti: { ...nevet(({ u, c, k, e, l, v, d }) => { const t = (u - 0.4) / 0.38, fel = t > 0 && u < v - 0.2 ? Math.max(0, Math.cos(t * 2 * Math.PI)) : 0; c.dol = k.dol - (0.34 + 0.05 * l) * e; c.fz = 0.1 * e + Math.sin(u * 2.6) * 0.06 * e; c.hajl = k.hajl + 0.16 * e; c.fx = k.fx - 0.34 * e + 0.16 * l; c.kR = [k.x + d(1.75, 1.7), 0.14 + 0.75 * fel, k.z + 0.55]; c.kRw = e; c.kL = [k.x - d(0.2, 0.5), c.y + d(1.1, 0.95), k.z + d(1.15, 0.72)]; c.kLw = e; }), e: (o) => Array.from({ length: Math.max(1, Math.floor((o.ido - 0.3) / 0.38)) }, (_, i) => [0.4 + (i + 0.5) * 0.38 - 0.07, "mancs", "kR"]) },
  // nevetés közben egyre jobban billeg az asztal szélén (utána jön a leesik)
  billegve: nevet(({ u, c, k, e, l, v, d, kez }) => { const n = Math.min(1, u / v); c.dol = Math.sin(u * 5.2) * (0.06 + 0.26 * n) * e; c.fz = -c.dol * 0.7; c.hajl = k.hajl - 0.14 * e + 0.12 * l; c.fx = k.fx - 0.2 * e + 0.14 * l; HASL("kL", d, l, kez); HASR("kR", d, l, kez); }),
  // megzavarták: azonnal eltűnik
  gyors: { h: 0.3, f(u, c, k, o, g) { const fej = Math.abs(k.dol) > 2; c.y = fej ? kf(u, [[0, k.y], [0.28, k.y + 4.6, "gyors"]]) : kf(u, [[0, k.y], [0.28, -g.teteje, "gyors"]]); c.z = fej ? k.z : Math.min(k.z, kf(u, [[0, k.z], [0.12, HZ - 1.2]])); c.kLw = c.kRw = kf(u, [[0, 1], [0.1, 0]]) * Math.max(k.kLw, k.kRw); } },
  // bemászás közben rákoppintottak: kapálózik, elveszti az egyensúlyát, és lepottyan a képernyő pereméről
  leesik: { h: 1.1, f(u, c, k, o, g) { const x = k.x, p = kf(u, [[0, 0], [0.08, 1], [0.95, 1]]), d = o.d || 1; c.x = kf(u, [[0, x], [0.45, x + 0.12 * d], [1, x + 0.55 * d]]);
      c.y = kf(u, [[0, k.y], [0.12, k.y + 0.18, "lassu"], [0.42, k.y + 0.02], [0.98, -g.teteje - 0.8, "gyors"]]); c.z = kf(u, [[0, k.z], [0.4, Math.min(k.z, HZ - 0.3)], [0.8, HZ - 1.3]]);
      c.dol = kf(u, [[0, k.dol], [0.14, -0.16 * d], [0.3, 0.12 * d], [0.44, -0.1 * d], [0.95, -0.75 * d]]); c.dont = kf(u, [[0, k.dont], [0.2, -0.1], [0.45, -0.22]]); c.hajl = kf(u, [[0, k.hajl], [0.2, -0.1]]); c.gug = kf(u, [[0, k.gug], [0.12, -0.3], [0.5, 0]]);
      c.fx = kf(u, [[0, k.fx], [0.12, -0.3], [0.6, -0.42]]); c.fy = kf(u, [[0, k.fy], [0.2, 0]]); c.fz = Math.sin(u * 20) * 0.1 * p; c.yaw = kf(u, [[0, k.yaw], [0.3, 0]]); c.ny = -0.6 * p; c.nx = 0;
      for (const [n, s, f] of [["kL", -1, 0], ["kR", 1, 1.4]]) { const a = u * 21 * s + f; c[n] = [c.x + s * (g.kez + 0.5) + Math.sin(a) * 0.32, c.y + (g.all < 1 ? 1.5 : 2.0) + Math.cos(a) * 0.5, c.z + 0.85]; c[n + "w"] = 1; }
      const l = Math.sin(u * 22) * 0.7 * p; c.lL = [0.1, 0, l]; c.lR = [0.1, 0, -l]; }, e: () => [[0.4, "csusszan"], [1.0, "dobb"]] },
  // oldalról mászna be, de a mancsa megcsúszik a képernyő szélén, és kicsúszik
  kicsuszik: { h: 1.15, f(u, c, k, o, g) { szelen(9, c, o, g, 9); const p = kf(u, [[0, 0], [0.1, 1], [0.95, 1]]); c.x = kf(u, [[0, k.x], [0.16, k.x + 0.3], [0.55, k.x + 0.6], [1.05, k.x + 3.6, "gyors"]]); c.y = kf(u, [[0, k.y], [0.16, k.y - 0.35], [0.55, k.y - 1.1], [1.05, k.y - 3.4, "gyors"]]); c.z = -0.5; c.yaw = -0.25;
      c.dol = kf(u, [[0, k.dol], [0.2, 0.08], [0.6, 0.2], [1.05, -0.5]]) + Math.sin(u * 19) * 0.05 * p; c.fz = kf(u, [[0, k.fz], [0.2, 0.14]]); c.fx = -0.25 * p; c.ny = -0.8 * p;
      for (const n of ["kL", "kR"]) { const v = [...c[n]]; c[n] = kf(u, [[0, k[n + "w"] > 0.5 ? k[n] : v], [0.55, [v[0], v[1] - 1.0, v[2]]], [0.72, [v[0] - 0.15, v[1] - 0.6, 0.6]], [1.05, [v[0] + 3.2, v[1] - 2.4, 0.4], "gyors"]]); c[n + "w"] = 1; } if (u > 0.6) c.kL[1] += Math.sin(u * 24) * 0.25;
      const l = Math.sin(u * 20) * 0.7 * p; c.lL = [0.1, 0, l]; c.lR = [0, 0, -l]; }, e: () => [[0.02, "csusszan"], [0.5, "csusszan"], [1.05, "dobb"]] },
  // fejjel lefelé lógott volna be, de elengedi: a rajz többi útját (végig a képernyőn) a weboldal mozgatja
  kipottyan: { h: 1.0, f(u, c, k, o, g) { const p = kf(u, [[0, 0], [0.1, 1]]); c.y = kf(u, [[0, k.y], [0.08, k.y + 0.05], [0.36, Math.min(k.y - 1.6, o.y - 1.9), "gyors"]]); c.dol = kf(u, [[0, k.dol], [0.2, k.dol - 0.12], [0.9, k.dol + 0.35]]); c.fz = Math.sin(u * 20) * 0.14 * p; c.fx = -0.2 * p; c.gug = kf(u, [[0, k.gug], [0.12, 0.5], [0.4, -0.3]]); c.leng = Math.sin(u * 22) * 1.4 * p; const l = Math.sin(u * 21) * 0.8 * p; c.lL = [0.1, 0, l]; c.lR = [0.1, 0, -l]; }, e: () => [[0.2, "csusszan"], [0.95, "dobb"]] },
  // hátraugrik az asztal mögé, és a végén még kiint a mancsával
  leugrik: { h: 1.0, f(u, c, k, o, g) { c.gug = kf(u, [[0, k.gug], [0.22, 0.85], [0.38, -0.2]]); c.y = kf(u, [[0, k.y], [0.2, 0], [0.46, 0.55, "lassu"], [0.95, -g.teteje - 0.6, "gyors"]]); c.z = kf(u, [[0, k.z], [0.2, Math.min(k.z, -0.6)], [0.6, HZ - 1.3]]); for (const n of ["dol", "dont", "hajl", "yaw", "fy", "fz"]) c[n] = kf(u, [[0, k[n]], [0.25, 0]]); c.fx = kf(u, [[0, k.fx], [0.5, -0.25]]); c.kLw = c.kRw = kf(u, [[0, Math.max(k.kLw, k.kRw)], [0.15, 0]]); c.lL = kf(u, [[0, k.lL], [0.2, [0, 0, 0]], [0.45, [0.1, 0, -0.5]]]); c.lR = kf(u, [[0, k.lR], [0.2, [0, 0, 0]], [0.45, [0.1, 0, -0.3]]]); }, e: () => [[0.3, "hopp"]] },
  mancsint: { h: 1.35, f(u, c, k, o, g) { c.y = -g.teteje + 0.05; c.z = HZ - 0.75; c.x = k.x; const w = kf(u, [[0, 0], [0.22, 1, "lassu"], [1.05, 1], [1.3, 0, "gyors"]]); c.kR = [k.x + 0.45 + Math.sin(u * 13) * 0.24 * w, -0.9 + 1.65 * w, HZ - 0.12]; c.kRw = 1; c.kLw = 0; c.tar = 1; } },
  // az asztal szélére teszi a fejét, és elbóbiskol
  bobiskol: { h: 1.3, f(u, c, k, o, g) { c.y = kf(u, [[0, k.y], [0.5, k.y + 0.12], [1.25, -g.all + 0.02]]) + (u > 1.3 ? Math.sin((u - 1.3) * 1.9) * 0.035 : 0); c.z = kf(u, [[0, k.z], [1.2, HZ - 0.72]]); c.dol = kf(u, [[0, k.dol], [1.2, 0.05]]); c.fz = kf(u, [[0, k.fz], [0.5, 0.05], [0.8, 0.22], [0.95, 0.05], [1.3, 0.2]]); c.fx = kf(u, [[0, k.fx], [0.45, -0.1], [1.2, 0.02]]); c.gug = u > 1.3 ? Math.sin((u - 1.3) * 1.9) * 0.12 : 0;
      for (const [n, s] of [["kL", -1], ["kR", 1]]) { c[n] = kf(u, [[0, k[n]], [0.9, [k.x + s * 0.62, 0.14, HZ + 0.42]]]); c[n + "w"] = 1; } } },
  felriad: { h: 1.0, f(u, c, k, o, g) { c.y = kf(u, [[0, k.y], [0.16, -g.all + 0.95, "lassu"], [0.42, -g.all + 0.1, "gyors"], [0.6, -g.all + 0.25]]); c.z = kf(u, [[0, k.z], [0.2, HZ - 1]]); c.gug = kf(u, [[0, 0], [0.12, -0.5], [0.45, 0.4], [0.7, 0]]); c.fz = kf(u, [[0, k.fz], [0.15, 0]]); c.fx = kf(u, [[0, k.fx], [0.15, -0.2], [0.7, 0]]); c.fy = kf(u, [[0.4, 0], [0.55, -0.4], [0.72, 0.4], [0.95, 0]]); c.dol = kf(u, [[0, k.dol], [0.2, 0]]); for (const [n, s] of [["kL", -1], ["kR", 1]]) { const v = elNe(s, k.x, g); c[n] = kf(u, [[0, k[n]], [0.14, [v[0] + s * 0.35, 1.3, HZ + 0.1], "lassu"], [0.42, v, "gyors"]]); c[n + "w"] = 1; } }, e: () => [[0.05, "hopp"], [0.44, "mancs"]] },
  // felül kapaszkodik meg, és fejjel lefelé lóg be (o.y: a képernyő teteje a világban)
  belog: { h: 1.2, indul(o) { return { ...ALAP(), y: o.y + 4.2, z: -0.4, dol: Math.PI }; }, f(u, c, k, o) { c.y = kf(u, [[0, o.y + 4.2], [0.5, o.y - 0.25, "gyors"], [0.75, o.y + 0.3], [1, o.y + 0.1]]); c.z = -0.4; const w = Math.max(0, u - 0.45); c.dol = Math.PI + Math.sin(w * 2.5) * 0.3 * Math.exp(-w * 0.1) * Math.min(1, w * 2); c.fz = -Math.sin(w * 2.5 - 0.6) * 0.14; c.gug = kf(u, [[0, 0], [0.5, -0.8], [0.75, 0.35], [1, -0.1]]); c.leng = Math.sin(w * 2.5 - 0.4) * 0.6; c.lL = [0, 0, Math.sin(w * 2.5) * 0.12]; c.lR = [0, 0, -Math.sin(w * 2.5) * 0.12]; }, e: () => [[0.45, "boing"]] },
  kilog: { h: 0.6, f(u, c, k) { c.y = kf(u, [[0, k.y], [0.15, k.y - 0.25], [0.55, k.y + 4.6, "gyors"]]); c.dol = k.dol; c.z = k.z; } },
  // oldalról hajol be a képernyőre (o.w: a színpad jobb széle a világban): előbb a mancsaival elkapja a képernyő szélét, aztán bedugja a fejét, és az egyik lábát is átveti rajta
  behajol: { h: 1.45, indul(o) { return { ...ALAP(), x: o.w + 2.9, y: -0.1, z: -0.5, dol: 0.1 }; }, f(u, c, k, o, g) {
      const be = o.w + 0.28 + g.be; c.x = kf(u, [[0, o.w + 2.9], [0.3, o.w + 1.75], [0.55, o.w + 1.6], [0.95, be - 0.12, "lassu"], [1.2, be]]); c.y = kf(u, [[0, -0.1], [0.55, -0.1], [0.95, 0.1, "lassu"], [1.2, 0]]); c.z = -0.5;
      c.dol = kf(u, [[0, 0.1], [0.55, 0.06], [0.95, 0.4], [1.2, 0.31]]); c.fz = kf(u, [[0.5, 0], [1, -0.3], [1.3, -0.2]]); c.yaw = -0.25; szelen(u, c, o, g, u - 0.12); c.lL = kf(u, [[0.85, [0, 0, 0]], [1.1, [0.8, 0.3, -0.6], "lassu"], [1.3, [0.42, 0.35, -0.7]]]);
      if (u > 1.45) lebeg(u - 1.45, c); }, e: () => [[0.26, "mancs"], [0.5, "mancs"], [1.28, "mancs"]] },
  // megcsúszik: lecsúszik, a lába kalimpál, az egyik keze elenged, aztán visszakapaszkodik
  megcsuszik: { h: 1.9, f(u, c, k, o, g) { szelen(9, c, o, g, 9); const x = o.w + 0.28 + g.be; c.x = kf(u, [[0, k.x], [0.16, x + 0.35], [0.8, x + 0.42], [1.35, x - 0.1, "lassu"], [1.6, x]]); c.y = kf(u, [[0, k.y], [0.2, -1.0, "gyors"], [0.32, -0.88], [0.75, -0.95], [1.3, 0.12, "lassu"], [1.6, 0]]); c.z = -0.5; c.yaw = -0.25;
      const p = kf(u, [[0.05, 0], [0.2, 1], [0.8, 1], [1.15, 0]]); c.dol = kf(u, [[0, k.dol], [0.2, 0.06], [0.75, 0.1], [1.3, 0.42], [1.6, 0.31]]) + Math.sin(u * 15) * 0.045 * p; c.fz = kf(u, [[0, k.fz], [0.2, 0.12], [0.8, 0.1], [1.4, -0.24], [1.7, -0.2]]); c.fx = -0.22 * p; c.ny = -0.8 * p;
      const R = [...c.kR], L = [...c.kL]; c.kL = kf(u, [[0, k.kL], [0.18, [L[0], L[1] - 0.42, L[2]]], [1.0, [L[0], L[1] - 0.42, L[2]]], [1.3, L]]); c.kR = kf(u, [[0, k.kR], [0.12, R], [0.3, [R[0] - 0.35, R[1] + 1.0, 0.6]], [0.85, [R[0] - 0.4, R[1] + 1.05, 0.6]], [1.02, R, "gyors"]]); if (p > 0.6) c.kR[0] += Math.sin(u * 19) * 0.22;
      c.lL = kf(u, [[0, k.lL], [0.16, [0.1, 0, 0]], [1.2, [0.1, 0, 0]], [1.5, [0.8, 0.3, -0.6], "lassu"], [1.75, [0.42, 0.35, -0.7]]]); c.lL[2] += Math.sin(u * 17) * 0.6 * p; c.lR = [0, 0, -Math.sin(u * 17) * 0.6 * p]; if (u > 1.9) lebeg(u - 1.9, c); }, e: () => [[0.02, "csusszan"], [0.98, "mancs"], [1.68, "mancs"]] },
  kihuz: { h: 0.45, f(u, c, k, o) { c.x = kf(u, [[0, k.x], [0.1, k.x - 0.2], [0.42, k.x + 3.6, "gyors"]]); c.dol = kf(u, [[0, k.dol], [0.4, 0]]); c.kLw = 0; } },
};
// a mancsok helye a képernyő jobb szélén (egyik feljebb, másik lejjebb); u: mikor kapja el, v: mennyi ideje indult
function szelen(u, c, o, g, v) { const z = 0.66, x = o.w * (KAM_Z - z) / (KAM_Z + 0.5) - 0.2, f = g.all < 1 ? -0.62 : 0, L = [x - 0.06, 1.12 + f, z], R = [x, 1.76 + f, z]; c.kR = kf(v, [[0, [x + 1.2, 2.3 + f, z]], [0.15, R, "gyors"]]); c.kL = kf(v, [[0.2, [x + 1.2, 1.5 + f, z]], [0.38, L, "gyors"]]); c.kLw = c.kRw = u > 0.02 ? 1 : 0; }
// kapaszkodva himbálózik: lélegzik, a lábát lógázza
function lebeg(w, c) { const m = Math.min(1, w * 2), q = Math.sin(w * 2.3) * m; c.dol += q * 0.03; c.x += q * 0.05; c.y += Math.sin(w * 1.7) * 0.04 * m; c.fz -= q * 0.05; c.lL[2] += Math.sin(w * 3.1) * 0.12 * m; }
// közös „közel hajolás”: a lábfeje az asztal széléig csúszik, bokából és derékból dől előre, a fejét felemeli, hogy ránk nézzen
function hajol(u, c, k, o, g) { const m = o.m ?? 1; c.z = kf(u, [[0, k.z], [0.45, -0.5]]); c.y = kf(u, [[0, k.y], [0.3, 0]]); c.x = kf(u, [[0, k.x], [0.45, k.x + (o.x || 0)]]); c.dont = kf(u, [[0, k.dont], [0.14, k.dont - 0.04], [0.5, 0.24 * m]]); c.hajl = kf(u, [[0, k.hajl], [0.12, k.hajl - 0.06], [0.5, 0.32 * m]]); c.fx = kf(u, [[0, k.fx], [0.5, -0.4 * m]]); c.gug = kf(u, [[0, k.gug], [0.5, 0.16]]); for (const n of ["dol", "fy", "fz", "yaw", "nx", "ny"]) c[n] = kf(u, [[0, k[n]], [0.4, 0]]); for (const l of ["lL", "lR"]) c[l] = kf(u, [[0, k[l]], [0.35, [0, 0, 0]]]); }

/* Egy színpadi példány: mozdulatok egymás után, rugókkal. mozdul(név, opciók) váltja a mozdulatot; lep(dt) kiszámolja az állapotot (this.a) */
export class Szinpad {
  constructor(fajta, esemeny) { this.g = TEST[fajta] || TEST.dino; this.esemeny = esemeny; this.c = ALAP(); this.c.y = -9; this.r = {}; this.nyul = new Rugo(4, 0.5, 1, 0); this.farok = [new Rugo(1.8, 0.35, 0, 0), new Rugo(1.8, 0.35, 0, 0)]; this.a = null; this.m = null; }
  mozdul(nev, o, ido) { const m = M[nev]; if (!m) return; const ugras = m.indul ? m.indul(o, this.g) : null; this.m = { nev, m, o, t0: ido, k: mas(ugras || this.c), n: 0, h: 0, i: 0 }; this.m.h = typeof m.h === "function" ? m.h(o, this.m.k, this.g, this.m) : m.h; this.m.e = m.e ? m.e(o, this.m) : []; if (ugras) { this.c = mas(ugras); this.r = {}; } }
  lep(ido, dt) {
    const q = this.m; if (q) { const u = (ido - q.t0) / 1000; const c = mas(q.k); q.m.f(u, c, q.k, q.o, this.g, q); this.c = c; }
    const c = this.c, lapos = { ...c }; delete lapos.okol; delete lapos.tar; for (const n of ["kL", "kR", "lL", "lR"]) { c[n].forEach((v, i) => (lapos[n + i] = v)); delete lapos[n]; }
    const db = Math.max(1, Math.ceil(dt / 0.012)), d = dt / db, a = {};
    for (const n in lapos) { let r = this.r[n]; if (!r) r = this.r[n] = new Rugo(...RUGOK[n], lapos[n]); if (/^k[LR]\d/.test(n) && this.r[n.slice(0, 2) + "w"] && this.r[n.slice(0, 2) + "w"].y < 0.03) r.ugrik(lapos[n]); const x0 = r.xp; for (let i = 1; i <= db; i++) r.lep(d, x0 + (lapos[n] - x0) * (i / db)); a[n] = r.y; }
    const vx = this.r.x.v, vy = this.r.y.v;
    for (let i = 0; i < db; i++) { this.nyul.lep(d, Math.max(-0.7, Math.min(0.9, vy * 0.09))); this.farok[0].lep(d, Math.max(-0.7, Math.min(0.7, vx * 0.2))); this.farok[1].lep(d, Math.max(-0.6, Math.min(0.6, vy * 0.1))); }
    a.nyul = this.nyul.y; a.farokY = this.farok[0].y; a.farokX = this.farok[1].y; a.fz += Math.max(-0.12, Math.min(0.12, vx * 0.03)); a.fx += Math.max(-0.14, Math.min(0.14, vy * 0.025));
    for (const n of ["kL", "kR", "lL", "lR"]) a[n] = [a[n + 0], a[n + 1], a[n + 2]];
    a.okol = c.okol || 0; a.tar = c.tar || 0; this.a = a;
    if (q) { const u = (ido - q.t0) / 1000; while (q.i < q.e.length && u >= q.e[q.i][0]) { const [, mi, kez] = q.e[q.i++]; this.esemeny(mi, kez ? a[kez] : [a.x, Math.max(0, a.y), a.z]); } }
    return a;
  }
}

// ----------------------------------------------------------------------------------- a színpad kelléke: láthatatlan asztal (takar és árnyékot fog fel; a képét a weboldal rajzolja)
export function asztalEpit() {
  const g = new THREE.Group();
// takaró nincs: a képernyő alsó széle maga vágja el, ami a perem alatt van
  const lap = new THREE.Mesh(new THREE.PlaneGeometry(80, -HZ), new THREE.ShadowMaterial({ opacity: 0.2 })); lap.rotation.x = -Math.PI / 2; lap.position.set(0, -0.004, HZ / 2); lap.receiveShadow = true; g.add(lap);
  // puha folt a talpa alatt: az asztal lapján marad, akármerre dől
  const cv = document.createElement("canvas"); cv.width = cv.height = 64; const x = cv.getContext("2d"), gr = x.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, "rgba(20,40,30,.5)"); gr.addColorStop(1, "rgba(20,40,30,0)"); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const folt = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.3), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false })); folt.rotation.x = -Math.PI / 2; g.add(folt); g.userData.folt = folt;
  g.visible = false; return g;
}
export function foltBe(asztal, a, erosseg) { const f = asztal.userData.folt, m = Math.max(0, a.y); f.visible = a.z > HZ + 0.2 && a.y > -0.6; f.position.set(a.x, 0.004, Math.min(-0.66, a.z + 0.1)); f.scale.setScalar(Math.max(0.4, 1 - m * 0.35)); f.material.opacity = Math.max(0, 1 - m * 0.9) * erosseg; }
// A perem a képernyő alsó széle: a képet úgy toljuk lejjebb, hogy leselkedéskor a hátsó, állva az elülső vonal essen oda (arany: 0 = mögötte, 1 = rajta áll)
const Z_ALL = -0.3;
export const peremArany = (a) => lagy(Math.max(0, Math.min(1, (a.z - HZ - 0.1) / 0.9))) + Math.max(0, Math.min(0.5, a.z + 0.9)) * 0.7;   // előrehajolva a lábfeje előrébb csúszik
export const peremTol = (w, h, arany) => h * 0.984 - vetit(w, h, 0, 0, HZ + (Z_ALL - HZ) * arany)[1];
export function kameraBe(camera, w, h, tol = 0) { if (tol) camera.setViewOffset(w, h, 0, -tol, w, h); else camera.clearViewOffset(); camera.fov = FOV; camera.aspect = w / h; camera.position.set(0, KAM_Y, KAM_Z); camera.lookAt(0, NEZ_Y, 0); camera.updateProjectionMatrix(); }
export { HZ, UVEG };
const idoH = (nev, o = {}, fajta = "dino", honnan = {}) => { const m = M[nev], S = {}; return m ? (typeof m.h === "function" ? m.h(o, { ...ALAP(), ...honnan }, TEST[fajta] || TEST.dino, S) : m.h) : 0; };
// a weboldal ezzel tervezi meg a jelenetet: mozdulatok hossza, világ ↔ képernyő átszámítás
if (typeof window !== "undefined") window.KabalaSzin = { ido: idoH, vetit, uvegre, tol: (w, h) => peremTol(w, h, peremArany({ z: -0.5 })), HZ, UVEG };
