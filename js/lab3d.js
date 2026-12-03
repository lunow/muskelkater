/* Muskelkater – 3D lab (experiment)
   A Jolt Physics ragdoll whose joints are driven by constraint motors ("muscles") toward the poses of the
   existing 2D figure engine (sample() + pose() from figure.js). Gravity, inertia and floor contact come from
   the physics; a "balance assist" spring on pelvis and chest stands in for the balance control a real
   person has, because a motor-only ragdoll falls over.

   Coordinates: the 2D engine works in figure units (body height about 86) with J = [x, -y] in the drawing
   plane and D = the third coordinate. World = (J.x, -J.y, D) * S, Y up, camera on +Z sees the 2D view.
   Side view: near limbs (N) are the right side. Front view: the figure faces the viewer, so N is the left. */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import initJolt from "jolt";
import { buildBody, buildProps, ink, inkMaterial, outline, KB } from "./lab3d-body.js?v=20";

const S = 0.02;          // figure unit -> metres (86 units ≈ 1.72 m)
const BODY_MASS = 70;    // kg
const DT = 1 / 60;

/* ---------- ragdoll layout ----------
   Every body's origin sits at its proximal joint. In the bind pose all body rotations are identity and each
   segment points along `a`. A swing-twist limit is symmetric around the bind direction, so `a` is the
   middle of the joint's real range: the knee rests at 70° flexion and ±75° gives −5°…145°.
   The opposite of a range centre is never reached, so swinging from `a` has no singularity.
   lim: [flexion half range, sideways half range, twist half range] in degrees; flexion turns about the
   body's lateral axis (X). Pyramid limits each axis on its own; the shoulder uses a wide cone. */
const n3 = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const X = n3(1, 0, 0), UP = n3(0, 1, 0), DOWN = n3(0, -1, 0);
const rotX = (v, deg) => v.clone().applyAxisAngle(X, deg / DEG);   // + turns a downward vector forward (-Z)
const TH = rotX(DOWN, 50);   // hip:   -25° extension … 125° flexion
const SH = rotX(TH, -70);    // knee:  -5° … 145° flexion (shin swings back)
const FT = rotX(SH, 75);     // ankle: foot 75° to the shin = 15° plantar, range 20° dorsi … 50° plantar
const UA = rotX(DOWN, 45);   // shoulder: wide cone around forward-down
const FA = rotX(UA, 70);     // elbow: -5° … 145° flexion (forearm swings forward)
const PL = 13, CL = 13;      // pelvis and chest segment lengths (half of LEN.torso)
const PARTS = [
  { id: "pelvis", parent: -1, off: [0, 0, 0], a: UP, len: PL, r: 6.2, m: .142, seg: "torso", tq: 1 },
  { id: "chest", parent: 0, a: UP, len: CL, r: 7, m: .355, seg: "torso", tq: 1, lim: [40, 30, 35] },
  { id: "head", parent: 1, a: UP, len: LEN.neck, r: 6, m: .081, seg: "head", tq: .25, lim: [55, 40, 70], dir: ["sho", "head"] },
  { id: "uaR", parent: 1, off: [LEN.sw, CL, 0], a: UA, len: LEN.ua, r: 2.8, m: .028, seg: "ua", tq: .45, cone: [140, 140, 80], dir: ["sho", "elb", "R"], bend: 1 },
  { id: "faR", parent: 3, a: FA, len: LEN.fa, r: 2.2, plen: 16.5, m: .022, seg: "fa", tq: .25, lim: [75, 6, 80], dir: ["elb", "hand", "R"] },
  { id: "uaL", parent: 1, off: [-LEN.sw, CL, 0], a: UA, len: LEN.ua, r: 2.8, m: .028, seg: "ua", tq: .45, cone: [140, 140, 80], dir: ["sho", "elb", "L"], bend: 1 },
  { id: "faL", parent: 5, a: FA, len: LEN.fa, r: 2.2, plen: 16.5, m: .022, seg: "fa", tq: .25, lim: [75, 6, 80], dir: ["elb", "hand", "L"] },
  { id: "thR", parent: 0, off: [LEN.hw, 0, 0], a: TH, len: LEN.th, r: 4.4, m: .1, seg: "th", tq: 1, lim: [75, 50, 40], dir: ["hip", "knee", "R"], bend: -1 },
  { id: "shR", parent: 7, a: SH, len: LEN.sh, r: 3, m: .0465, seg: "sh", tq: .8, lim: [75, 6, 20], dir: ["knee", "foot", "R"] },
  { id: "ftR", parent: 8, a: FT, len: LEN.foot, r: 1.6, m: .0145, seg: "ft", tq: .4, lim: [35, 20, 15], foot: true, dir: ["foot", "toe", "R"] },
  { id: "thL", parent: 0, off: [-LEN.hw, 0, 0], a: TH, len: LEN.th, r: 4.4, m: .1, seg: "th", tq: 1, lim: [75, 50, 40], dir: ["hip", "knee", "L"], bend: -1 },
  { id: "shL", parent: 10, a: SH, len: LEN.sh, r: 3, m: .0465, seg: "sh", tq: .8, lim: [75, 6, 20], dir: ["knee", "foot", "L"] },
  { id: "ftL", parent: 11, a: FT, len: LEN.foot, r: 1.6, m: .0145, seg: "ft", tq: .4, lim: [35, 20, 15], foot: true, dir: ["foot", "toe", "L"] },
];
for (const p of PARTS) {
  // children without an explicit offset sit at the far end of their parent
  if (!p.off) { const pa = PARTS[p.parent]; p.off = pa.a.clone().multiplyScalar(pa.len).toArray(); }
  p.offV = new THREE.Vector3(...p.off).multiplyScalar(S);
  p.bindQ = new THREE.Quaternion().setFromUnitVectors(p.foot ? n3(0, 0, -1) : UP, p.a); // canonical shape frame -> bind
}

