// Lexi szobája térben: a kész képrétegeket (maskot/szoba_blender.py) a kimért mélységük szerint, valódi távolságukba teszi, és kicsit körbe lehet nézni bennük.
// Egér: a mutató felé nézünk. Telefon: a szobát húzva fordul (függőleges húzás a lapot görgeti, hacsak előbb nem nyomja rá az ujját). Csak akkor rajzol, amikor mozog valami.
// Ha nincs WebGL, a sima, egymásra rakott képek maradnak. A képek a látottnál TAG-szor tágabb keretben vannak.
const T = Math.tan(15.5 * Math.PI / 180), TAG = 1.3, FORDUL = 0.165, BOLINT = 0.09, PIV = [0, -0.58, -6];   // a forgáspont Lexi helye
const DOLES = Math.atan(0.65 / 8);   // a kamera ennyivel néz lefelé
let racs = null, gl = null, vaszon, prog, hol = {}, V2 = false, nincs = false;
const kepek = new Map(), halok = new Map(), nez = { x: 0, y: 0, cx: 0, cy: 0 };
let szk = null, szr = null, retegek = [], kocka = 0, elozo = 0, ujIdo = 0, ujId = "", bemutatta = false, vissza = 0;
const nyugi = matchMedia("(prefers-reduced-motion:reduce)");

const VS = `attribute vec3 p;uniform mat3 F;uniform vec3 P;uniform float t,T;uniform vec4 h;uniform float y;varying vec3 v;
void main(){vec3 q=vec3((2.*p.x-1.)*T*p.z,(1.-2.*p.y)*T*p.z,-p.z);q=F*(q-P)+P;gl_Position=vec4(q.x/t,q.y/t+y*-q.z,0.,-q.z);v=vec3((p.xy-h.xy)/h.zw*p.z,p.z);}`;
const FS = `precision mediump float;uniform sampler2D s;uniform float a;varying highp vec3 v;void main(){gl_FragColor=texture2D(s,v.xy/v.z)*a;}`;

