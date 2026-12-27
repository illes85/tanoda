
import * as THREE from "three"; import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
const q = new URLSearchParams(location.search); globalThis.OPC = JSON.parse(q.get("o") || "{}"); const O = globalThis.OPC;
const { epitDino, dinoFrissit } = await import("./dino_p.js");
const M = O.m || 900, R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setSize(M, M); document.body.appendChild(R.domElement);
R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 0.95;
const sc = new THREE.Scene(); const pm = new THREE.PMREMGenerator(R); sc.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; sc.environmentIntensity = O.feny ? 0.42 : 0.5;
const cam = new THREE.PerspectiveCamera(27, 1, 0.1, 50); cam.position.set(0.1, 2.45, 9.9); cam.lookAt(0, 2.05, 0);
const k = new THREE.DirectionalLight("#fff1dd", O.feny ? 2.7 : 2.1); k.position.set(-3.5, 6, 5); sc.add(k);
if (O.feny) { R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; k.castShadow = true; k.shadow.mapSize.set(1024, 1024); Object.assign(k.shadow.camera, { left: -3, right: 3, top: 4, bottom: -2, near: 1, far: 16 }); k.shadow.radius = 7; k.shadow.bias = -0.0008; k.shadow.normalBias = 0.05; k.shadow.intensity = 0.55; }
sc.add(new THREE.HemisphereLight(O.feny ? "#e9f4ff" : "#f4fbff", O.feny ? "#ffd9a8" : "#c9b89a", 0.55));
const t = new THREE.DirectionalLight("#bcd6ff", O.feny ? 0.45 : 0.7); t.position.set(4, 2, 4); sc.add(t);
const p = new THREE.DirectionalLight(O.feny ? "#fff2c4" : "#9affc4", O.feny ? 3.0 : 1.6); p.position.set(3, 4, -5); sc.add(p);
const anyag = (szin, o = {}) => new THREE.MeshPhysicalMaterial({ color: szin, roughness: 0.38, metalness: 0, clearcoat: 0.9, clearcoatRoughness: 0.18, ...o });
const D = epitDino(anyag); sc.add(D.g); const el = document.createElement("div"); el.dataset.a = O.a || "integet"; const pp = { el };
const kep = (ido) => { dinoFrissit(D, pp, ido, 0.033, { x: 0, y: 0, aktiv: true }, { left: -200, top: -100, width: 400, height: 300 }); R.render(sc, cam); };
globalThis.kesz = () => D.modell; let i = 1000; globalThis.rajz = (n) => { for (let j = 0; j < n; j++) { i += 33; dinoFrissit(D, pp, i, 0.033, { x: 0, y: 0, aktiv: true }, { left: -200, top: -100, width: 400, height: 300 }); } kep(i); return R.info.render.triangles; };
globalThis.ok = 1;
