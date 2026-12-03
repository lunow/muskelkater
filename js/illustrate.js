/* Muskelkater – illustrated figure
   The pose engine (pose() in figure.js) gives a 3D skeleton. This file projects it with a three-quarter
   camera and draws it like an anatomy sketch: a shaded body with ink outlines, and separate muscle plates
   on top, clipped to each body part. Working muscles are coral, supporting ones pale coral.
   Ring straps and bands are small verlet ropes, so they sag when slack and thin out under tension. */
(function () {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const addv = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]);
  const norm = (a, fb) => { const l = len(a); return l > 1e-6 ? mul(a, 1 / l) : (fb || [0, 1, 0]); };
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const to3 = (J, D, k, front) => front ? [D[k] || 0, -J[k][1], J[k][0]] : [J[k][0], -J[k][1], D[k] || 0];
  const css = k => getComputedStyle(document.documentElement).getPropertyValue(k).trim();

  /* Muscle plates: part, muscle key, position t along the part, length and width factors,
     ox = lateral offset (sided for limbs), oz = front (+) / back (-) */
  const PLATES = {
    chest: [
      { m: "chest", t: .66, l: .42, w: .42, ox: .45, oz: 1 }, { m: "chest", t: .66, l: .42, w: .42, ox: -.45, oz: 1 },
      { m: "upperBack", t: .7, l: .5, w: .55, ox: 0, oz: -1 },
      { m: "lats", t: .38, l: .55, w: .3, ox: .62, oz: -.75 }, { m: "lats", t: .38, l: .55, w: .3, ox: -.62, oz: -.75 }],
    abd: [
      ...[.22, .5, .78].flatMap(t => [{ m: "abs", t, l: .24, w: .2, ox: .2, oz: 1 }, { m: "abs", t, l: .24, w: .2, ox: -.2, oz: 1 }]),
      { m: "obliques", t: .5, l: .6, w: .24, ox: .86, oz: .35 }, { m: "obliques", t: .5, l: .6, w: .24, ox: -.86, oz: .35 },
      { m: "lowerBack", t: .5, l: .7, w: .2, ox: .22, oz: -1 }, { m: "lowerBack", t: .5, l: .7, w: .2, ox: -.22, oz: -1 }],
    pelvis: [{ m: "glutes", t: .35, l: .8, w: .48, ox: .45, oz: -1 }, { m: "glutes", t: .35, l: .8, w: .48, ox: -.45, oz: -1 }],
    ua: [{ m: "shoulders|rearDelts", t: .1, l: .34, w: 1.05, ox: 1, oz: 0, cap: 1 },
      { m: "biceps", t: .58, l: .5, w: .7, ox: 0, oz: 1 }, { m: "triceps", t: .52, l: .58, w: .72, ox: 0, oz: -1 }],
    fa: [{ m: "forearms", t: .32, l: .5, w: .75, ox: .3, oz: .6 }, { m: "forearms", t: .32, l: .5, w: .7, ox: -.3, oz: -.6 }],
    th: [{ m: "hipFlexors", t: .12, l: .22, w: .5, ox: 0, oz: 1 },
      { m: "quads", t: .55, l: .66, w: .78, ox: .1, oz: 1 }, { m: "hamstrings", t: .52, l: .66, w: .72, ox: 0, oz: -1 },
      { m: "adductors", t: .35, l: .5, w: .45, ox: -1, oz: 0 }],
    sh: [{ m: "calves", t: .32, l: .5, w: .82, ox: 0, oz: -1 }]
  };

  class Rope {
    constructor(n) { this.n = n; this.p = []; this.o = []; this.rest = 10; this.ok = false; for (let i = 0; i < n; i++) { this.p.push([0, 0, 0]); this.o.push([0, 0, 0]); } }
    step(a, b) {
      const n = this.n, P = this.p, O = this.o;
      if (!this.ok) { for (let i = 0; i < n; i++) { P[i] = lerp(a, b, i / (n - 1)); O[i] = P[i].slice(); } this.ok = true; }
      for (let i = 1; i < n - 1; i++) {
        const v = mul(sub(P[i], O[i]), 0.96); O[i] = P[i].slice(); P[i] = addv(P[i], v); P[i][1] -= 0.35;
      }
      const seg = this.rest / (n - 1);
      for (let it = 0; it < 12; it++) {
        P[0] = a.slice(); P[n - 1] = b.slice();
        for (let i = 0; i < n - 1; i++) {
          const d = sub(P[i + 1], P[i]), l = len(d) || 1e-6, k = (l - seg) / l;
          const w1 = i === 0 ? 0 : .5, w2 = i + 1 === n - 1 ? 0 : .5, s = (w1 + w2) || 1;
          P[i] = addv(P[i], mul(d, k * w1 / s)); P[i + 1] = sub(P[i + 1], mul(d, k * w2 / s));
        }
      }
      P[0] = a.slice(); P[n - 1] = b.slice();
      this.tension = len(sub(a, b)) / this.rest;
    }
  }

  const io = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e => { if (e.target._fig) e.target._fig.visible = e.isIntersecting; })) : null;

  class Figure {
    constructor(host, ex, opts = {}) {
      this.host = host; this.opts = opts;
      const c = this.canvas = document.createElement("canvas");
      c.className = "fig"; c.setAttribute("aria-hidden", "true");
      host.appendChild(c); c._fig = this;
      this.ctx = c.getContext("2d");
      this.visible = true; if (io) io.observe(c);
      this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
      this.time0 = performance.now() / 1000 + Math.random() * 2;
      this.last = 0;
      if (opts.interactive) this.bindDrag();
      this.resize();
      this.set(ex);
      FIGS.add(this);
    }
    bindDrag() {
      const c = this.canvas; let drag = null;
      c.classList.add("fig-drag");
      c.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, yaw: this.yaw, pitch: this.pitch }; c.setPointerCapture(e.pointerId); });
      c.addEventListener("pointermove", e => { if (!drag) return; this.yaw = drag.yaw - (e.clientX - drag.x) * 0.5; this.pitch = Math.max(-5, Math.min(70, drag.pitch + (e.clientY - drag.y) * 0.3)); this.dirty = true; });
      const end = () => { drag = null; };
      c.addEventListener("pointerup", end); c.addEventListener("pointercancel", end);
      c.addEventListener("dblclick", () => { this.resetView(); });
    }
    resetView() { const front = this.ex && this.ex.a.v === "f"; this.yaw = front ? 62 : 28; this.pitch = 14; }
    resize() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = this.host.clientWidth || 100, h = this.host.clientHeight || 100;
      this.w = w; this.h = h;
      this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    colors() {
      this.col = { ink: css("--text"), body: css("--fig-body"), shade: css("--fig-shade"), muscle: css("--fig-muscle"),
        hl1: css("--muscle"), hl2: css("--muscle-2"), kb: css("--kb"), band: css("--band"), ring: css("--ring"), strap: css("--strap"), anchor: css("--muted"), floor: css("--text") };
    }
    set(ex) {
      this.ex = ex; this.colors();
      if (!ex) { this.ctx.clearRect(0, 0, this.w, this.h); return; }
      this.resetView();
      this.lvl = {};
      for (const m of ex.sec || []) this.lvl[m] = 1;
      for (const m of ex.prim || []) this.lvl[m] = 2;
      // sample the motion: framing radius and rope rest lengths
      const d = ex.a.d || 3, S = [];
      for (let i = 0; i < 20; i++) S.push(this.joints((i / 20) * d));
      const lo = [1e9, 0, 1e9], hi = [-1e9, -1e9, -1e9];
      const grow = p => { for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } };
      S.forEach(J3 => { for (const k in J3) if (k[0] !== "_") grow(J3[k]); });
      const pr = ex.a.props || {};
      this.props = [];
      const pt = (x, J3) => Array.isArray(x) ? [x[0], -x[1], x[2] || 0] : J3[x];
      if (pr.rings) for (const at of pr.rings.at) {
        const anc = J3 => [pr.rings.a[0], -pr.rings.a[1], J3[at][2]];
        const rope = new Rope(9); rope.rest = Math.max(...S.map(J3 => len(sub(anc(J3), J3[at])))) * 1.01;
        grow(anc(S[0])); this.props.push({ kind: "strap", at, anc, rope });
      }
      for (const [f, t] of pr.band || []) {
        const rope = new Rope(12); rope.rest = Math.min(...S.map(J3 => len(sub(pt(f, J3), pt(t, J3))))) * 1.06;
        this.props.push({ kind: "band", f, t, pt, rope });
      }
      if (pr.anchor) { const a = pr.anchor; grow([a[0], -a[1], a[2] || 0]); this.props.push({ kind: "anchor", p: [a[0], -a[1], a[2] || 0] }); }
      for (const j of pr.kb || []) this.props.push({ kind: "kb", j, mode: pr.kbMode || "hang" });
      this.center = mul(addv(lo, hi), 0.5);
      this.radius = Math.max(30, len(sub(hi, lo)) * 0.5);
      this.draw(0);
    }
    joints(time) {
      const { J, D, front } = pose(this.ex.a, sample(this.ex.a, time));
      const J3 = {}; for (const k in J) J3[k] = to3(J, D, k, front);
      J3._front = front; return J3;
    }
    cam() {
      const y = this.yaw * Math.PI / 180, p = this.pitch * Math.PI / 180;
      return { r: [Math.cos(y), 0, -Math.sin(y)], u: [-Math.sin(y) * Math.sin(p), Math.cos(p), -Math.cos(y) * Math.sin(p)], c: [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)] };
    }
    tick(now) {
      if (!this.canvas.isConnected) { FIGS.delete(this); if (io) io.unobserve(this.canvas); this.ro.disconnect(); return; }
      if (!this.visible || !this.ex) return;
      const small = this.w < 140;
      if (small && now - this.last < 1 / 30) return;
      this.last = now;
      this.draw(this.opts.clock ? this.opts.clock() : now - this.time0);
    }

    draw(time) {
      const ctx = this.ctx, W = this.w, H = this.h, col = this.col;
      ctx.clearRect(0, 0, W, H);
      if (!this.ex) return;
      const J3 = this.joints(time), cam = this.cam();
      const s = Math.min(W, H) / (2 * this.radius * 1.08);
      const C = this.center;
      const P = p => { const q = sub(p, C); return [W / 2 + dot(q, cam.r) * s, H / 2 - dot(q, cam.u) * s, dot(q, cam.c)]; };
      const lw = Math.max(0.8, s * 0.42);
      const lightOff = [-0.35, -0.45];

      // body frame
      const hip = J3.hip, sho = J3.sho, spc = J3.spc, head = J3.head;
      const lat = norm(sub(J3.shoN, J3.shoF), [0, 0, 1]);
      const up = norm(sub(sho, hip));
      const fwd = norm(cross(up, lat), [1, 0, 0]);
      const proj2 = v => [dot(v, cam.r), -dot(v, cam.u)];
      const latS = proj2(lat), fwdS = proj2(fwd);
      const items = [];
      const OL = lw * 2; // outline: stroke at double width, then fill covers the inner half
      const isActive = key => key.split("|").some(k => this.lvl[k]);
      const muscleColor = key => {
        const l = Math.max(...key.split("|").map(k => this.lvl[k] || 0));
        return l === 2 ? col.hl1 : l === 1 ? col.hl2 : null;
      };
      const perp = (v, d) => sub(v, mul(d, dot(v, d)));
      const interp = (prof, t) => { // piecewise-linear profile [[t, v], ...]
        if (t <= prof[0][0]) return prof[0][1];
        for (let i = 1; i < prof.length; i++) if (t <= prof[i][0]) { const [t0, v0] = prof[i - 1], [t1, v1] = prof[i]; return v0 + (v1 - v0) * (t - t0) / (t1 - t0); }
        return prof[prof.length - 1][1];
      };

      /* Shape from a centre line with a half-width per point (screen space).
         Returns path builders: fill (closed) and edge (open at the root, so the shape blends into its parent). */
      const ribbon = (pts, rs) => {
        const n = pts.length, L = [], R = [], N = [];
        for (let i = 0; i < n; i++) {
          const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
          let tx = b[0] - a[0], ty = b[1] - a[1]; const tl = Math.hypot(tx, ty);
          if (tl < 1e-6) { tx = 1; ty = 0; } else { tx /= tl; ty /= tl; }
          const nx = -ty, ny = tx; N.push([nx, ny]);
          L.push([pts[i][0] + nx * rs[i], pts[i][1] + ny * rs[i]]); R.push([pts[i][0] - nx * rs[i], pts[i][1] - ny * rs[i]]);
        }
        const smooth = (arr, first) => { // quadratic curve through midpoints
          if (first) ctx.moveTo(arr[0][0], arr[0][1]); else ctx.lineTo(arr[0][0], arr[0][1]);
          for (let i = 1; i < arr.length - 1; i++) { const mx = (arr[i][0] + arr[i + 1][0]) / 2, my = (arr[i][1] + arr[i + 1][1]) / 2; ctx.quadraticCurveTo(arr[i][0], arr[i][1], mx, my); }
          ctx.lineTo(arr[arr.length - 1][0], arr[arr.length - 1][1]);
        };
        const endCap = () => { const e = pts[n - 1], a = Math.atan2(N[n - 1][1], N[n - 1][0]); ctx.arc(e[0], e[1], rs[n - 1], a, a - Math.PI, true); };
        const startCap = () => { const e = pts[0], a = Math.atan2(N[0][1], N[0][0]); ctx.arc(e[0], e[1], rs[0], a + Math.PI, a, true); };
        return {
          fill: () => { ctx.beginPath(); smooth(L, true); endCap(); smooth([...R].reverse(), false); startCap(); ctx.closePath(); },
          edge: open => { ctx.beginPath(); smooth(L, true); endCap(); smooth([...R].reverse(), false); if (!open) { startCap(); ctx.closePath(); } }
        };
      };
      const paint = (shape, openRoot, plates) => {
        ctx.lineJoin = "round"; ctx.lineCap = "round";
        ctx.strokeStyle = col.ink; ctx.lineWidth = OL; shape.edge(openRoot); ctx.stroke();
        ctx.fillStyle = col.shade; shape.fill(); ctx.fill();
        ctx.save(); shape.fill(); ctx.clip();
        ctx.translate(lightOff[0] * s * 1.4, lightOff[1] * s * 1.4);
        ctx.fillStyle = col.body; shape.fill(); ctx.fill();
        ctx.restore();
        if (plates && plates.length) { ctx.save(); shape.fill(); ctx.clip(); plates.forEach(f => f()); ctx.restore(); }
      };
      const plate = (c2, rx, ry, ang, key) => () => {
        const fill = muscleColor(key);
        ctx.beginPath(); ctx.ellipse(c2[0], c2[1], Math.max(rx, .5), Math.max(ry, .5), ang, 0, Math.PI * 2);
        if (fill) { ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = col.ink; ctx.globalAlpha = .55; ctx.lineWidth = lw * .7; ctx.stroke(); ctx.globalAlpha = 1; }
      };

      /* Torso: one shape from below the hips through waist, ribcage and shoulders into the neck.
         Each station: half-width sideways (hw) and front-back (hd), and a front/back shift of the centre. */
      const spine = t => { // quadratic through hip, spc (control) and sho
        if (t < 0) return addv(hip, mul(up, t * 26));
        if (t > 1) return addv(sho, mul(norm(sub(head, sho)), (t - 1) * 10.5));
        const u = 1 - t; return addv(addv(mul(hip, u * u), mul(spc, 2 * u * t)), mul(sho, t * t));
      };
      const TORSO = [[-.12, 5.2, 4.2, -.8], [-.03, 7.8, 5.4, -1.1], [.12, 7.6, 5.0, -.4], [.32, 6.4, 4.6, .2], [.5, 7.0, 5.0, .6],
        [.7, 8.4, 5.6, 1.0], [.88, 9.6, 5.6, .7], [.98, 9.4, 4.6, .1], [1.06, 5.2, 3.8, 0], [1.18, 3.0, 3.0, .2], [1.34, 2.7, 2.7, .3]];
      {
        const pts = [], rs = [], c3s = [];
        for (let i = 0; i <= 22; i++) {
          const t = -.12 + (1.34 + .12) * i / 22;
          const hw = interp(TORSO.map(r => [r[0], r[1]]), t), hd = interp(TORSO.map(r => [r[0], r[2]]), t), sh = interp(TORSO.map(r => [r[0], r[3]]), t);
          const c3 = addv(spine(t), mul(fwd, sh)); c3s.push(c3);
          const c2 = P(c3);
          const nxt = P(spine(Math.min(1.34, t + .05))), prv = P(spine(Math.max(-.12, t - .05)));
          let tx = nxt[0] - prv[0], ty = nxt[1] - prv[1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
          const n = [-ty, tx];
          rs.push(Math.max(s * 1.2, s * Math.hypot(hw * (latS[0] * n[0] + latS[1] * n[1]), hd * (fwdS[0] * n[0] + fwdS[1] * n[1]))));
          pts.push(c2);
        }
        const shape = ribbon(pts, rs);
        const plates = [];
        const add = (part, t0, t1) => {
          for (const pl of PLATES[part]) {
            const t = t0 + (t1 - t0) * pl.t;
            const hw = interp(TORSO.map(r => [r[0], r[1]]), t), hd = interp(TORSO.map(r => [r[0], r[2]]), t);
            const nrm = norm(addv(mul(lat, pl.ox), mul(fwd, pl.oz)));
            const facing = dot(nrm, cam.c);
            if (facing < -0.15) continue;
            const c2 = P(addv(spine(t), addv(mul(lat, pl.ox * hw * .78), mul(fwd, pl.oz * hd * .85))));
            const a2 = P(spine(t - .1)), b2 = P(spine(t + .1)), ang = Math.atan2(b2[1] - a2[1], b2[0] - a2[0]);
            const segL = Math.hypot(b2[0] - a2[0], b2[1] - a2[1]) * 5 * (t1 - t0);
            plates.push({ z: facing, f: plate(c2, Math.max(segL * pl.l / 2, s * 1.2), s * pl.w * hw * (.35 + .65 * Math.max(0, facing)), ang, pl.m) });
          }
        };
        add("pelvis", -.14, .14); add("abd", .1, .55); add("chest", .5, 1.0);
        plates.sort((a, b) => a.z - b.z);
        const z = (P(hip)[2] + P(sho)[2]) / 2;
        items.push({ z, draw: () => paint(shape, false, plates.map(p => p.f)) });
      }

      /* Limbs: one shape each, with a radius profile along the chain */
      const PROF = {
        ua: [[0, 3.6], [.15, 3.4], [.5, 2.8], [.85, 2.2], [1, 2.2]],
        fa: [[0, 2.2], [.22, 2.5], [.6, 1.9], [1, 1.45]],
        hand: [[0, 1.45], [.4, 1.85], [.85, 1.6], [1, 1.1]],
        th: [[0, 5.2], [.2, 5.4], [.55, 4.5], [.88, 3.4], [1, 3.3]],
        sh: [[0, 3.3], [.22, 3.75], [.55, 2.7], [.88, 1.85], [1, 1.75]]
      };
      const chain = (segs, side) => { // segs: [[part, a3, b3, hint3], ...]
        const pts = [], rs = [], plates = [];
        let zsum = 0, zn = 0;
        segs.forEach(([part, a3, b3, hint], si) => {
          const dir = norm(sub(b3, a3));
          const steps = part === "hand" ? 3 : 6;
          for (let i = si ? 1 : 0; i <= steps; i++) {
            const t = i / steps, p = P(lerp(a3, b3, t)); pts.push(p); rs.push(s * interp(PROF[part], t)); zsum += p[2]; zn++;
          }
          if (!PLATES[part]) return;
          let fh = hint ? perp(hint, dir) : [0, 0, 0];
          if (len(fh) < .25) fh = perp(fwd, dir);
          const fl = norm(fh, up), ll = norm(cross(dir, fl)), sg = side === "N" ? 1 : -1;
          const a2 = P(a3), b2 = P(b3), ang = Math.atan2(b2[1] - a2[1], b2[0] - a2[0]), l2 = Math.hypot(b2[0] - a2[0], b2[1] - a2[1]);
          for (const pl of PLATES[part]) {
            if (pl.cap) continue;
            const nrm = norm(addv(mul(ll, pl.ox * sg), mul(fl, pl.oz)), cam.c);
            const facing = dot(nrm, cam.c);
            if (facing < -.1) continue;
            const r0 = interp(PROF[part], pl.t);
            const c2 = P(addv(lerp(a3, b3, pl.t), mul(nrm, r0 * .45)));
            plates.push(plate(c2, Math.max(l2 * pl.l / 2, s * r0 * .7), s * r0 * pl.w * (.4 + .6 * Math.max(0, facing)), ang, pl.m));
          }
        });
        return { shape: ribbon(pts, rs), plates, z: zsum / zn };
      };
      for (const sd of ["N", "F"]) {
        const S3 = k => J3[k + sd];
        const dFa = norm(sub(S3("hand"), S3("elb"))), dSh = norm(sub(S3("foot"), S3("knee"))), dFt = norm(sub(S3("toe"), S3("foot")));
        const handEnd = addv(S3("hand"), mul(dFa, 7));
        // deltoid cap sits on the shoulder as part of the arm
        const armRoot = sub(S3("sho"), mul(norm(sub(head, sho)), 1.6));
        const arm = chain([["ua", armRoot, S3("elb"), dFa], ["fa", S3("elb"), S3("hand"), null], ["hand", S3("hand"), handEnd, null]], sd);
        const dl = PLATES.ua.find(p => p.cap), shoP = P(addv(S3("sho"), mul(norm(sub(S3("elb"), S3("sho"))), 2.2)));
        arm.plates.unshift(plate(shoP, s * 3.6, s * 3.1, Math.atan2(P(S3("elb"))[1] - P(S3("sho"))[1], P(S3("elb"))[0] - P(S3("sho"))[0]), dl.m));
        items.push({ z: arm.z, draw: () => paint(arm.shape, true, arm.plates) });
        const leg = chain([["th", S3("hip"), S3("knee"), mul(dSh, -1)], ["sh", S3("knee"), S3("foot"), dFt]], sd);
        items.push({ z: leg.z + (J3._front ? 3 : 0), draw: () => paint(leg.shape, true, leg.plates) });
        // foot: heel behind the ankle, tapering to the toes
        const heel = addv(sub(S3("foot"), mul(dFt, 2.6)), mul(dSh, 1.2)), mid = addv(S3("foot"), mul(dFt, 3)), toe = S3("toe");
        const fpts = [heel, mid, toe].map(P);
        const foot = ribbon(fpts, [s * 1.6, s * 1.9, s * 1.15]);
        items.push({ z: fpts[1][2] + .1, draw: () => paint(foot, false, null) });
      }

      // head: cranium plus jaw, so the face direction reads without drawing a face
      {
        const hu = norm(sub(head, sho));
        const faceDir = J3._front ? [1, 0, 0] : norm(perp(sub(J3.face, head), hu), fwd);
        const hp = P(head), nk = P(sho);
        const hAng = Math.atan2(hp[1] - nk[1], hp[0] - nk[0]), hn = [-Math.sin(hAng), Math.cos(hAng)];
        const hw = Math.max(3.6 * s, s * Math.hypot(4.4 * (latS[0] * hn[0] + latS[1] * hn[1]), 5.1 * (fwdS[0] * hn[0] + fwdS[1] * hn[1])));
        const jaw = P(addv(addv(head, mul(faceDir, 3.3)), mul(hu, -3.9)));
        const fs = Math.hypot(...proj2(faceDir)); // how much of the face is in profile
        const jr = s * (2.5 + 0.5 * fs);
        const nose = P(addv(addv(head, mul(faceDir, 5.5)), mul(hu, -1.0)));
        const showNose = fs > .35;
        const cranium = () => { ctx.beginPath(); ctx.ellipse(hp[0], hp[1], 5.9 * s, hw, hAng, 0, Math.PI * 2); };
        const jawP = () => { ctx.beginPath(); ctx.ellipse(jaw[0], jaw[1], jr, jr * .85, hAng, 0, Math.PI * 2); };
        const noseP = () => { ctx.beginPath(); ctx.ellipse(nose[0], nose[1], s * 1.1, s * .8, hAng, 0, Math.PI * 2); };
        items.push({ z: hp[2], draw: () => {
          const parts = [cranium, jawP, ...(showNose ? [noseP] : [])];
          ctx.strokeStyle = col.ink; ctx.lineWidth = OL;
          parts.forEach(p => { p(); ctx.stroke(); });
          ctx.fillStyle = col.shade; parts.forEach(p => { p(); ctx.fill(); });
          parts.forEach(p => { ctx.save(); p(); ctx.clip(); ctx.translate(lightOff[0] * s * 1.4, lightOff[1] * s * 1.4); ctx.fillStyle = col.body; parts.forEach(q => { q(); ctx.fill(); }); ctx.restore(); });
        } });
      }

      // props
      for (const p of this.props) {
        if (p.kind === "kb") {
          const h = J3[p.j];
          let c3;
          if (p.mode === "on") c3 = addv(h, [0, 6.5, 0]);
          else if (p.mode === "arm") { const sd = p.j.slice(-1), e = J3["elb" + sd] || h; c3 = addv(h, mul(norm(sub(h, e)), 6.2)); }
          else c3 = addv(h, [0, -6.4, 0]);
          const c2 = P(c3), r = 4.4 * s, hc = P(h);
          items.push({ z: c2[2] + 0.5, draw: () => {
            ctx.strokeStyle = col.ink; ctx.lineWidth = lw * 2.6; ctx.beginPath(); ctx.moveTo(c2[0] - r * .55, c2[1] - r * .7);
            ctx.quadraticCurveTo(hc[0], hc[1] - r * .5, c2[0] + r * .55, c2[1] - r * .7); ctx.stroke();
            ctx.strokeStyle = col.kb; ctx.lineWidth = lw * 1.4; ctx.stroke();
            ctx.beginPath(); ctx.arc(c2[0], c2[1], r, 0, Math.PI * 2); ctx.fillStyle = col.kb; ctx.fill();
            ctx.strokeStyle = col.ink; ctx.lineWidth = lw; ctx.stroke();
            ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.arc(c2[0] - r * .35, c2[1] - r * .35, r * .22, 0, Math.PI * 2); ctx.fill();
          } });
        } else if (p.kind === "strap") {
          const end = J3[p.at], anc = p.anc(J3);
          p.rope.step(anc, addv(end, [0, 2.6, 0]));
          const pts = p.rope.p.map(P), e2 = P(end);
          items.push({ z: e2[2] + 0.3, draw: () => {
            ctx.strokeStyle = col.strap; ctx.lineWidth = Math.max(1, s * 0.9); ctx.lineCap = "round";
            ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke();
            ctx.beginPath(); ctx.arc(e2[0], e2[1], 2.9 * s, 0, Math.PI * 2);
            ctx.strokeStyle = col.ink; ctx.lineWidth = s * 1.5 + lw; ctx.stroke();
            ctx.strokeStyle = col.ring; ctx.lineWidth = s * 1.2; ctx.stroke();
            const a2 = pts[0], bl = P(addv(anc, [0, 0, -9])), br = P(addv(anc, [0, 0, 9]));
            ctx.strokeStyle = col.anchor; ctx.lineWidth = Math.max(1.5, s * 1.4); ctx.beginPath(); ctx.moveTo(bl[0], bl[1]); ctx.lineTo(br[0], br[1]); ctx.stroke();
            ctx.fillStyle = col.anchor; ctx.beginPath(); ctx.arc(a2[0], a2[1], s * .8, 0, Math.PI * 2); ctx.fill();
          } });
        } else if (p.kind === "band") {
          p.rope.step(p.pt(p.f, J3), p.pt(p.t, J3));
          const pts = p.rope.p.map(P), z = pts.reduce((a, q) => a + q[2], 0) / pts.length;
          const tns = Math.max(0, Math.min(1, (p.rope.tension - 1) * 1.6));
          items.push({ z: z + 0.2, draw: () => {
            const wdt = s * 1.5 / Math.sqrt(1 + tns);
            const path = () => { ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); };
            ctx.lineCap = "round"; ctx.lineJoin = "round";
            ctx.strokeStyle = col.ink; ctx.lineWidth = wdt + lw * 1.4; path(); ctx.stroke();
            ctx.strokeStyle = col.band; ctx.globalAlpha = 1 - tns * 0.25; ctx.lineWidth = wdt; path(); ctx.stroke(); ctx.globalAlpha = 1;
          } });
        } else if (p.kind === "anchor") {
          const a = P(p.p);
          items.push({ z: a[2], draw: () => { const r = s * 2.2; ctx.fillStyle = col.anchor; ctx.fillRect(a[0] - r, a[1] - r, r * 2, r * 2); ctx.strokeStyle = col.ink; ctx.lineWidth = lw; ctx.strokeRect(a[0] - r, a[1] - r, r * 2, r * 2); } });
        }
      }

      // floor shadow: footprint of the body projected onto the ground plane
      let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
      for (const k of ["hip", "sho", "head", "footN", "footF", "toeN", "toeF", "handN", "handF", "kneeN", "kneeF"]) {
        const g = P([J3[k][0], 0, J3[k][2]]); mnx = Math.min(mnx, g[0]); mxx = Math.max(mxx, g[0]); mny = Math.min(mny, g[1]); mxy = Math.max(mxy, g[1]);
      }
      ctx.fillStyle = col.floor; ctx.globalAlpha = 0.07;
      ctx.beginPath(); ctx.ellipse((mnx + mxx) / 2, (mny + mxy) / 2, (mxx - mnx) / 2 + 8 * s, (mxy - mny) / 2 + 3 * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;

      items.sort((a, b) => a.z - b.z).forEach(it => it.draw());
    }
  }
  window.Figure = Figure;
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => FIGS.forEach(f => { if (f.colors) f.colors(); }));
})();