function indit() {
  vaszon = document.createElement("canvas"); vaszon.className = "sz3"; const o = { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "low-power" };
  gl = vaszon.getContext("webgl2", o); V2 = !!gl; gl = gl || vaszon.getContext("webgl", o); if (!gl) throw new Error("nincs WebGL");
  prog = gl.createProgram(); for (const [t, f] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const s = gl.createShader(t); gl.shaderSource(s, f); gl.compileShader(s); gl.attachShader(prog, s); }
  gl.bindAttribLocation(prog, 0, "p"); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || "shader");
  gl.useProgram(prog); for (const n of ["F", "P", "t", "T", "h", "y", "a", "s"]) hol[n] = gl.getUniformLocation(prog, n);
  gl.enableVertexAttribArray(0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.uniform1f(hol.t, T); gl.uniform1f(hol.T, T * TAG); gl.uniform3fv(hol.P, PIV); gl.uniform1i(hol.s, 0);
  vaszon.addEventListener("webglcontextlost", () => { nincs = true; if (szr) { szr.classList.remove("d3"); szk.querySelectorAll(".szeg,.fl,.ff,.lampagomb,.fz").forEach(x => { x.style.transform = ""; }); delete szk.querySelector(".csira").dataset.nezet; } });
}
function halo(nev, h) {   // háromszögháló: x, y a tág keretben (0–1), z a mért távolság
  if (halok.has(nev)) return halok.get(nev);
  const [c, l, b] = racs[nev], nyers = atob(b), d = i => (nyers.charCodeAt(2 * i) + 256 * nyers.charCodeAt(2 * i + 1)) / 5000, v = new Float32Array((c + 1) * (l + 1) * 3), ix = new Uint16Array(c * l * 6); let k = 0;
  for (let j = 0; j <= l; j++) for (let i = 0; i <= c; i++) { const n = j * (c + 1) + i; v[3 * n] = h[0] + h[2] * i / c; v[3 * n + 1] = h[1] + h[3] * j / l; v[3 * n + 2] = d(n); }
  for (let j = 0; j < l; j++) for (let i = 0; i < c; i++) { const n = j * (c + 1) + i; ix.set([n, n + 1, n + c + 1, n + 1, n + c + 2, n + c + 1], k); k += 6; }
  const vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
  const r = { vb, ib, n: k }; halok.set(nev, r); return r;
}
function kep(im) {
  if (kepek.has(im.src)) return kepek.get(im.src);
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (V2) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, V2 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  kepek.set(im.src, t); return t;
}
// a szoba elfordulása Lexi körül (sorfolytonos 3×3): előbb a függőleges tengely, aztán a bólintás
function forgas(fo, bo) {
  const s = Math.sin(fo), c = Math.cos(fo), y = Math.cos(DOLES), z = Math.sin(DOLES), k = 1 - c, A = [c, -z * s, y * s, z * s, c + y * y * k, y * z * k, -y * s, y * z * k, c + z * z * k], S = Math.sin(bo), C = Math.cos(bo);
  return [A[0], A[1], A[2], C * A[3] - S * A[6], C * A[4] - S * A[7], C * A[5] - S * A[8], S * A[3] + C * A[6], S * A[4] + C * A[7], S * A[5] + C * A[8]];
}
const vet = (F, x, y, d) => {   // a látott keret pontja (0–1) d távolságban → hová kerül elfordulás után
  const p = [(2 * x - 1) * T * d - PIV[0], (1 - 2 * y) * T * d - PIV[1], -d - PIV[2]], q = [0, 3, 6].map((i, k) => F[i] * p[0] + F[i + 1] * p[1] + F[i + 2] * p[2] + PIV[k]);
  return [(q[0] / -q[2] / T + 1) / 2, (1 - q[1] / -q[2] / T) / 2];
};
function sikmatrix(F, d, W) {   // síkban lévő kép (fényfüzér) pontos, térbeli elhelyezése: képpont → képpont homográfia, a tág keret bal felső sarkához mérve
  const G = W * TAG, e = W * (TAG - 1) / 2, K = 2 * T * d / W, X = [K, 0, -T * d], Y = [0, -K, T * d], u = [X[0], Y[0], 0], v = [X[1], Y[1], 0], w = [X[2] - PIV[0], Y[2] - PIV[1], -d - PIV[2]];
  const sz = a => [F[0] * a[0] + F[1] * a[1] + F[2] * a[2], F[3] * a[0] + F[4] * a[1] + F[5] * a[2], F[6] * a[0] + F[7] * a[1] + F[8] * a[2]], ki = a => [(a[0] / T - a[2]) * W / 2, (-a[1] / T - a[2]) * W / 2, -a[2]];
  const a = ki(sz(u)), b = ki(sz(v)), q = sz(w), c = ki([q[0] + PIV[0], q[1] + PIV[1], q[2] + PIV[2]]);
  return { a, b, c, e, G };
}
function rajzol(ido) {
  kocka = 0; if (!szk || !szk.isConnected || !szr.classList.contains("d3")) return;
  const dt = Math.min(0.05, (ido - (elozo || ido - 16)) / 1000); elozo = ido;
  if (vissza && ido > vissza) { nez.cx = nez.cy = 0; vissza = 0; }
  const k = 1 - Math.exp(-dt * (vissza || nez.cx || nez.cy ? 8 : 3.2)); nez.x += (nez.cx - nez.x) * k; nez.y += (nez.cy - nez.y) * k;
  const W = szk.clientWidth, m = Math.round(W * Math.min(2, devicePixelRatio || 1)); if (vaszon.width !== m) vaszon.width = vaszon.height = m;
  const fo = nez.x * FORDUL, bo = -nez.y * BOLINT, F = forgas(fo, bo), ut = ujIdo ? Math.min(1, (ido - ujIdo) / 520) : 1;
  gl.viewport(0, 0, m, m); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniformMatrix3fv(hol.F, false, [F[0], F[3], F[6], F[1], F[4], F[7], F[2], F[5], F[8]]);
  for (const r of retegek) {
    const uj = r.id === ujId && ut < 1, e = 1 - ut; gl.uniform1f(hol.y, uj ? 0.1 * e * e * (1 - 1.6 * ut) : 0); gl.uniform1f(hol.a, uj ? Math.min(1, ut * 2.2) : 1); gl.uniform4fv(hol.h, r.h);
    gl.bindTexture(gl.TEXTURE_2D, r.t); gl.bindBuffer(gl.ARRAY_BUFFER, r.halo.vb); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, r.halo.ib); gl.drawElements(gl.TRIANGLES, r.halo.n, gl.UNSIGNED_SHORT, 0);
  }
  // ami nem a vásznon van: az ég az ablakban, a fények, a lámpa gombja, a fényfüzér, és maga Lexi
  const el = (x, y, d) => { const [a, b] = vet(F, x, y, d); return `translate(${((a - x) * W).toFixed(2)}px,${((b - y) * W).toFixed(2)}px)`; }, be = (s, t) => szk.querySelectorAll(s).forEach(x => { x.style.transform = t; });
  be(".szeg", el(0.285, 0.37, 12.6)); be(".fl,.lampagomb", el(0.65, 0.49, 8.95)); be(".ff", el(0.5, 0.17, 9.23));
  const f = szr.querySelector(".fz"); if (f) { const { a, b, c, e } = sikmatrix(F, 9.23, W), ox = f.offsetLeft - e, oy = f.offsetTop - e, cc = [0, 1, 2].map(i => a[i] * ox + b[i] * oy + c[i]), n = cc[2];
    const sor = [a, b, cc].map(q => [q[0] - ox * q[2], q[1] - oy * q[2], q[2]].map(z => (z / n).toFixed(7))); f.style.transformOrigin = "0 0"; f.style.transform = `matrix3d(${sor[0][0]},${sor[0][1]},0,${sor[0][2]},${sor[1][0]},${sor[1][1]},0,${sor[1][2]},0,0,1,0,${sor[2][0]},${sor[2][1]},0,1)`; }
  const cs = szk.querySelector(".csira"); if (cs) cs.dataset.nezet = (-fo).toFixed(3) + "," + bo.toFixed(3);
  if (ut === 1) ujIdo = 0;
  if (Math.abs(nez.cx - nez.x) + Math.abs(nez.cy - nez.y) > 0.0015 || ujIdo || vissza) kell(); else elozo = 0;
}
const kell = () => { if (!kocka) kocka = requestAnimationFrame(rajzol); };
const cel = (x, y) => { nez.cx = Math.max(-1, Math.min(1, x)); nez.cy = Math.max(-1, Math.min(1, y)); kell(); };

