/* Muskelkater 3D lab – the visible body.
   Each ragdoll part gets an "anatomical" group: geometry is modelled in figure units in the standing
   anatomical pose (limbs hang down along -Y, front is -Z, the right side is +X) and the group is rotated
   into the part's bind frame and scaled to metres. Muscles are separate ellipsoids that sit slightly proud
   of the segment surface, so they shape the silhouette and can be coloured and flexed one by one. */
import * as THREE from "three";

const v = (x, y, z) => new THREE.Vector3(x, y, z);
const DOWN = v(0, -1, 0), FWD = v(0, 0, -1);

// segment silhouettes: [distance from the proximal joint, radius] in figure units, with elliptical scale
const PROFILE = {
  pelvis: { pts: [[-6.2, 0], [-5.6, 3.6], [-3, 5.7], [0, 6.3], [4, 6], [8, 5.4], [13.5, 5.1]], sx: 1.27, sz: .86, up: true },
  chest: { pts: [[-.5, 5.1], [3, 5.5], [7, 6.4], [10.5, 6.8], [13, 6.4], [14.8, 4.4], [15.6, 0]], sx: 1.18, sz: .8, up: true },
  // limbs are a slim core; the muscles on top give them their volume
  ua: { pts: [[0, 3], [3, 2.8], [8, 2.5], [13, 2.25], [16, 2.2]] },
  fa: { pts: [[0, 2.2], [3, 2.3], [7, 1.95], [11, 1.65], [12.8, 1.55]] },
  th: { pts: [[0, 4.6], [4, 4.7], [10, 4.3], [17, 3.6], [22, 3.3]] },
  sh: { pts: [[0, 3.2], [5, 3], [10, 2.6], [16, 2.2], [21, 2]] },
};

/* muscles: part kind, centre, radii, optional z-rotation (deg). x is outward for limbs (mirrored on the
   left); torso muscles marked pair get a mirrored twin. */
const MUSCLES = [
  { k: "chest", on: "chest", c: [3.6, 11, -4.1], r: [4.1, 2.7, 1.6], rz: -18, pair: 1 },
  { k: "abs", on: "chest", c: [0, 3, -4.2], r: [2.6, 4.3, 1.2] },
  { k: "abs", on: "pelvis", c: [0, 9.2, -4.4], r: [2.5, 3.8, 1.1] },
  { k: "obliques", on: "chest", c: [5.3, 3.4, -1.2], r: [2.2, 5.6, 3.5], pair: 1 },
  { k: "obliques", on: "pelvis", c: [6.2, 9.6, -.8], r: [2, 3.6, 3.1], pair: 1 },
  { k: "upperBack", on: "chest", c: [0, 11, 3.7], r: [5.2, 4.6, 1.7] },
  { k: "upperBack", on: "chest", c: [3.1, 14.1, 1], r: [4, 1.9, 2.7], rz: 18, pair: 1 },
  { k: "lats", on: "chest", c: [5.2, 7, 2.6], r: [2.8, 6.4, 2.2], rz: -14, pair: 1 },
  { k: "lowerBack", on: "pelvis", c: [1.8, 9, 3.9], r: [1.7, 4.6, 1.3], pair: 1 },
  { k: "glutes", on: "pelvis", c: [3.6, -1.2, 4], r: [4, 4.4, 2.8], pair: 1 },
  { k: "hipFlexors", on: "pelvis", c: [3.4, -.2, -4.3], r: [2.4, 3.6, 1.2], rz: 25, pair: 1 },
  { k: "shoulders", on: "ua", c: [.5, -2.4, -.5], r: [3.1, 4.6, 3] },
  { k: "rearDelts", on: "ua", c: [.4, -2.3, .8], r: [2.9, 4.2, 2.7] },
  { k: "biceps", on: "ua", c: [0, -8.6, -1.1], r: [2.2, 5.4, 2.1] },
  { k: "triceps", on: "ua", c: [0, -7, 1], r: [2.4, 6.2, 2.3] },
  { k: "forearms", on: "fa", c: [0, -4.2, 0], r: [2.6, 4.8, 2.5] },
  { k: "quads", on: "th", c: [.6, -9.5, -1.2], r: [4, 9.5, 4.1] },
  { k: "quads", on: "th", c: [-1.6, -17, -2.1], r: [2.2, 3.4, 2] },
  { k: "hamstrings", on: "th", c: [0, -10.5, 1.4], r: [3.6, 8.8, 3.8] },
  { k: "adductors", on: "th", c: [-2, -6.5, -.2], r: [3, 6.8, 3.6] },
  { k: "calves", on: "sh", c: [0, -6.2, 1.2], r: [3.1, 6.4, 3] },
];