/* ---------- target pose from the 2D engine ---------- */
const _m = new THREE.Matrix4();
function frameQuat(right, up) {
  const x = right.clone().normalize();
  const y = up.clone().addScaledVector(x, -up.dot(x)).normalize();
  const z = new THREE.Vector3().crossVectors(x, y);
  return new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(x, y, z));
}
function swing(parentQ, a, dirWorld) {
  const local = dirWorld.clone().normalize().applyQuaternion(parentQ.clone().invert());
  return parentQ.clone().multiply(new THREE.Quaternion().setFromUnitVectors(a, local));
}
// rotation that maps body-local (X, a) onto world (lateral, dir)
function alignQuat(a, dir, lateral) {
  const d = dir.clone().normalize(), l = lateral.clone().addScaledVector(d, -lateral.dot(d)).normalize();
  const W = new THREE.Matrix4().makeBasis(l, d, new THREE.Vector3().crossVectors(l, d));
  const L = new THREE.Matrix4().makeBasis(X, a, new THREE.Vector3().crossVectors(X, a));
  return new THREE.Quaternion().setFromRotationMatrix(W.multiply(L.transpose()));
}
const smoothstep = (e0, e1, x) => { const u = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return u * u * (3 - 2 * u); };

/* World transforms (pos, quat) for every part at animation time t. */
function target(anim, t) {
  const pz = pose(anim, sample(anim, t)), front = pz.front;
  const P = {};
  for (const k in pz.J) P[k] = new THREE.Vector3(pz.J[k][0] * S, -pz.J[k][1] * S, (pz.D[k] ?? 0) * S);
  const side = (k, s) => P[k + (s === "R" ? (front ? "F" : "N") : (front ? "N" : "F"))];
  const seg = pt => { const [from, to, s] = pt.dir; return (s ? side(to, s) : P[to]).clone().sub(s ? side(from, s) : P[from]); };
  const out = [];
  out[0] = { q: frameQuat(side("hip", "R").clone().sub(side("hip", "L")), P.spc.clone().sub(P.hip)) };
  out[1] = { q: frameQuat(side("sho", "R").clone().sub(side("sho", "L")), P.sho.clone().sub(P.spc)) };
  for (let i = 2; i < PARTS.length; i++) {
    const pt = PARTS[i];
    let d = seg(pt);
    if (pt.foot && front) { d.x = 0; if (d.lengthSq() < 1e-8) d.set(0, 0, 1); } // front view: toes point at the viewer
    let q = swing(out[pt.parent].q, pt.a, d);
    if (pt.bend) {
      // upper arm / thigh twist: the elbow or knee hinge axis is the normal of the bend plane
      const d2 = seg(PARTS[i + 1]), n = new THREE.Vector3().crossVectors(d, d2).multiplyScalar(pt.bend);
      const w = smoothstep(.12, .4, n.length() / (d.length() * d2.length())); // sine of the bend angle
      if (w > 0) q.slerp(alignQuat(pt.a, d, n), w);
    }
    out[i] = { q };
  }
  // forward kinematics with the ragdoll's fixed segment offsets
  out[0].p = P.hip.clone();
  for (let i = 1; i < PARTS.length; i++) {
    const pa = out[PARTS[i].parent];
    out[i].p = PARTS[i].offV.clone().applyQuaternion(pa.q).add(pa.p);
  }
  return out;
}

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
const FOOT_C = new THREE.Vector3(0, -0.8 * S, -3.2 * S); // foot collision box centre in the anatomical foot frame (toes -Z, sole -Y)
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

