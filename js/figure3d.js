/* Muskelkater – 3D figures for the app.
   Every figure in the app (plan thumbnails, library cards, player, viewer, summary) is the physics body from
   rig3d.js drawn in the ink-sketch style from body3d.js. One WebGL renderer and one Jolt world serve all of
   them: each visible figure borrows a rig (a ragdoll on its own strip of floor plus its visible body) from a
   pool, the renderer draws it into the corner of its shared canvas and the result is copied into the
   figure's own 2D canvas. Rigs of figures that scroll out of view go back to the pool.
   window.Figure (figure3d-shim.js) is the public API: new Figure(host, ex, { clock, interactive }), .set(ex). */
import * as THREE from "three";
import initJolt from "jolt";
import { buildBody, buildProps, ink, inkMaterial, outline } from "./body3d.js?v=30";
import { S, DT, PARTS, idx, isFront, sideOf, target, createWorld, Rig } from "./rig3d.js?v=30";

const css = k => getComputedStyle(document.documentElement).getPropertyValue(k).trim();
const col = k => new THREE.Color(css(k) || "#888");
const MAX_RIGS = 28;
const FOV = 30;

async function start() {
  // WebGL first: without it there is nothing to draw with, so fall back to the 2D figures
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  renderer.setScissorTest(true);
  const Jolt = await initJolt();
  const world = createWorld(Jolt);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, .05, 60);
  const palette = {
    skin: new THREE.Color("#e6e0d8"), sheen: new THREE.Color("#fff"), muscleIdle: new THREE.Color("#e6e0d8"),
    m1: col("--muscle"), m2: col("--muscle-2").lerp(col("--muscle"), .15),
    kb: col("--kb"), strap: col("--strap"), ring: col("--ring"), band: col("--band"),
    paper: col("--card"), ink: col("--text"),
  };
  // pencil-soft shadow: a blurred blob under the body (cheaper than shadow maps for many small figures)
  const blobTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(.55, "rgba(255,255,255,.45)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, color: palette.ink, transparent: true, opacity: .13, depthWrite: false });
  const matInk = inkMaterial(palette.ink, 1.3), matFill = new THREE.MeshBasicMaterial({ color: palette.paper });
  const matGeo = (() => {
    const shape = new THREE.Shape(), w = .32, l = .95, r = .05;
    shape.moveTo(-l + r, -w); shape.lineTo(l - r, -w); shape.quadraticCurveTo(l, -w, l, -w + r); shape.lineTo(l, w - r); shape.quadraticCurveTo(l, w, l - r, w);
    shape.lineTo(-l + r, w); shape.quadraticCurveTo(-l, w, -l, w - r); shape.lineTo(-l, -w + r); shape.quadraticCurveTo(-l, -w, -l + r, -w);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: .004, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    return geo;
  })();

  /* ---------- pool of rigs, each with its own visible body ---------- */
  const pool = [], free = [];
  function takeEntry() {
    if (free.length) return free.pop();
    if (pool.length >= MAX_RIGS) return null;
    const group = new THREE.Group();
    group.visible = false;
    scene.add(group);
    const body = buildBody(group, PARTS, S, palette);
    body.setStyle("sketch");
    const props = buildProps(group, S, palette);
    const mat = new THREE.Mesh(matGeo, matFill); mat.position.x = -.1; group.add(mat); outline(mat, matInk);
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), blobMat); blob.rotation.x = -Math.PI / 2; blob.position.y = .002; group.add(blob);
    const e = { rig: new Rig(world, pool.length + 1), group, body, props, mat, blob, meshes: body.groups };
    pool.push(e);
    return e;
  }

  /* ---------- views (one per Figure) ---------- */
  const views = new Set();
  const io = new IntersectionObserver(es => es.forEach(en => { const v = en.target._view; if (v) v.visible = en.isIntersecting; }), { rootMargin: "120px" });

  class View {
    constructor(proxy) {
      this.proxy = proxy; this.opts = proxy.opts || {};
      const c = this.canvas = document.createElement("canvas");
      c.className = "fig"; c.setAttribute("aria-hidden", "true");
      proxy.host.appendChild(c); c._view = this;
      this.ctx = c.getContext("2d");
      this.visible = false; io.observe(c);
      this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(proxy.host);
      this.t0 = performance.now() / 1000 - Math.random() * 3;
      this.round = getComputedStyle(proxy.host).borderRadius === "50%"; // a round stage (player) gets no mat
      this.hidden = 0; this.frame = 0;
      if (this.opts.interactive) this.bindDrag();
      this.resize();
      this.set(proxy.ex);
      views.add(this);
    }
    bindDrag() {
      const c = this.canvas; let drag = null;
      c.classList.add("fig-drag");
      c.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, yaw: this.yaw, pitch: this.pitch }; c.setPointerCapture(e.pointerId); });
      c.addEventListener("pointermove", e => { if (!drag) return; this.yaw = drag.yaw - (e.clientX - drag.x) * .5; this.pitch = Math.max(-5, Math.min(70, drag.pitch + (e.clientY - drag.y) * .3)); });
      const end = () => { drag = null; };
      c.addEventListener("pointerup", end); c.addEventListener("pointercancel", end);
      c.addEventListener("dblclick", () => this.resetView());
    }
    resetView() { this.yaw = 28; this.pitch = 13; }
    resize() {
      const cs = getComputedStyle(this.canvas), dpr = Math.min(2, devicePixelRatio || 1);
      const w = this.canvas.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const h = this.canvas.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      this.w = Math.max(1, w); this.h = Math.max(1, h); this.dpr = dpr;
      this.canvas.width = Math.round(this.w * dpr); this.canvas.height = Math.round(this.h * dpr);
    }
    time() { return this.opts.clock ? this.opts.clock() : performance.now() / 1000 - this.t0; }
    set(ex) {
      this.ex = ex || null;
      this.resetView();
      if (!this.ex) { this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height); this.release(); return; }
      this.frameMotion();
      if (this.entry) this.load();
    }
    // framing: the space the whole movement (and its props) occupies
    frameMotion() {
      const a = this.ex.a, d = a.d || 3, lo = new THREE.Vector3(1e9, 0, 1e9), hi = new THREE.Vector3(-1e9, -1e9, -1e9);
      for (let i = 0; i < 16; i++) {
        const T = target(a, i / 16 * d);
        PARTS.forEach((pt, k) => {
          lo.min(T[k].p); hi.max(T[k].p);
          const end = pt.a.clone().multiplyScalar((pt.id === "head" ? pt.len + 6 : pt.len) * S).applyQuaternion(T[k].q).add(T[k].p);
          lo.min(end); hi.max(end);
        });
      }
      const pr = a.props || {};
      if (pr.rings) hi.y = Math.max(hi.y, -pr.rings.a[1] * S);
      if (pr.kb) lo.y = 0;
      this.center = lo.clone().add(hi).multiplyScalar(.5);
      this.radius = Math.max(.55, lo.distanceTo(hi) * .5 + .08);
    }
    load() {
      const e = this.entry, ex = this.ex;
      e.body.highlight(ex.prim, ex.sec);
      e.props.set(ex.a.props);
      e.props.setStyle("sketch");
      e.rig.reset(ex, this.time(), e.props.kbs);
      this.simT = this.clock = this.time();
    }
    acquire() {
      if (this.entry || !this.ex) return !!this.entry;
      this.entry = takeEntry();
      if (this.entry) this.load();
      return !!this.entry;
    }
    release() { if (this.entry) { this.entry.group.visible = false; free.push(this.entry); this.entry = null; } }
    destroy() { this.release(); views.delete(this); io.unobserve(this.canvas); this.ro.disconnect(); }

    // physics: follow the clock; a jump (seek, new segment) snaps the body to the new pose
    sync() {
      const t = this.time();
      if (Math.abs(t - this.simT) > .5) { this.entry.rig.reset(this.ex, t, this.entry.props.kbs); this.simT = t; }
      this.clock = t;
    }
    // one physics step: advance toward the clock at real speed (a paused clock holds the pose)
    drive() {
      this.simT += Math.max(0, Math.min(DT, this.clock - this.simT));
      this.entry.rig.drive(this.simT);
    }
    draw() {
      const e = this.entry, W = this.canvas.width, H = this.canvas.height;
      if (!W || !H) return;
      for (let i = 0; i < PARTS.length; i++) e.rig.copyPart(i, e.meshes[i]);
      e.props.kbs.forEach((k, n) => e.rig.copyKettlebell(n, k.g));
      e.body.flex(m => e.rig.effortOf(m));
      const front = isFront(this.ex.a), pt = name => {
        if (Array.isArray(name)) return new THREE.Vector3(name[0] * S, -name[1] * S, 0);
        const POINT = { hand: ["fa", [0, -15.4, 0]], elb: ["fa", [0, 0, 0]], sho: ["ua", [0, 0, 0]], hip: ["th", [0, 0, 0]], knee: ["sh", [0, 0, 0]], foot: ["ft", [0, 0, 0]], ball: ["ft", [0, -1.6, -6.5]], toe: ["ft", [0, -1.6, -9]], head: ["head", [0, 10.6, 0]] };
        const [kind, local] = POINT[name.slice(0, -1)] || POINT.hand;
        const i = idx(kind === "head" ? "head" : kind + sideOf(name.slice(-1), front));
        return e.meshes[i].children[0].localToWorld(new THREE.Vector3(...local));
      };
      e.group.updateMatrixWorld(true);
      e.props.update(pt);
      // shadow blob spans the body's footprint
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const m of e.meshes) { x0 = Math.min(x0, m.position.x); x1 = Math.max(x1, m.position.x); z0 = Math.min(z0, m.position.z); z1 = Math.max(z1, m.position.z); }
      e.blob.position.x = (x0 + x1) / 2; e.blob.position.z = (z0 + z1) / 2;
      e.blob.scale.set(x1 - x0 + .5, z1 - z0 + .35, 1);
      e.mat.visible = this.h >= 160 && !this.round;
      // camera: three-quarter view around the movement
      const y = this.yaw * Math.PI / 180, p = this.pitch * Math.PI / 180, aspect = this.w / this.h;
      camera.aspect = aspect; camera.fov = FOV; camera.updateProjectionMatrix();
      const half = Math.min(FOV / 2, Math.atan(Math.tan(FOV / 2 * Math.PI / 180) * aspect) * 180 / Math.PI) * Math.PI / 180;
      const dist = this.radius / Math.sin(half);
      camera.position.set(this.center.x + dist * Math.cos(p) * Math.sin(y), this.center.y + dist * Math.sin(p), this.center.z + dist * Math.cos(p) * Math.cos(y));
      camera.lookAt(this.center);
      // lines get lighter on small figures
      ink.resize(FOV, this.h / Math.max(.5, Math.min(1, this.h / 340)));
      for (const o of pool) o.group.visible = o === e;
      if (renderer.domElement.width < W || renderer.domElement.height < H) renderer.setSize(Math.max(W, renderer.domElement.width), Math.max(H, renderer.domElement.height), false);
      renderer.setViewport(0, 0, W, H); renderer.setScissor(0, 0, W, H);
      renderer.clear();
      renderer.render(scene, camera);
      this.ctx.clearRect(0, 0, W, H);
      this.ctx.drawImage(renderer.domElement, 0, renderer.domElement.height - H, W, H, 0, 0, W, H);
    }
  }

  /* ---------- one loop for everything ---------- */
  let tick = 0, acc = 0, last = performance.now();
  function loop(now) {
    requestAnimationFrame(loop);
    if (document.hidden) return;
    tick++;
    ink.tick(now / 1000);
    const active = [];
    for (const v of views) {
      if (!v.canvas.isConnected) { v.destroy(); continue; }
      if (!v.ex) continue;
      if (!v.visible) { if (v.entry && (v.hidden += 1) > 20) v.release(); continue; }
      v.hidden = 0;
      if (!v.acquire()) continue;
      active.push(v);
    }
    // physics at a fixed 60 Hz: every active rig drives, the shared world steps, every rig reads its muscles
    acc = Math.min(acc + (now - last) / 1000, .1); last = now;
    for (const v of active) v.sync();
    while (acc >= DT) {
      for (const v of active) v.drive();
      world.step();
      for (const v of active) v.entry.rig.sense();
      acc -= DT;
    }
    // small figures redraw every other frame
    for (const v of active) if (v.h >= 140 || (tick + v.t0 * 10 | 0) % 2 === 0) v.draw();
  }
  requestAnimationFrame(loop);

  return { attach(proxy) { proxy.impl = new View(proxy); } };
}

start().then(engine => {
  window.FigureEngine = engine;
  for (const p of window.Figure.live) if (!p.impl) engine.attach(p);
}).catch(err => {
  console.warn("3D figures unavailable, using 2D figures", err);
  window.dispatchEvent(new Event("fig3d-failed"));
});
