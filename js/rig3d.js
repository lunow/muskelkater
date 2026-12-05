/* Muskelkater – 3D rig: a Jolt Physics body whose joint motors ("muscles") pull toward the poses of the
   2D figure engine (sample() + pose() from figure.js). Gravity, inertia, joint limits and contact come from
   the physics; a balance assist on pelvis and chest stands in for a person's balance control.
   Several rigs share one physics world, each on its own strip of floor (offset along X), and report their
   transforms relative to their own origin, so every figure renders around (0, 0, 0).

   Coordinates: figure units (body height about 86) map to metres with S. World = (J.x, -J.y, D) * S, Y up.
   Side view: near limbs (N) are the right side. Front view: the figure faces +Z, so N is the left. */
import * as THREE from "three";

export const S = 0.02;          // figure unit -> metres (86 units ≈ 1.72 m)
export const BODY_MASS = 70;    // kg
export const DT = 1 / 60;
export const KB = { r: 4.4, grip: 7.6, mass: 8 }; // kettlebell: bell radius, bell-centre-to-grip (figure units), kg
const RAD = Math.PI / 180;

/* ---------- ragdoll layout ----------
   Every body's origin sits at its proximal joint. In the bind pose all body rotations are identity and each
   segment points along `a`. A swing-twist limit is symmetric around the bind direction, so `a` is the
   middle of the joint's real range: the knee rests at 70° flexion and ±75° gives −5°…145°.
   The opposite of a range centre is never reached, so swinging from `a` has no singularity.
   lim: [flexion half range, sideways half range, twist half range] in degrees; flexion turns about the
   body's lateral axis (X). Pyramid limits each axis on its own; the shoulder uses a wide cone. */