/* ---------- Jolt world ---------- */
const status = document.getElementById("status");
status.textContent = "Loading physics…";
const Jolt = await initJolt();
const L_STATIC = 0, L_MOVING = 1, L_ANCHOR = 2; // anchors: invisible kinematic grips that touch nothing
const settings = new Jolt.JoltSettings();
const objFilter = new Jolt.ObjectLayerPairFilterTable(3);
objFilter.EnableCollision(L_STATIC, L_MOVING);
objFilter.EnableCollision(L_MOVING, L_MOVING); // self-collision, filtered per body pair below
const bpi = new Jolt.BroadPhaseLayerInterfaceTable(3, 2);
bpi.MapObjectToBroadPhaseLayer(L_STATIC, new Jolt.BroadPhaseLayer(0));
bpi.MapObjectToBroadPhaseLayer(L_MOVING, new Jolt.BroadPhaseLayer(1));
bpi.MapObjectToBroadPhaseLayer(L_ANCHOR, new Jolt.BroadPhaseLayer(1));
settings.mObjectLayerPairFilter = objFilter;
settings.mBroadPhaseLayerInterface = bpi;
settings.mObjectVsBroadPhaseLayerFilter = new Jolt.ObjectVsBroadPhaseLayerFilterTable(bpi, 2, objFilter, 3);
const jolt = new Jolt.JoltInterface(settings);
const physics = jolt.GetPhysicsSystem();
const bodies = physics.GetBodyInterface();
const J3 = (v) => new Jolt.Vec3(v.x, v.y, v.z);
const JQ = (q) => new Jolt.Quat(q.x, q.y, q.z, q.w);

{
  const fs = new Jolt.BodyCreationSettings(new Jolt.BoxShapeSettings(new Jolt.Vec3(20, .5, 20)).Create().Get(), new Jolt.RVec3(0, -.5, 0), Jolt.Quat.prototype.sIdentity(), Jolt.EMotionType_Static, L_STATIC);
  fs.mFriction = 1;
  bodies.CreateAndAddBody(fs, Jolt.EActivation_DontActivate);
}

// ragdoll settings in the bind pose (identity rotations, pelvis 1.2 m up)
const bindPos = [];
PARTS.forEach((pt, i) => { bindPos[i] = pt.parent < 0 ? new THREE.Vector3(0, 1.2, 0) : bindPos[pt.parent].clone().add(pt.offV); });
const skeleton = new Jolt.Skeleton();
for (const pt of PARTS) skeleton.AddJoint(new Jolt.JPHString(pt.id, pt.id.length), pt.parent);
skeleton.CalculateParentJointIndices();
// body pairs that never collide: neighbours in the chain (they overlap at the joint by design)
const groupFilter = new Jolt.GroupFilterTable(PARTS.length);
const NO_HIT = [["pelvis", "chest"], ["chest", "head"], ["chest", "uaR"], ["chest", "uaL"], ["uaR", "faR"], ["uaL", "faL"], ["pelvis", "thR"], ["pelvis", "thL"],
  ["thR", "shR"], ["thL", "shL"], ["shR", "ftR"], ["shL", "ftL"], ["head", "uaR"], ["head", "uaL"], ["pelvis", "uaR"], ["pelvis", "uaL"]];