function lathe(def, len) {
  const pts = new THREE.SplineCurve(def.pts.map(([y, r]) => new THREE.Vector2(Math.max(r, .001), y))).getPoints(28);
  const g = new THREE.LatheGeometry(pts, 40);
  if (!def.up) g.rotateZ(Math.PI); // limbs hang down from the joint
  g.scale(def.sx || 1, 1, def.sz || 1);
  return g;
}
const ellipsoid = (() => { const g = new THREE.SphereGeometry(1, 32, 20); return () => g; })();

/* ---------- ink: inverted-hull outlines that look hand drawn ----------
   Each shape gets a back-facing twin pushed out along its normals in screen space, so the outline width is
   given in pixels. Width wobbles with a noise field (a brush that presses harder and lighter) and the
   noise reseeds 8 times a second, so the lines "boil" like frame-by-frame animation. */
const INK = { uSeed: { value: 0 }, uScale: { value: .001 } };
export function inkMaterial(color, px) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color }, uPx: { value: px }, uSeed: INK.uSeed, uScale: INK.uScale },
    side: THREE.BackSide,
    vertexShader: `
      uniform float uPx, uSeed, uScale;
      float h(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      float n3(vec3 p) {
        vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mix(h(i), h(i + vec3(1, 0, 0)), f.x), mix(h(i + vec3(0, 1, 0)), h(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(h(i + vec3(0, 0, 1)), h(i + vec3(1, 0, 1)), f.x), mix(h(i + vec3(0, 1, 1)), h(i + vec3(1, 1, 1)), f.x), f.y), f.z);
      }
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        vec3 n = normalize(normalMatrix * normal);
        vec3 wp = (modelMatrix * vec4(position, 1.)).xyz;
        float w = uPx * (.35 + 1.3 * n3(wp * 16. + uSeed * 7.31));
        mv.xy += n.xy * w * uScale * -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 uColor; void main() { gl_FragColor = vec4(uColor, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  });
}
export const ink = {
  resize(fov, heightPx) { INK.uScale.value = 2 * Math.tan(fov / 360 * Math.PI) / heightPx; },
  tick(t) { INK.uSeed.value = Math.floor(t * 8) % 97; },
};
// give a mesh an ink outline twin: a child sharing its geometry, so it follows every transform
export function outline(mesh, mat) {
  const o = new THREE.Mesh(mesh.geometry, mat);
  mesh.add(o);
  mesh.userData.outline = o;
  return o;
}

export function buildBody(scene, PARTS, S, palette) {
  const mats = {
    skin: new THREE.MeshPhysicalMaterial({ color: palette.skin, roughness: .62, sheen: .4, sheenRoughness: .8, sheenColor: palette.sheen }),
    muscle: new THREE.MeshPhysicalMaterial({ color: palette.muscleIdle, roughness: .55, sheen: .4, sheenRoughness: .8, sheenColor: palette.sheen }),
    face: new THREE.MeshStandardMaterial({ color: palette.skin.clone().multiplyScalar(.82), roughness: .7 }),
    paper: new THREE.MeshBasicMaterial({ color: palette.paper }),
    inkBold: inkMaterial(palette.ink, 2.3), inkFine: inkMaterial(palette.ink, 1.25),
  };
  const muscles = [], fills = [];
  const groups = PARTS.map(pt => {
    const g = new THREE.Group(), anat = new THREE.Group();
    const kind = pt.id === "pelvis" || pt.id === "chest" || pt.id === "head" ? pt.id : pt.seg;
    const side = pt.dir && pt.dir[2] === "R" ? 1 : pt.dir && pt.dir[2] === "L" ? -1 : 0;
    // anatomical frame -> bind frame (a rotation about X for every part)
    anat.quaternion.setFromUnitVectors(pt.foot ? FWD : kind === "pelvis" || kind === "chest" || kind === "head" ? v(0, 1, 0) : DOWN, pt.a);
    anat.scale.setScalar(S);
    g.add(anat);
    const add = (geo, mat, pos, scale, rz, fine) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = m.receiveShadow = true;
      if (pos) m.position.set(...pos);
      if (scale) m.scale.set(...scale);
      if (rz) m.rotation.z = rz / 180 * Math.PI;
      anat.add(m);
      m.userData.solid = mat; m.userData.flat = mats.paper;
      outline(m, fine ? mats.inkFine : mats.inkBold);
      fills.push(m);
      return m;
    };
    if (PROFILE[kind]) add(lathe(PROFILE[kind], pt.len), mats.skin);
    if (kind === "ua" || kind === "fa" || kind === "sh") { const r0 = PROFILE[kind].pts[0][1]; add(ellipsoid(), mats.skin, [0, 0, 0], [r0, r0, r0], 0, 1); }
    if (kind === "th") add(ellipsoid(), mats.skin, [0, 0, 0], [4.6, 4.6, 4.6], 0, 1);
    if (kind === "sh") add(ellipsoid(), mats.skin, [0, -.6, -2.9], [1.7, 2, 1.1], 0, 1); // kneecap
    if (kind === "fa") { // hand: palm faces the body, thumb forward
      add(ellipsoid(), mats.skin, [0, -12.8, 0], [1.25, 1.25, 1.55], 0, 1);              // wrist
      add(ellipsoid(), mats.skin, [0, -15.2, 0], [1.15, 3.2, 2.1]);                      // hand
      add(ellipsoid(), mats.skin, [-side * .15, -14, -1.85], [.7, 1.7, .75], side * -12, 1); // thumb
    }
    if (kind === "head") {
      add(new THREE.CylinderGeometry(2.4, 2.75, 9, 24), mats.skin, [0, 3.6, .3]);
      add(ellipsoid(), mats.skin, [0, 10.6, -.3], [4.85, 6.0, 5.6]);           // skull
      add(ellipsoid(), mats.skin, [0, 8.1, -1.4], [3.4, 2.9, 3.7], 0, 1);     // jaw
      add(ellipsoid(), mats.face, [0, 10, -5.7], [.65, 1.15, .8], 0, 1);      // nose
      for (const s of [1, -1]) add(ellipsoid(), mats.face, [s * 4.75, 10.3, .2], [.55, 1.3, .9], 0, 1); // ears
    }
    if (pt.foot) {
      add(ellipsoid(), mats.skin, [0, 0, 0], [2.3, 2.3, 2.3], 0, 1);          // ankle
      add(ellipsoid(), mats.skin, [0, -1.05, 1.5], [1.85, 1.05, 1.9], 0, 1);  // heel
      add(ellipsoid(), mats.skin, [0, -.7, -3.2], [2.05, 1.4, 5.6]);          // foot
      add(ellipsoid(), mats.skin, [0, -1.45, -7.4], [2.1, .62, 1.7], 0, 1);   // toes
    }
    for (const m of MUSCLES) {
      if (m.on !== kind) continue;
      for (const s of m.pair ? [1, -1] : [side || 1]) {
        const mat = mats.muscle.clone(), flat = new THREE.MeshBasicMaterial({ color: palette.paper.clone() });
        const c = [m.c[0] * s, m.c[1], m.c[2]];
        const mesh = add(ellipsoid(), mat, c, m.r, (m.rz || 0) * s, 1);
        mesh.userData.flat = flat;
        muscles.push({ k: m.k, mesh, mat, flat, base: m.r.slice(), part: PARTS.indexOf(pt), side: m.pair ? (s > 0 ? "R" : "L") : side > 0 ? "R" : side < 0 ? "L" : "C", effort: 0 });
      }
    }
    scene.add(g);
    return g;
  });

  let sketch = false;
  const lvlColor = m => m.lvl === 2 ? palette.m1 : palette.m2;
  return {
    groups, muscles,
    setStyle(style) {
      sketch = style === "sketch";
      for (const m of fills) { m.material = sketch ? m.userData.flat : m.userData.solid; m.userData.outline.visible = sketch; }
    },
    highlight(prim = [], sec = []) {
      for (const m of muscles) {
        const lvl = prim.includes(m.k) ? 2 : sec.includes(m.k) ? 1 : 0;
        m.lvl = lvl;
        m.mat.color.copy(lvl === 2 ? palette.m1 : lvl === 1 ? palette.m2 : palette.muscleIdle);
        m.mat.emissive.copy(lvl === 2 ? palette.m1 : palette.m2);
        m.mat.emissiveIntensity = 0;
      }
    },
    // effort 0..1 per muscle: working muscles glow (solid) or get a stronger colour wash (sketch) and bulge a little
    flex(effortOf) {
      for (const m of muscles) {
        const e = effortOf(m);
        m.effort += (e - m.effort) * .15;
        m.mat.emissiveIntensity = m.lvl ? m.effort * (m.lvl === 2 ? .55 : .3) : 0;
        if (m.lvl) m.flat.color.copy(palette.paper).lerp(lvlColor(m), (m.lvl === 2 ? .55 : .45) + .45 * m.effort);
        else m.flat.color.copy(palette.paper);
        // idle muscles sit a little flatter so the body reads smooth; working ones fill out and bulge
        const b = (m.lvl ? 1 : .94) + .1 * m.effort;
        m.mesh.scale.set(m.base[0] * b, m.base[1], m.base[2] * b);
      }
    },
  };
}

/* Props: ring straps and bands follow live body points; kettlebells are physics bodies placed by the caller. */
export const KB = { r: 4.4, grip: 7.6 }; // bell radius and bell-centre-to-grip distance, figure units
export function buildProps(scene, S, palette) {
  const root = new THREE.Group();
  scene.add(root);
  const solid = {
    metal: new THREE.MeshStandardMaterial({ color: palette.kb, roughness: .35, metalness: .6 }),
    strap: new THREE.MeshStandardMaterial({ color: palette.strap, roughness: .8 }),
    ring: new THREE.MeshStandardMaterial({ color: palette.ring, roughness: .45 }),
    band: new THREE.MeshStandardMaterial({ color: palette.band, roughness: .6 }),
  };
  const flat = {
    metal: new THREE.MeshBasicMaterial({ color: palette.ink }), strap: new THREE.MeshBasicMaterial({ color: palette.ink }),
    ring: new THREE.MeshBasicMaterial({ color: palette.paper }), band: new THREE.MeshBasicMaterial({ color: palette.band }),
  };
  const inkM = inkMaterial(palette.ink, 2);
  let sketch = false;
  const meshes = [];
  const mk = (geo, kind, lined) => {
    const m = new THREE.Mesh(geo, sketch ? flat[kind] : solid[kind]);
    m.castShadow = true; m.userData.kind = kind;
    meshes.push(m);
    if (lined) m.userData.lined = true;
    return m;
  };
  const line = m => { if (m.userData.lined) { outline(m, inkM).visible = sketch; } };
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 10);
  const stretch = (mesh, a, b) => {
    const d = b.clone().sub(a), L = d.length();
    mesh.position.copy(a).addScaledVector(d, .5);
    mesh.quaternion.setFromUnitVectors(v(0, 1, 0), d.normalize());
    mesh.scale.set(mesh.userData.r, L, mesh.userData.r);
  };
  const tube = (kind, r) => { const m = mk(cyl, kind); m.userData.r = r * S; root.add(m); return m; };
  let items = [];
  const api = {
    kbs: [],
    setStyle(style) {
      sketch = style === "sketch";
      for (const m of meshes) { m.material = sketch ? flat[m.userData.kind] : solid[m.userData.kind]; if (m.userData.outline) m.userData.outline.visible = sketch; }
    },
    set(props) {
      root.clear();
      meshes.length = 0;
      items = [];
      api.kbs = [];
      const pr = props || {};
      for (const j of pr.kb || []) {
        // local +Y points from the bell to the grip
        const g = new THREE.Group();
        const bell = mk(new THREE.SphereGeometry(KB.r * S, 28, 20), "metal", 1);
        const handle = mk(new THREE.TorusGeometry(2.6 * S, .55 * S, 10, 28, Math.PI * 1.25), "metal", 1);
        handle.rotation.z = -Math.PI * .125; handle.position.y = (KB.grip - 2.6) * S;
        g.add(bell, handle); line(bell); line(handle);
        root.add(g);
        api.kbs.push({ j, g, mode: pr.kbMode || "hang" });
      }
      if (pr.rings) for (const at of pr.rings.at) {
        const ring = mk(new THREE.TorusGeometry(2.6 * S, .5 * S, 10, 32), "ring", 1);
        root.add(ring); line(ring);
        items.push({ type: "ring", at, anchor: pr.rings.a, strap: tube("strap", .45), ring });
      }
      for (const [f, t] of pr.band || []) items.push({ type: "band", f, t, mesh: tube("band", .55) });
      if (pr.anchor) {
        const a = mk(new THREE.BoxGeometry(4.4 * S, 4.4 * S, 4.4 * S), "metal", 1);
        a.position.set(pr.anchor[0] * S, -pr.anchor[1] * S, 0); root.add(a); line(a);
      }
    },
    // pt(name) -> live world point for a 2D joint name ("handN", "ballF", …) or a fixed [x, y]
    update(pt) {
      for (const it of items) {
        if (it.type === "ring") {
          const h = pt(it.at), a = v(it.anchor[0] * S, -it.anchor[1] * S, h.z);
          stretch(it.strap, a, h.clone().add(v(0, 2.4 * S, 0)));
          it.ring.position.copy(h);
          it.ring.quaternion.setFromUnitVectors(v(0, 0, 1), v(1, 0, 0));
        } else stretch(it.mesh, pt(it.f), pt(it.t));
      }
    },
  };
  return api;
}
