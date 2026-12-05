/* Muskelkater – 3D lab: a playground for the 3D figure (rig3d.js + body3d.js) with physics controls,
   a solid/sketch style switch and the 2D figure alongside for reference. */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import initJolt from "jolt";
import { buildBody, buildProps, ink, inkMaterial, outline } from "./body3d.js?v=30";
import { S, DT, PARTS, idx, target, isFront, sideOf, createWorld, Rig } from "./rig3d.js?v=30";

/* ---------- three.js scene ---------- */
const css = getComputedStyle(document.documentElement);
const col = v => new THREE.Color(css.getPropertyValue(v).trim() || "#888");
const dark = matchMedia("(prefers-color-scheme: dark)").matches && document.documentElement.dataset.theme !== "light";
const stage = document.getElementById("stage");
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = dark ? .9 : 1.05;
stage.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const bg = col("--raised");
scene.background = bg;
scene.fog = new THREE.Fog(bg, 5, 11);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
scene.environmentIntensity = dark ? .35 : .55;
const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 50);
camera.position.set(1.9, 1.35, 3.9);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.8, 0);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * .495;
controls.minDistance = 1.2; controls.maxDistance = 8;
scene.add(new THREE.HemisphereLight(0xffffff, dark ? 0x202024 : 0xb8b4ae, dark ? .9 : 1.2));
const sun = new THREE.DirectionalLight(0xfff6ec, dark ? 2 : 2.6);
sun.position.set(1.8, 4.5, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.radius = 6;
sun.shadow.bias = -.0004;
sun.shadow.normalBias = .02;
Object.assign(sun.shadow.camera, { left: -1.8, right: 1.8, top: 1.8, bottom: -1.8, near: .5, far: 10 });
scene.add(sun, sun.target);
const rim = new THREE.DirectionalLight(0xdfe8ff, dark ? 1.1 : .9);
rim.position.set(-2.5, 2.2, -3);
scene.add(rim);
const floorSolid = new THREE.MeshStandardMaterial({ color: bg.clone().offsetHSL(0, 0, dark ? .02 : -.03), roughness: .95 });
const floorSketch = new THREE.ShadowMaterial({ color: col("--text"), opacity: dark ? .25 : .09 }); // only a pencil-soft shadow on paper
const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), floorSolid);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
// training mat (visual only, 4 mm)
let trainingMat, matSolid;
{
  const shape = new THREE.Shape(), w = .32, l = .95, r = .05;
  shape.moveTo(-l + r, -w); shape.lineTo(l - r, -w); shape.quadraticCurveTo(l, -w, l, -w + r); shape.lineTo(l, w - r); shape.quadraticCurveTo(l, w, l - r, w);
  shape.lineTo(-l + r, w); shape.quadraticCurveTo(-l, w, -l, w - r); shape.lineTo(-l, -w + r); shape.quadraticCurveTo(-l, -w, -l + r, -w);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: .004, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  matSolid = new THREE.MeshStandardMaterial({ color: dark ? 0x2b2b30 : 0xd2cdc6, roughness: .9 });
  trainingMat = new THREE.Mesh(geo, matSolid);
  trainingMat.position.set(-.1, 0, 0);
  trainingMat.receiveShadow = true;
  scene.add(trainingMat);
}

const skin = dark ? new THREE.Color("#8a8580") : new THREE.Color("#e6e0d8");
const palette = {
  skin, sheen: new THREE.Color(dark ? "#bdb6ae" : "#ffffff"), muscleIdle: skin.clone().offsetHSL(0, .01, -.012), // idle muscles only shape the body
  m1: col("--muscle"), m2: col("--muscle-2").lerp(col("--muscle"), dark ? .35 : .15),
  kb: col("--kb"), strap: col("--strap"), ring: col("--ring"), band: col("--band"),
  paper: col("--card"), ink: col("--text"),
};
const body = buildBody(scene, PARTS, S, palette);
const meshes = body.groups;
const props = buildProps(scene, S, palette);
const matSketch = new THREE.MeshBasicMaterial({ color: palette.paper });
outline(trainingMat, inkMaterial(palette.ink, 1.4));

/* style: "sketch" = paper fills with hand-drawn ink outlines, "solid" = lit sculpture */
function setStyle(style) {
  const sk = style === "sketch";
  body.setStyle(style);
  props.setStyle(style);
  scene.background = sk ? palette.paper : bg;
  scene.fog = sk ? null : new THREE.Fog(bg, 5, 11);
  floor.material = sk ? floorSketch : floorSolid;
  trainingMat.material = sk ? matSketch : matSolid;
  trainingMat.userData.outline.visible = sk;
  renderer.toneMapping = sk ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
  document.querySelectorAll("#style button").forEach(b => b.classList.toggle("on", b.dataset.style === style));
  try { localStorage.setItem("lab3d-style", style); } catch (e) { /* private mode */ }
}

// target skeleton ("where the muscles are pulling to")
const ghostGeo = new THREE.BufferGeometry();
ghostGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(PARTS.length * 6), 3));
const ghost = new THREE.LineSegments(ghostGeo, new THREE.LineBasicMaterial({ color: col("--muscle-ink"), transparent: true, opacity: .7, depthTest: false }));
ghost.renderOrder = 2;
scene.add(ghost);

function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  ink.resize(camera.fov, h);
}
new ResizeObserver(resize).observe(stage);

/* ---------- physics ---------- */
const status = document.getElementById("status");
status.textContent = "Loading physics…";
const Jolt = await initJolt();
const world = createWorld(Jolt);
const rig = new Rig(world, 0);