const idx = id => PARTS.findIndex(p => p.id === id);
for (const [a, b] of NO_HIT) groupFilter.DisableCollision(idx(a), idx(b));
const rs = new Jolt.RagdollSettings();
rs.mSkeleton = skeleton;
rs.mParts.resize(PARTS.length);
PARTS.forEach((pt, i) => {
  const part = rs.mParts.at(i);
  let shape;
  const box = (c, h, cr) => new Jolt.RotatedTranslatedShapeSettings(new Jolt.Vec3(...c.map(x => x * S)), Jolt.Quat.prototype.sIdentity(), new Jolt.BoxShapeSettings(new Jolt.Vec3(...h.map(x => x * S)), cr * S));
  if (pt.id === "pelvis") shape = box([0, 3.2, 0], [7.4, 7.2, 5.3], 3);
  else if (pt.id === "chest") shape = box([0, 7.4, 0], [7.4, 7.2, 5.2], 3);
  else if (pt.foot) shape = new Jolt.RotatedTranslatedShapeSettings(J3(FOOT_C.clone().applyQuaternion(pt.bindQ)), JQ(pt.bindQ), new Jolt.BoxShapeSettings(new Jolt.Vec3(1.8 * S, 1.2 * S, 5.8 * S), .3 * S));
  else if (pt.seg === "head") shape = new Jolt.RotatedTranslatedShapeSettings(new Jolt.Vec3(0, pt.len * S, 0), Jolt.Quat.prototype.sIdentity(), new Jolt.SphereShapeSettings(pt.r * S));
  else {
    const L = pt.plen || pt.len; // the forearm shape runs on through the hand
    shape = new Jolt.RotatedTranslatedShapeSettings(J3(pt.a.clone().multiplyScalar(L * S / 2)), JQ(new THREE.Quaternion().setFromUnitVectors(UP, pt.a)), new Jolt.CapsuleShapeSettings(L / 2 * S, pt.r * S));
  }
  part.SetShapeSettings(shape);
  part.mCollisionGroup = new Jolt.CollisionGroup(groupFilter, 0, i);
  part.mPosition = new Jolt.RVec3(bindPos[i].x, bindPos[i].y, bindPos[i].z);
  part.mRotation = Jolt.Quat.prototype.sIdentity();
  part.mMotionType = Jolt.EMotionType_Dynamic;
  part.mObjectLayer = L_MOVING;
  part.mFriction = .9;
  part.mAngularDamping = .4;
  part.mAllowSleeping = false;
  part.mOverrideMassProperties = Jolt.EOverrideMassProperties_CalculateInertia;
  const mp = new Jolt.MassProperties();
  mp.mMass = pt.m * BODY_MASS;
  part.mMassPropertiesOverride = mp;
  if (pt.parent >= 0) {
    const c = new Jolt.SwingTwistConstraintSettings();
    c.mSpace = Jolt.EConstraintSpace_WorldSpace;
    const at = bindPos[i];
    c.mPosition1 = new Jolt.RVec3(at.x, at.y, at.z);
    c.mPosition2 = new Jolt.RVec3(at.x, at.y, at.z);
    // twist axis along the segment, plane axis = lateral X. Jolt's normal half cone limits swinging the
    // twist axis out of the twist/plane plane, i.e. turning about the plane axis: that is flexion here.
    c.mTwistAxis1 = c.mTwistAxis2 = J3(pt.a);
    c.mPlaneAxis1 = c.mPlaneAxis2 = J3(X);
    const [flex, sideways, twist] = (pt.lim || pt.cone).map(d => d / DEG);
    c.mSwingType = pt.lim ? Jolt.ESwingType_Pyramid : Jolt.ESwingType_Cone;
    c.mNormalHalfConeAngle = flex;
    c.mPlaneHalfConeAngle = sideways;
    c.mTwistMinAngle = -twist;
    c.mTwistMaxAngle = twist;
    const ms = new Jolt.MotorSettings();
    const sp = new Jolt.SpringSettings(); sp.mFrequency = 12; sp.mDamping = 1; ms.mSpringSettings = sp;
    c.mSwingMotorSettings = ms;
    c.mTwistMotorSettings = ms;
    part.mToParent = c;
  }
});
rs.Stabilize();
rs.CalculateBodyIndexToConstraintIndex();
rs.CalculateConstraintIndexToBodyIdxPair();
const ragdoll = rs.CreateRagdoll(0, 0, physics);
ragdoll.AddToPhysicsSystem(Jolt.EActivation_Activate);
const ids = ragdoll.GetBodyIDs();
const constraints = [];
for (let i = 0; i < ragdoll.GetConstraintCount(); i++) constraints.push(Jolt.castObject(ragdoll.GetConstraint(i), Jolt.SwingTwistConstraint));
const childOfConstraint = constraints.map((_, i) => i + 1); // parts 1..n each own the constraint to their parent, in order

/* grip: on ring exercises each hand is pinned (ball joint) to an invisible kinematic anchor that the
   animation moves; the solver handles it implicitly, so the hands carry the body like a real grip */