function figyel(s) {
  let fog = null, huzta = false; // az első elmozdulás dönti el: oldalra húzta, vagy előbb ott tartotta az ujját → a szobát forgatja; gyors fel-le húzás → a lap gördül
  const dont = (x, y, ido) => { if (fog.mod || Math.hypot(x - fog.x, y - fog.y) < 6) return; fog.mod = fog.eger || Math.abs(x - fog.x) > Math.abs(y - fog.y) || ido - fog.t > 170 ? "nez" : "gordul"; };
  const vege = () => { if (!fog) return; fog = null; if (huzta) { vissza = performance.now() + 1100; kell(); } };
  s.addEventListener("pointermove", e => {
    if (e.pointerType === "mouse" && !fog) { if (nyugi.matches) return; const r = s.getBoundingClientRect(); vissza = 0; return cel(((e.clientX - r.left) / r.width * 2 - 1) * 1.05, -((e.clientY - r.top) / r.height * 2 - 1) * 1.05); }
    if (!fog || e.pointerId !== fog.id) return; dont(e.clientX, e.clientY, e.timeStamp); if (fog.mod !== "nez") return; const dx = e.clientX - fog.x, dy = e.clientY - fog.y; huzta = true; vissza = 0;
    const l = s.clientWidth * 0.42; cel(fog.nx - dx / l, fog.ny + dy / l);
  });
  s.addEventListener("pointerdown", e => { huzta = false; if (e.pointerType === "mouse" && !nyugi.matches) return; fog = { id: e.pointerId, x: e.clientX, y: e.clientY, nx: nez.x, ny: nez.y, t: e.timeStamp, eger: e.pointerType === "mouse", mod: "" }; });
  for (const n of ["pointerup", "pointercancel"]) s.addEventListener(n, vege);
  s.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && !fog) cel(0, 0); });
  // ha ráteszi az ujját és vár egy kicsit, vagy már húzza a szobát, akkor a lap nem görög alatta
  s.addEventListener("touchmove", e => { if (!fog || !e.cancelable) return; dont(e.touches[0].clientX, e.touches[0].clientY, e.timeStamp); if (fog.mod === "nez" || !fog.mod && e.timeStamp - fog.t > 170) e.preventDefault(); }, { passive: false });
  s.addEventListener("click", e => { if (huzta) { e.stopPropagation(); e.preventDefault(); huzta = false; } }, true);
}
// a szoba (újra)rajzolása után hívjuk: a most látszó képekből építi fel a teret
export async function terbe(uj = "") {
  const s = document.getElementById("szk"), r = document.getElementById("szr"); if (!s || !r || nincs) return;
  try {
    if (!gl) indit(); if (!racs) racs = await fetch("/szoba/melyseg.json" + new URL(import.meta.url).search).then(x => x.json());
    const kk = [...r.querySelectorAll(".szw img:not(.fz)")]; await Promise.all(kk.map(i => i.decode())); if (!r.isConnected || !kk[0] || !kk[0].isConnected) return;   // közben újrarajzolták
    retegek = kk.map(im => { const id = im.dataset.r, h = [im.style.left, im.style.top, im.style.width, im.style.height].map(x => parseFloat(x) / 100); return { id, h, t: kep(im), halo: halo(id, h) }; });
    const elso = szk !== s; szk = s; szr = r; r.querySelector(".szw").before(vaszon); r.classList.add("d3"); ujId = uj; ujIdo = uj && !nyugi.matches ? performance.now() : 0;
    if (!s.dataset.ter) { s.dataset.ter = "1"; figyel(s); }
    if (elso && !bemutatta && !nyugi.matches) { bemutatta = true; nez.cx = 0.5; nez.cy = 0.2; vissza = performance.now() + 900; }   // egyszer finoman megmutatja, hogy forgatható
    elozo = 0; if (kocka) cancelAnimationFrame(kocka); rajzol(performance.now());
  } catch (e) { nincs = true; r.classList.remove("d3"); console.warn("A szoba térben nem indul, maradnak a sima képek:", e); }
}