/* ---------- controls ---------- */
const ui = {
  ex: document.getElementById("ex"), strength: document.getElementById("strength"), assist: document.getElementById("assist"),
  speed: document.getElementById("speed"), ghost: document.getElementById("ghost"), drop: document.getElementById("drop"), reset: document.getElementById("reset"),
};
const out = id => document.getElementById(id);
ui.ex.innerHTML = EX.filter(e => e.a).map(e => `<option value="${e.id}">${e.name}</option>`).join("");
const wanted = new URLSearchParams(location.search).get("ex");
if (wanted && EXM[wanted]) ui.ex.value = wanted;

let ex = null, simT = 0, fig2d = null;
const fig2dHost = document.getElementById("fig2d");
const currentStyle = () => document.querySelector("#style button.on")?.dataset.style || "sketch";
function selectEx() {
  ex = EXM[ui.ex.value];
  simT = 0;
  body.highlight(ex.prim, ex.sec);
  props.set(ex.a.props);
  props.setStyle(currentStyle());
  if (fig2d) fig2d.set(ex); else fig2d = new FigureSVG(fig2dHost, ex, { clock: () => simT });
  out("view").textContent = isFront(ex.a) ? "front view" : "side view";
  history.replaceState(null, "", "?ex=" + ex.id);
  rig.reset(ex, simT, props.kbs);
}
const applyStrength = () => { rig.setStrength(+ui.strength.value); out("strength-v").textContent = ui.strength.value + " N·m"; };
const applyAssist = () => { rig.assistK = +ui.assist.value / 100; out("assist-v").textContent = ui.assist.value + " %"; };
ui.ex.addEventListener("change", selectEx);
ui.strength.addEventListener("input", applyStrength);
ui.assist.addEventListener("input", applyAssist);
ui.speed.addEventListener("input", () => out("speed-v").textContent = (+ui.speed.value).toFixed(2) + "×");
ui.ghost.addEventListener("change", () => ghost.visible = ui.ghost.checked);
ui.drop.addEventListener("click", () => { ui.strength.value = 0; ui.assist.value = 0; applyStrength(); applyAssist(); });
ui.reset.addEventListener("click", () => { ui.strength.value = 260; ui.assist.value = 100; applyStrength(); applyAssist(); rig.reset(ex, simT, props.kbs); });
ghost.visible = ui.ghost.checked;
window.lab = { rig, target, getEx: () => ex, getT: () => simT, body, Jolt, PARTS, camera, controls, ui }; // for poking at it from the console

/* ---------- live body points for props ---------- */
const POINT = { hand: ["fa", [0, -15.4, 0]], elb: ["fa", [0, 0, 0]], sho: ["ua", [0, 0, 0]], hip: ["th", [0, 0, 0]], knee: ["sh", [0, 0, 0]],
  foot: ["ft", [0, 0, 0]], ball: ["ft", [0, -1.6, -6.5]], toe: ["ft", [0, -1.6, -9]], head: ["head", [0, 10.6, 0]] };
function livePoint(name) {
  if (Array.isArray(name)) return new THREE.Vector3(name[0] * S, -name[1] * S, 0);
  const [kind, local] = POINT[name.slice(0, -1)] || POINT.hand;
  const i = idx(kind === "head" ? "head" : kind + sideOf(name.slice(-1), isFront(ex.a)));
  return meshes[i].children[0].localToWorld(new THREE.Vector3(...local));
}

/* ---------- loop ---------- */
let acc = 0, last = performance.now();
const gp = ghostGeo.attributes.position;
function step() {
  simT += DT * +ui.speed.value;
  rig.drive(simT);
  world.step();
  rig.sense();
}
function render() {
  for (let i = 0; i < PARTS.length; i++) rig.copyPart(i, meshes[i]);
  props.kbs.forEach((k, n) => rig.copyKettlebell(n, k.g));
  if (ghost.visible && rig.prevT) {
    PARTS.forEach((pt, i) => {
      const T = rig.prevT, a = T[i].p, b = pt.a.clone().multiplyScalar(pt.len * S).applyQuaternion(T[i].q).add(a);
      gp.setXYZ(i * 2, a.x, a.y, a.z); gp.setXYZ(i * 2 + 1, b.x, b.y, b.z);
    });
    gp.needsUpdate = true;
  }
  body.flex(m => rig.effortOf(m));
  props.update(livePoint);
  ink.tick(performance.now() / 1000);
  // shadow light and camera follow the pelvis gently
  const pel = meshes[0].position;
  controls.target.lerp(new THREE.Vector3(pel.x * .6, Math.max(.45, Math.min(1, pel.y)), pel.z * .6), .03);
  sun.target.position.set(pel.x, 0, pel.z);
  sun.position.set(pel.x + 1.8, 4.5, pel.z + 2.6);
  controls.update();
  renderer.render(scene, camera);
}
function frame(now) {
  acc = Math.min(acc + (now - last) / 1000, 0.1);
  last = now;
  while (acc >= DT) { step(); acc -= DT; }
  render();
  requestAnimationFrame(frame);
}

document.querySelectorAll("#style button").forEach(b => b.addEventListener("click", () => setStyle(b.dataset.style)));
let savedStyle = "sketch";
try { savedStyle = localStorage.getItem("lab3d-style") || "sketch"; } catch (e) { /* private mode */ }
selectEx();
setStyle(savedStyle);
applyStrength();
resize();
status.textContent = "";
requestAnimationFrame(frame);