const HAND = 15.4 * S;
const grips = ["R", "L"].map(s => {
  const i = PARTS.findIndex(p => p.id === "fa" + s), at = bindPos[i].clone().addScaledVector(PARTS[i].a, HAND);
  const bcs = new Jolt.BodyCreationSettings(new Jolt.SphereShapeSettings(.01).Create().Get(), new Jolt.RVec3(at.x, at.y, at.z), Jolt.Quat.prototype.sIdentity(), Jolt.EMotionType_Kinematic, L_ANCHOR);
  // returned BodyIDs live in a shared temporary: copy it before the next call overwrites it
  const anchor = new Jolt.BodyID(bodies.CreateAndAddBody(bcs, Jolt.EActivation_Activate).GetIndexAndSequenceNumber());
  const pc = new Jolt.PointConstraintSettings();
  pc.mSpace = Jolt.EConstraintSpace_WorldSpace;
  pc.mPoint1 = new Jolt.RVec3(at.x, at.y, at.z);
  pc.mPoint2 = new Jolt.RVec3(at.x, at.y, at.z);
  const c = bodies.CreateConstraint(pc, anchor, ragdoll.GetBodyID(i));
  physics.AddConstraint(c);
  c.SetEnabled(false);
  return { s, i, anchor, c, on: false };
});
const gripPos = new Jolt.RVec3();
const handTarget = (T, i) => PARTS[i].a.clone().multiplyScalar(HAND).applyQuaternion(T[i].q).add(T[i].p);
function gripSides() {
  const rings = ex.a.props && ex.a.props.rings, front = ex.a.v === "f" || ex.a.solve === "stance";
  return new Set(rings ? rings.at.map(at => at.slice(-1) === "N" ? (front ? "L" : "R") : (front ? "R" : "L")) : []);
}
// teleport = true on reset: put the anchor straight onto the hand target
function grip(T, teleport) {
  const want = +ui.strength.value > 0 ? gripSides() : new Set(); // a limp body lets go
  for (const g of grips) {
    const on = want.has(g.s), p = handTarget(T, g.i);
    gripPos.Set(p.x, p.y, p.z);
    if (teleport || (on && !g.on)) bodies.SetPositionAndRotation(g.anchor, gripPos, Jolt.Quat.prototype.sIdentity(), Jolt.EActivation_Activate);
    else if (on) bodies.MoveKinematic(g.anchor, gripPos, Jolt.Quat.prototype.sIdentity(), DT);
    if (on !== g.on) { g.c.SetEnabled(on); g.on = on; }
  }
}

/* kettlebells: real 8 kg bodies on a ball joint at the hand (or resting on the hips), colliding with the
   figure, so they hang under gravity, swing with momentum and rest on the forearm instead of passing
   through the body */