const n3 = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const X = n3(1, 0, 0), UP = n3(0, 1, 0), DOWN = n3(0, -1, 0);
const rotX = (v, deg) => v.clone().applyAxisAngle(X, deg * RAD);   // + turns a downward vector forward (-Z)
const TH = rotX(DOWN, 50);   // hip:   -25° extension … 125° flexion
const SH = rotX(TH, -70);    // knee:  -5° … 145° flexion (shin swings back)
const FT = rotX(SH, 75);     // ankle: foot 75° to the shin = 15° plantar, range 20° dorsi … 50° plantar
const UA = rotX(DOWN, 45);   // shoulder: wide cone around forward-down
const FA = rotX(UA, 70);     // elbow: -5° … 145° flexion (forearm swings forward)
const PL = 13, CL = 13;      // pelvis and chest segment lengths (half of LEN.torso)
export const PARTS = [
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
export const idx = id => PARTS.findIndex(p => p.id === id);
export const isFront = anim => anim.v === "f" || anim.solve === "stance";
// 2D near/far side -> body side
export const sideOf = (ns, front) => ns === "N" ? (front ? "L" : "R") : (front ? "R" : "L");
const HAND = 15.4 * S;
const FOOT_C = new THREE.Vector3(0, -0.8 * S, -3.2 * S); // foot collision box centre in the anatomical foot frame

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

/* World transforms (pos, quat) for every part at animation time t, around the origin. */
export function target(anim, t) {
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

/* ---------- shared physics world ---------- */
export const LAYER = { STATIC: 0, MOVING: 1, ANCHOR: 2 }; // anchors: invisible kinematic grips that touch nothing
export function createWorld(Jolt) {
  const settings = new Jolt.JoltSettings();
  const objFilter = new Jolt.ObjectLayerPairFilterTable(3);
  objFilter.EnableCollision(LAYER.STATIC, LAYER.MOVING);
  objFilter.EnableCollision(LAYER.MOVING, LAYER.MOVING); // self-collision, filtered per body pair
  const bpi = new Jolt.BroadPhaseLayerInterfaceTable(3, 2);
  bpi.MapObjectToBroadPhaseLayer(LAYER.STATIC, new Jolt.BroadPhaseLayer(0));
  bpi.MapObjectToBroadPhaseLayer(LAYER.MOVING, new Jolt.BroadPhaseLayer(1));
  bpi.MapObjectToBroadPhaseLayer(LAYER.ANCHOR, new Jolt.BroadPhaseLayer(1));
  settings.mObjectLayerPairFilter = objFilter;
  settings.mBroadPhaseLayerInterface = bpi;
  settings.mObjectVsBroadPhaseLayerFilter = new Jolt.ObjectVsBroadPhaseLayerFilterTable(bpi, 2, objFilter, 3);
  const jolt = new Jolt.JoltInterface(settings);
  const physics = jolt.GetPhysicsSystem();
  const bodies = physics.GetBodyInterface();
  // one long floor; rigs stand on it 40 m apart
  const fs = new Jolt.BodyCreationSettings(new Jolt.BoxShapeSettings(new Jolt.Vec3(2000, .5, 30)).Create().Get(), new Jolt.RVec3(1980, -.5, 0), Jolt.Quat.prototype.sIdentity(), Jolt.EMotionType_Static, LAYER.STATIC);
  fs.mFriction = 1;
  bodies.CreateAndAddBody(fs, Jolt.EActivation_DontActivate);
  // body pairs that never collide: neighbours in the chain (they overlap at the joint by design)
  const groupFilter = new Jolt.GroupFilterTable(PARTS.length);
  const NO_HIT = [["pelvis", "chest"], ["chest", "head"], ["chest", "uaR"], ["chest", "uaL"], ["uaR", "faR"], ["uaL", "faL"], ["pelvis", "thR"], ["pelvis", "thL"],
    ["thR", "shR"], ["thL", "shL"], ["shR", "ftR"], ["shL", "ftL"], ["head", "uaR"], ["head", "uaL"], ["pelvis", "uaR"], ["pelvis", "uaL"]];
  for (const [a, b] of NO_HIT) groupFilter.DisableCollision(idx(a), idx(b));
  return { Jolt, jolt, physics, bodies, groupFilter, step() { jolt.Step(DT, 1); } };
}

/* ---------- balance assist ---------- */
const VERTICAL = .25;
// pelvis and chest hold balance; feet get a light horizontal pull toward where the animation places them
const W0 = 2 * Math.PI * 3, ASSIST = [{ i: 0, I: .7 }, { i: 1, I: 1.8 }, { i: 9, I: 0, m: 6, flat: 1 }, { i: 12, I: 0, m: 6, flat: 1 }];
const rotVec = (qa, qb) => { // rotation vector taking qb to qa
  const e = qa.clone().multiply(qb.clone().invert());
  if (e.w < 0) { e.x = -e.x; e.y = -e.y; e.z = -e.z; e.w = -e.w; }
  const s = Math.hypot(e.x, e.y, e.z);
  if (s < 1e-9) return new THREE.Vector3();
  return new THREE.Vector3(e.x, e.y, e.z).multiplyScalar(2 * Math.atan2(s, e.w) / s);
};
/* muscle effort: motor torque at the joint each muscle crosses */
const JOINT_OF = { chest: "ua", shoulders: "ua", rearDelts: "ua", upperBack: "ua", lats: "ua", biceps: "fa", triceps: "fa", forearms: "fa",
  abs: "chest", obliques: "chest", lowerBack: "chest", glutes: "th", adductors: "th", hipFlexors: "th", quads: "sh", hamstrings: "sh", calves: "ft" };

/* ---------- one rig ---------- */
export class Rig {
  constructor(world, slot = 0) {
    const { Jolt, physics, bodies } = world;
    this.world = world; this.slot = slot;
    this.off = new THREE.Vector3(slot * 40, 0, 0);
    this.strength = 260; this.assistK = 1;
    const J3 = v => new Jolt.Vec3(v.x, v.y, v.z), JQ = q => new Jolt.Quat(q.x, q.y, q.z, q.w);
    this.J3 = J3; this.JQ = JQ;
    // ragdoll settings in the bind pose (identity rotations, pelvis 1.2 m up)
    const bindPos = [];
    PARTS.forEach((pt, i) => { bindPos[i] = pt.parent < 0 ? new THREE.Vector3(0, 1.2, 0).add(this.off) : bindPos[pt.parent].clone().add(pt.offV); });
    const skeleton = this.skeleton = new Jolt.Skeleton();
    for (const pt of PARTS) skeleton.AddJoint(new Jolt.JPHString(pt.id, pt.id.length), pt.parent);
    skeleton.CalculateParentJointIndices();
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
      part.mCollisionGroup = new Jolt.CollisionGroup(world.groupFilter, slot, i);
      part.mPosition = new Jolt.RVec3(bindPos[i].x, bindPos[i].y, bindPos[i].z);
      part.mRotation = Jolt.Quat.prototype.sIdentity();
      part.mMotionType = Jolt.EMotionType_Dynamic;
      part.mObjectLayer = LAYER.MOVING;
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
        const [flex, sideways, twist] = (pt.lim || pt.cone).map(d => d * RAD);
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
    this.ragdoll = rs.CreateRagdoll(slot, 0, physics);
    this.ragdoll.AddToPhysicsSystem(Jolt.EActivation_Activate);
    this.ids = this.ragdoll.GetBodyIDs();
    this.constraints = [];
    for (let i = 0; i < this.ragdoll.GetConstraintCount(); i++) this.constraints.push(Jolt.castObject(this.ragdoll.GetConstraint(i), Jolt.SwingTwistConstraint));
    // parts 1..n each own the constraint to their parent, in order
    this.childOfConstraint = this.constraints.map((_, i) => i + 1);

    /* grip: on ring exercises each hand is pinned (ball joint) to an invisible kinematic anchor that the
       animation moves; the solver handles it implicitly, so the hands carry the body like a real grip */
    this.grips = ["R", "L"].map(s => {
      const i = idx("fa" + s), at = bindPos[i].clone().addScaledVector(PARTS[i].a, HAND);
      const bcs = new Jolt.BodyCreationSettings(new Jolt.SphereShapeSettings(.01).Create().Get(), new Jolt.RVec3(at.x, at.y, at.z), Jolt.Quat.prototype.sIdentity(), Jolt.EMotionType_Kinematic, LAYER.ANCHOR);
      // returned BodyIDs live in a shared temporary: copy it before the next call overwrites it
      const anchor = new Jolt.BodyID(bodies.CreateAndAddBody(bcs, Jolt.EActivation_Activate).GetIndexAndSequenceNumber());
      const pc = new Jolt.PointConstraintSettings();
      pc.mSpace = Jolt.EConstraintSpace_WorldSpace;
      pc.mPoint1 = new Jolt.RVec3(at.x, at.y, at.z);
      pc.mPoint2 = new Jolt.RVec3(at.x, at.y, at.z);
      const c = bodies.CreateConstraint(pc, anchor, this.ragdoll.GetBodyID(i));
      physics.AddConstraint(c);
      c.SetEnabled(false);
      return { s, i, anchor, c, on: false };
    });

    // two poses: the motors get the previous and current target, so they also match the target velocity
    const mkPose = () => { const p = new Jolt.SkeletonPose(); p.SetSkeleton(skeleton); p.SetRootOffset(new Jolt.RVec3(this.off.x, this.off.y, this.off.z)); return p; };
    this.jpose = mkPose(); this.jposePrev = mkPose();
    this.tV = new Jolt.Vec3(); this.tQ = new Jolt.Quat(); this.rv = new Jolt.RVec3(); this.fV = new Jolt.Vec3(); this.tqV = new Jolt.Vec3();
    this.kbs = [];
    this.torque = new Float32Array(PARTS.length);
    this.peak = new Float32Array(PARTS.length).fill(10);
    this.setStrength(this.strength);
  }

  setStrength(s) { // N·m at the strongest joints
    this.strength = s;
    this.constraints.forEach((c, i) => {
      const lim = s * PARTS[this.childOfConstraint[i]].tq;
      for (const ms of [c.GetSwingMotorSettings(), c.GetTwistMotorSettings()]) { ms.mMinTorqueLimit = -lim; ms.mMaxTorqueLimit = lim; }
    });
  }

  writePose(jp, T) {
    for (let i = 0; i < PARTS.length; i++) {
      const pi = PARTS[i].parent, st = jp.GetJoint(i);
      let p = T[i].p, q = T[i].q;
      if (pi >= 0) {
        const inv = T[pi].q.clone().invert();
        p = p.clone().sub(T[pi].p).applyQuaternion(inv);
        q = inv.multiply(q);
      }
      this.tV.Set(p.x, p.y, p.z); this.tQ.Set(q.x, q.y, q.z, q.w);
      st.mTranslation = this.tV; st.mRotation = this.tQ;
    }
    jp.CalculateJointMatrices();
  }

  /* start an exercise (or jump in time): snap to the pose, reset grips, kettlebells and effort.
     kbs: [{ j: "handN" | "handF" | "hip" }] from the props' kettlebells */
  reset(ex, t, kbs = []) {
    const { Jolt } = this.world;
    this.ex = ex;
    const T = target(ex.a, t);
    this.writePose(this.jpose, T);
    this.ragdoll.SetPose(this.jpose);
    this.writePose(this.jposePrev, T);
    this.ragdoll.SetLinearAndAngularVelocity(new Jolt.Vec3(0, 0, 0), new Jolt.Vec3(0, 0, 0));
    this.ragdoll.ResetWarmStart();
    for (const g of this.grips) { g.c.SetEnabled(false); g.on = false; }
    this.grip(T, true);
    this.spawnKettlebells(T, kbs);
    this.torque.fill(0); this.peak.fill(10);
    this.prevT = T;
  }

  // call once per physics step, before world.step()
  drive(t) {
    const T = target(this.ex.a, t);
    [this.jpose, this.jposePrev] = [this.jposePrev, this.jpose];
    this.writePose(this.jpose, T);
    this.ragdoll.DriveToPoseUsingMotors(this.jposePrev, this.jpose, DT);
    this.assist(T, this.prevT, this.assistK);
    this.grip(T);
    this.prevT = T;
  }
  // call once per physics step, after world.step()
  sense() {
    this.constraints.forEach((c, i) => {
      const l = c.GetTotalLambdaMotor(), t = Math.hypot(l.GetX(), l.GetY(), l.GetZ()) / DT, k = this.childOfConstraint[i];
      this.torque[k] += (t - this.torque[k]) * .2;
    });
    for (let i = 0; i < PARTS.length; i++) this.peak[i] = Math.max(this.torque[i], this.peak[i] * .997, 10 * PARTS[i].tq);
  }
  // effort relative to the joint's recent peak: shows when in the movement each muscle works hardest
  effortOf(m) {
    const j = JOINT_OF[m.k];
    const at = s => { const i = idx(j === "chest" ? "chest" : j + s); return (this.torque[i] / this.peak[i]) ** 1.5; };
    return Math.min(1, j === "chest" || m.side === "C" ? (at("R") + at("L")) / 2 : at(m.side));
  }

  assist(T, Tp, k) {
    if (k <= 0) return;
    const { Jolt, bodies } = this.world;
    for (const { i, I, m: mOver, flat } of ASSIST) {
      const id = this.ids.at(i), m = mOver || PARTS[i].m * BODY_MASS;
      const p = bodies.GetPosition(id), q = bodies.GetRotation(id), v = bodies.GetLinearVelocity(id), w = bodies.GetAngularVelocity(id);
      const P = new THREE.Vector3(p.GetX(), p.GetY(), p.GetZ()).sub(this.off), Q = new THREE.Quaternion(q.GetX(), q.GetY(), q.GetZ(), q.GetW());
      const V = new THREE.Vector3(v.GetX(), v.GetY(), v.GetZ()), Wv = new THREE.Vector3(w.GetX(), w.GetY(), w.GetZ());
      const vT = T[i].p.clone().sub(Tp[i].p).divideScalar(DT), wT = rotVec(T[i].q, Tp[i].q).divideScalar(DT);
      const F = T[i].p.clone().sub(P).multiplyScalar(W0 * W0).add(vT.sub(V).multiplyScalar(2 * W0)).multiplyScalar(m * k);
      F.y *= flat ? 0 : VERTICAL; // balance only: the legs and arms carry the body weight
      const Tq = rotVec(T[i].q, Q).multiplyScalar(W0 * W0).add(wT.sub(Wv).multiplyScalar(2 * W0)).multiplyScalar(I * k);
      this.fV.Set(F.x, F.y, F.z); this.tqV.Set(Tq.x, Tq.y, Tq.z);
      bodies.AddForceAndTorque(id, this.fV, this.tqV, Jolt.EActivation_Activate);
    }
  }

  handTarget(T, i) { return PARTS[i].a.clone().multiplyScalar(HAND).applyQuaternion(T[i].q).add(T[i].p); }
  // teleport = true on reset: put the anchor straight onto the hand target
  grip(T, teleport) {
    const { Jolt, bodies } = this.world, ex = this.ex;
    const rings = this.strength > 0 && ex.a.props && ex.a.props.rings; // a limp body lets go
    const want = new Set(rings ? rings.at.map(at => sideOf(at.slice(-1), isFront(ex.a))) : []);
    for (const g of this.grips) {
      const on = want.has(g.s), p = this.handTarget(T, g.i).add(this.off);
      this.rv.Set(p.x, p.y, p.z);
      if (teleport || (on && !g.on)) bodies.SetPositionAndRotation(g.anchor, this.rv, Jolt.Quat.prototype.sIdentity(), Jolt.EActivation_Activate);
      else if (on) bodies.MoveKinematic(g.anchor, this.rv, Jolt.Quat.prototype.sIdentity(), DT);
      if (on !== g.on) { g.c.SetEnabled(on); g.on = on; }
    }
  }

  /* kettlebells: real bodies held by a wrist-like cone joint at the hand (or resting on the hips),
     colliding with the figure, so they hang under gravity, swing with momentum and rest on the forearm
     instead of passing through the body */
  clearKettlebells() {
    const { physics, bodies } = this.world;
    for (const k of this.kbs) { physics.RemoveConstraint(k.c); bodies.RemoveBody(k.id); bodies.DestroyBody(k.id); }
    this.kbs = [];
  }
  spawnKettlebells(T, list) {
    const { Jolt, physics, bodies } = this.world, J3 = this.J3, JQ = this.JQ;
    this.clearKettlebells();
    const front = isFront(this.ex.a);
    for (const { j } of list) {
      let i, attach, centre, up;
      if (j === "hip") { // resting on the front of the pelvis (hip thrust): bell bottom on the hips
        i = 0;
        const n = new THREE.Vector3(0, 0, -1).applyQuaternion(T[0].q);
        attach = new THREE.Vector3(0, 3 * S, -6 * S).applyQuaternion(T[0].q).add(T[0].p);
        centre = attach.clone().addScaledVector(n, KB.r * S);
        up = n;
      } else { // held: bell continues along the forearm from the grip, so it starts clear of the body
        i = idx("fa" + sideOf(j.slice(-1), front));
        const d = PARTS[i].a.clone().applyQuaternion(T[i].q);
        attach = this.handTarget(T, i);
        centre = attach.clone().addScaledVector(d, KB.grip * S);
        up = d.clone().negate();
      }
      attach.add(this.off); centre.add(this.off);
      const q = new THREE.Quaternion().setFromUnitVectors(UP, up);
      const bcs = new Jolt.BodyCreationSettings(new Jolt.SphereShapeSettings(KB.r * S).Create().Get(), new Jolt.RVec3(centre.x, centre.y, centre.z), JQ(q), Jolt.EMotionType_Dynamic, LAYER.MOVING);
      bcs.mOverrideMassProperties = Jolt.EOverrideMassProperties_CalculateInertia;
      const mp = new Jolt.MassProperties(); mp.mMass = KB.mass; bcs.mMassPropertiesOverride = mp;
      bcs.mFriction = .6; bcs.mAngularDamping = .3; bcs.mLinearDamping = .1;
      const id = new Jolt.BodyID(bodies.CreateAndAddBody(bcs, Jolt.EActivation_Activate).GetIndexAndSequenceNumber());
      let cs;
      if (j === "hip") { // resting: a free pivot, the pelvis surface holds it
        cs = new Jolt.PointConstraintSettings();
        cs.mPoint1 = new Jolt.RVec3(attach.x, attach.y, attach.z);
        cs.mPoint2 = new Jolt.RVec3(attach.x, attach.y, attach.z);
      } else { // held: the wrist lets the bell swing up to 100° off the forearm line, so it never flips over the hand
        cs = new Jolt.SwingTwistConstraintSettings();
        const d = up.clone().negate(), perp = new THREE.Vector3().crossVectors(d, Math.abs(d.y) < .9 ? UP : X).normalize();
        cs.mPosition1 = new Jolt.RVec3(attach.x, attach.y, attach.z);
        cs.mPosition2 = new Jolt.RVec3(attach.x, attach.y, attach.z);
        cs.mTwistAxis1 = J3(d); cs.mTwistAxis2 = J3(d);
        cs.mPlaneAxis1 = J3(perp); cs.mPlaneAxis2 = J3(perp);
        cs.mNormalHalfConeAngle = cs.mPlaneHalfConeAngle = 100 * RAD;
        cs.mTwistMinAngle = -Math.PI * .9; cs.mTwistMaxAngle = Math.PI * .9;
      }
      cs.mSpace = Jolt.EConstraintSpace_WorldSpace;
      const c = bodies.CreateConstraint(cs, this.ragdoll.GetBodyID(i), id);
      physics.AddConstraint(c);
      this.kbs.push({ id, c });
    }
  }

  // transform of body i (or kettlebell n) relative to the rig origin, written into a three.js Object3D
  copyPart(i, obj) { this.copyBody(this.ids.at(i), obj); }
  copyKettlebell(n, obj) { if (this.kbs[n]) this.copyBody(this.kbs[n].id, obj); }
  copyBody(id, obj) {
    const { bodies } = this.world;
    const p = bodies.GetPosition(id);
    obj.position.set(p.GetX() - this.off.x, p.GetY() - this.off.y, p.GetZ() - this.off.z);
    const q = bodies.GetRotation(id);
    obj.quaternion.set(q.GetX(), q.GetY(), q.GetZ(), q.GetW());
  }
}