const KB_MASS = 8;
let kbBodies = [];
function clearKettlebells() {
  for (const k of kbBodies) { physics.RemoveConstraint(k.c); bodies.RemoveBody(k.id); bodies.DestroyBody(k.id); }
  kbBodies = [];
}
function spawnKettlebells(T) {
  clearKettlebells();
  const front = ex.a.v === "f" || ex.a.solve === "stance";
  for (const vis of props.kbs) {
    let i, attach, centre, up, localAttach;
    if (vis.j === "hip") { // resting on the front of the pelvis (hip thrust): bell bottom on the hips
      i = 0;
      const n = new THREE.Vector3(0, 0, -1).applyQuaternion(T[0].q);
      attach = new THREE.Vector3(0, 3 * S, -6 * S).applyQuaternion(T[0].q).add(T[0].p);
      centre = attach.clone().addScaledVector(n, KB.r * S);
      up = n; localAttach = new THREE.Vector3(0, -KB.r * S, 0);
    } else { // held: bell continues along the forearm from the grip, so it starts clear of the body
      const sd = vis.j.slice(-1) === "N" ? (front ? "L" : "R") : (front ? "R" : "L");
      i = idx("fa" + sd);
      const d = PARTS[i].a.clone().applyQuaternion(T[i].q);
      attach = handTarget(T, i);
      centre = attach.clone().addScaledVector(d, KB.grip * S);
      up = d.clone().negate(); localAttach = new THREE.Vector3(0, KB.grip * S, 0);
    }
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
    const bcs = new Jolt.BodyCreationSettings(new Jolt.SphereShapeSettings(KB.r * S).Create().Get(), new Jolt.RVec3(centre.x, centre.y, centre.z), JQ(q), Jolt.EMotionType_Dynamic, L_MOVING);
    bcs.mOverrideMassProperties = Jolt.EOverrideMassProperties_CalculateInertia;
    const mp = new Jolt.MassProperties(); mp.mMass = KB_MASS; bcs.mMassPropertiesOverride = mp;
    bcs.mFriction = .6; bcs.mAngularDamping = .3; bcs.mLinearDamping = .1;
    const id = new Jolt.BodyID(bodies.CreateAndAddBody(bcs, Jolt.EActivation_Activate).GetIndexAndSequenceNumber());
    let cs;
    if (vis.j === "hip") { // resting: a free pivot, the pelvis surface holds it
      cs = new Jolt.PointConstraintSettings();
      cs.mPoint1 = new Jolt.RVec3(attach.x, attach.y, attach.z);
      cs.mPoint2 = new Jolt.RVec3(attach.x, attach.y, attach.z);
    } else { // held: the wrist lets the bell swing up to 100° off the forearm line, so it never flips over the hand
      cs = new Jolt.SwingTwistConstraintSettings();
      const d = up.clone().negate(), perp = new THREE.Vector3().crossVectors(d, Math.abs(d.y) < .9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize();
      cs.mPosition1 = new Jolt.RVec3(attach.x, attach.y, attach.z);
      cs.mPosition2 = new Jolt.RVec3(attach.x, attach.y, attach.z);
      cs.mTwistAxis1 = J3(d); cs.mTwistAxis2 = J3(d);
      cs.mPlaneAxis1 = J3(perp); cs.mPlaneAxis2 = J3(perp);
      cs.mNormalHalfConeAngle = cs.mPlaneHalfConeAngle = 100 / DEG;
      cs.mTwistMinAngle = -Math.PI * .9; cs.mTwistMaxAngle = Math.PI * .9;
    }
    cs.mSpace = Jolt.EConstraintSpace_WorldSpace;
    const c = bodies.CreateConstraint(cs, ragdoll.GetBodyID(i), id);
    physics.AddConstraint(c);
    kbBodies.push({ id, c, vis });
  }
}
function syncKettlebells() {
  for (const k of kbBodies) {
    const p = bodies.GetPosition(k.id), q = bodies.GetRotation(k.id);
    k.vis.g.position.set(p.GetX(), p.GetY(), p.GetZ());
    k.vis.g.quaternion.set(q.GetX(), q.GetY(), q.GetZ(), q.GetW());
  }
}

// two poses: the motors get the previous and current target, so they also match the target velocity
const mkPose = () => { const p = new Jolt.SkeletonPose(); p.SetSkeleton(skeleton); p.SetRootOffset(new Jolt.RVec3(0, 0, 0)); return p; };
let jpose = mkPose(), jposePrev = mkPose();
const tV = new Jolt.Vec3(), tQ = new Jolt.Quat();
function writePose(T) { writePoseInto(jpose, T); }
function writePoseInto(jpose, T) {
  for (let i = 0; i < PARTS.length; i++) {
    const pi = PARTS[i].parent, st = jpose.GetJoint(i);
    let p = T[i].p, q = T[i].q;
    if (pi >= 0) {
      const inv = T[pi].q.clone().invert();
      p = p.clone().sub(T[pi].p).applyQuaternion(inv);
      q = inv.multiply(q);
    }
    tV.Set(p.x, p.y, p.z); tQ.Set(q.x, q.y, q.z, q.w);
    st.mTranslation = tV; st.mRotation = tQ;
  }
  jpose.CalculateJointMatrices();
}

/* ---------- controls ---------- */
const ui = {
  ex: document.getElementById("ex"), strength: document.getElementById("strength"), assist: document.getElementById("assist"),
  speed: document.getElementById("speed"), ghost: document.getElementById("ghost"), drop: document.getElementById("drop"), reset: document.getElementById("reset"),
};
const out = id => document.getElementById(id);
const exList = EX.filter(e => e.a);
ui.ex.innerHTML = exList.map(e => `<option value="${e.id}">${e.name}</option>`).join("");
const wanted = new URLSearchParams(location.search).get("ex");
if (wanted && EXM[wanted]) ui.ex.value = wanted;

let ex = null, simT = 0, fig2d = null;
const fig2dHost = document.getElementById("fig2d");
function applyMotorStrength() {
  const s = +ui.strength.value; // N·m at the strongest joints
  out("strength-v").textContent = s + " N·m";
  constraints.forEach((c, i) => {
    const lim = s * PARTS[childOfConstraint[i]].tq;
    for (const ms of [c.GetSwingMotorSettings(), c.GetTwistMotorSettings()]) { ms.mMinTorqueLimit = -lim; ms.mMaxTorqueLimit = lim; }
  });
}
function colorize() {
  body.highlight(ex.prim, ex.sec);
  props.set(ex.a.props);
  props.setStyle(currentStyle());
}
const currentStyle = () => document.querySelector("#style button.on")?.dataset.style || "sketch";
function resetPose() {
  const T = target(ex.a, simT);
  writePose(T);
  ragdoll.SetPose(jpose);
  writePoseInto(jposePrev, T);
  ragdoll.SetLinearAndAngularVelocity(new Jolt.Vec3(0, 0, 0), new Jolt.Vec3(0, 0, 0));
  ragdoll.ResetWarmStart();
  for (const g of grips) { g.c.SetEnabled(false); g.on = false; }
  grip(T, true);
  spawnKettlebells(T);
  prevT = T;
}
function selectEx() {
  ex = EXM[ui.ex.value];
  simT = 0;
  peak.fill(10);
  colorize();
  if (fig2d) fig2d.set(ex); else fig2d = new FigureSVG(fig2dHost, ex, { clock: () => simT });
  out("view").textContent = ex.a.v === "f" || ex.a.solve === "stance" ? "front view" : "side view";
  history.replaceState(null, "", "?ex=" + ex.id);
  resetPose();
}
ui.ex.addEventListener("change", selectEx);
ui.strength.addEventListener("input", applyMotorStrength);
ui.assist.addEventListener("input", () => out("assist-v").textContent = ui.assist.value + " %");
ui.speed.addEventListener("input", () => out("speed-v").textContent = (+ui.speed.value).toFixed(2) + "×");
ui.ghost.addEventListener("change", () => ghost.visible = ui.ghost.checked);
ui.drop.addEventListener("click", () => {
  ui.strength.value = 0; ui.assist.value = 0;
  ui.strength.dispatchEvent(new Event("input")); ui.assist.dispatchEvent(new Event("input"));
});
ui.reset.addEventListener("click", () => {
  ui.strength.value = 260; ui.assist.value = 100;
  ui.strength.dispatchEvent(new Event("input")); ui.assist.dispatchEvent(new Event("input"));
  resetPose();
});
ghost.visible = ui.ghost.checked;
window.lab = { target, getEx: () => ex, getT: () => simT, body, Jolt, ragdoll, ids, bodies, PARTS, constraints, camera, controls, ui }; // for poking at it from the console

/* ---------- balance assist: PD spring on pelvis and chest toward the target ---------- */
const VERTICAL = .25;
// pelvis and chest hold balance; feet get a light horizontal pull toward where the animation places them
const W0 = 2 * Math.PI * 3, ASSIST = [{ i: 0, I: .7 }, { i: 1, I: 1.8 }, { i: 9, I: 0, m: 6, flat: 1 }, { i: 12, I: 0, m: 6, flat: 1 }];
const fV = new Jolt.Vec3(), tqV = new Jolt.Vec3();
const rotVec = (qa, qb) => { // rotation vector taking qb to qa
  const e = qa.clone().multiply(qb.clone().invert());
  if (e.w < 0) { e.x = -e.x; e.y = -e.y; e.z = -e.z; e.w = -e.w; }
  const s = Math.hypot(e.x, e.y, e.z);
  if (s < 1e-9) return new THREE.Vector3();
  return new THREE.Vector3(e.x, e.y, e.z).multiplyScalar(2 * Math.atan2(s, e.w) / s);
};
function assist(T, Tp, k) {
  if (k <= 0) return;
  for (const { i, I, m: mOver, flat } of ASSIST) {
    const id = ids.at(i), m = mOver || PARTS[i].m * BODY_MASS;
    const p = bodies.GetPosition(id), q = bodies.GetRotation(id), v = bodies.GetLinearVelocity(id), w = bodies.GetAngularVelocity(id);
    const P = new THREE.Vector3(p.GetX(), p.GetY(), p.GetZ()), Q = new THREE.Quaternion(q.GetX(), q.GetY(), q.GetZ(), q.GetW());
    const V = new THREE.Vector3(v.GetX(), v.GetY(), v.GetZ()), Wv = new THREE.Vector3(w.GetX(), w.GetY(), w.GetZ());
    const vT = T[i].p.clone().sub(Tp[i].p).divideScalar(DT), wT = rotVec(T[i].q, Tp[i].q).divideScalar(DT);
    const F = T[i].p.clone().sub(P).multiplyScalar(W0 * W0).add(vT.sub(V).multiplyScalar(2 * W0)).multiplyScalar(m * k);
    F.y *= flat ? 0 : VERTICAL; // balance only: the legs and arms carry the body weight
    const Tq = rotVec(T[i].q, Q).multiplyScalar(W0 * W0).add(wT.sub(Wv).multiplyScalar(2 * W0)).multiplyScalar(I * k);
    fV.Set(F.x, F.y, F.z); tqV.Set(Tq.x, Tq.y, Tq.z);
    bodies.AddForceAndTorque(id, fV, tqV, Jolt.EActivation_Activate);
  }
}

/* ---------- muscle effort: motor torque at the joint each muscle crosses ---------- */
const JOINT_OF = { chest: "ua", shoulders: "ua", rearDelts: "ua", upperBack: "ua", lats: "ua", biceps: "fa", triceps: "fa", forearms: "fa",
  abs: "chest", obliques: "chest", lowerBack: "chest", glutes: "th", adductors: "th", hipFlexors: "th", quads: "sh", hamstrings: "sh", calves: "ft" };
const torque = new Float32Array(PARTS.length);
window.lab.torque = torque;
function readTorques() {
  constraints.forEach((c, i) => {
    const l = c.GetTotalLambdaMotor(), t = Math.hypot(l.GetX(), l.GetY(), l.GetZ()) / DT;
    torque[childOfConstraint[i]] += (t - torque[childOfConstraint[i]]) * .2;
  });
}
const peak = new Float32Array(PARTS.length).fill(10);
function updatePeaks() { for (let i = 0; i < PARTS.length; i++) peak[i] = Math.max(torque[i], peak[i] * .997, 10 * PARTS[i].tq); }
// effort relative to the joint's recent peak: shows when in the movement each muscle works hardest
function effortOf(m) {
  const j = JOINT_OF[m.k];
  const at = s => { const i = idx(j === "chest" ? "chest" : j + s); return (torque[i] / peak[i]) ** 1.5; };
  const e = j === "chest" || m.side === "C" ? (at("R") + at("L")) / 2 : at(m.side);
  return Math.min(1, e);
}

/* ---------- live body points for props ---------- */
const POINT = { hand: ["fa", [0, -15.4, 0]], elb: ["fa", [0, 0, 0]], sho: ["ua", [0, 0, 0]], hip: ["th", [0, 0, 0]], knee: ["sh", [0, 0, 0]],
  foot: ["ft", [0, 0, 0]], ball: ["ft", [0, -1.6, -6.5]], toe: ["ft", [0, -1.6, -9]], head: ["head", [0, 10.6, 0]] };
function livePoint(name) {
  if (Array.isArray(name)) return new THREE.Vector3(name[0] * S, -name[1] * S, 0);
  const s = name.slice(-1), base = name.slice(0, -1), front = ex.a.v === "f" || ex.a.solve === "stance";
  const side = s === "N" ? (front ? "L" : "R") : (front ? "R" : "L");
  const [kind, local] = POINT[base] || POINT.hand;
  const i = idx(kind === "head" ? "head" : kind + side);
  return meshes[i].children[0].localToWorld(new THREE.Vector3(...local));
}

/* ---------- loop ---------- */
let prevT = null, acc = 0, last = performance.now();
const gp = ghostGeo.attributes.position;
function step() {
  simT += DT * +ui.speed.value;
  const T = target(ex.a, simT);
  [jpose, jposePrev] = [jposePrev, jpose];
  writePose(T);
  ragdoll.DriveToPoseUsingMotors(jposePrev, jpose, DT);
  assist(T, prevT, +ui.assist.value / 100);
  grip(T);
  jolt.Step(DT, 1);
  readTorques();
  updatePeaks();
  prevT = T;
}
function render() {
  for (let i = 0; i < PARTS.length; i++) {
    const id = ids.at(i), p = bodies.GetPosition(id), q = bodies.GetRotation(id);
    meshes[i].position.set(p.GetX(), p.GetY(), p.GetZ());
    meshes[i].quaternion.set(q.GetX(), q.GetY(), q.GetZ(), q.GetW());
  }
  if (ghost.visible && prevT) {
    PARTS.forEach((pt, i) => {
      const a = prevT[i].p, b = pt.a.clone().multiplyScalar(pt.len * S).applyQuaternion(prevT[i].q).add(a);
      gp.setXYZ(i * 2, a.x, a.y, a.z); gp.setXYZ(i * 2 + 1, b.x, b.y, b.z);
    });
    gp.needsUpdate = true;
  }
  body.flex(effortOf);
  props.update(livePoint);
  ink.tick(performance.now() / 1000);
  syncKettlebells();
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
applyMotorStrength();
resize();
status.textContent = "";
requestAnimationFrame(frame);
