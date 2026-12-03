/* Muskelkater – abstract figure engine and muscle map */
const DEG = 180 / Math.PI;
/* Segment lengths from standard anthropometric ratios (Drillis & Contini) for a body height of about 86 units:
   hip-to-shoulder 0.29 H, upper arm 0.19 H, forearm 0.15 H, thigh and shank about 0.25 H each, shoulder width 0.26 H. */
const LEN = { torso: 26, neck: 10.5, ua: 16, fa: 12.8, th: 22, sh: 21, foot: 9, sw: 11, hw: 4.6 };
const dir = (a, m) => [(m ? -1 : 1) * Math.sin(a / DEG), Math.cos(a / DEG)];
const add = (p, v, s) => [p[0] + v[0] * s, p[1] + v[1] * s];
const smooth = u => u * u * (3 - 2 * u);

const BASE_S = { t: 180, hd: null, sp: 0, uN: 6, fN: 14, uF: -6, fF: 2, tN: 0, sN: 0, tF: 0, sF: 0, ftN: null, ftF: null, dx: 0, dy: 0, rot: 0, suN: 1, sfN: 1, suF: 1, sfF: 1, stN: 1, ssN: 1, stF: 1, ssF: 1, auN: 0, afN: 0, auF: 0, afF: 0, atN: 0, asN: 0, atF: 0, asF: 0, ik: {} };
const BASE_F = { ...BASE_S, uN: 10, fN: 6, uF: 10, fF: 6, tN: 3, sN: 2, tF: 3, sF: 2 };

function frames(anim) {
  if (anim._f) return anim._f;
  let prev = { ...(anim.v === "f" ? BASE_F : BASE_S) };
  anim._f = anim.k.map(k => {
    const f = { ...prev, ...k, ik: { ...prev.ik, ...(k.ik || {}) } };
    if (k.t !== undefined && k.hd === undefined && prev.hd === null) f.hd = null;
    prev = f;
    return f;
  });
  return anim._f;
}

function lerpPose(a, b, u) {
  const p = {};
  for (const k in a) {
    if (k === "ik") continue;
    if (k === "hd") { const x = a.hd ?? a.t, y = b.hd ?? b.t; p.hd = x + (y - x) * u; continue; }
    if (k === "ftN" || k === "ftF") {
      const s = k.slice(-1);
      if (a[k] == null && b[k] == null) { p[k] = null; continue; }
      const x = a[k] ?? a["s" + s] + 90, y = b[k] ?? b["s" + s] + 90;
      p[k] = x + (y - x) * u; continue;
    }
    p[k] = a[k] + (b[k] - a[k]) * u;
  }
  p.ik = {};
  const keys = new Set([...Object.keys(a.ik), ...Object.keys(b.ik)]);
  for (const k of keys) {
    const x = a.ik[k], y = b.ik[k];
    if (Array.isArray(x) && Array.isArray(y)) p.ik[k] = [x[0] + (y[0] - x[0]) * u, x[1] + (y[1] - x[1]) * u, x[2] ?? y[2]];
    else p.ik[k] = x || y;
  }
  return p;
}

function sample(anim, time) {
  const F = frames(anim), n = F.length, d = anim.d || 3;
  if (n === 1) return lerpPose(F[0], F[0], 0);
  const ph = ((time % d) + d) % d / d;
  if (anim.loop) {
    const x = ph * (n - 1), i = Math.min(Math.floor(x), n - 2), u = x - i;
    return lerpPose(F[i], F[i + 1], anim.ease === "lin" ? u : smooth(u));
  }
  const u = (1 - Math.cos(ph * 2 * Math.PI)) / 2;
  const x = u * (n - 1), i = Math.min(Math.floor(x), n - 2);
  return lerpPose(F[i], F[i + 1], x - i);
}

function solveIK(base, tgt, l1, l2, sign, m) {
  let dx = tgt[0] - base[0]; const dy = tgt[1] - base[1];
  if (m) dx = -dx;
  const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.001);
  const th = Math.atan2(dx, dy) * DEG;
  const ca = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const a1 = th + sign * Math.acos(Math.max(-1, Math.min(1, ca))) * DEG;
  const ex = Math.sin(a1 / DEG) * l1, ey = Math.cos(a1 / DEG) * l1;
  return [a1, Math.atan2(dx - ex, dy - ey) * DEG];
}

/* Stance solver: a small 3D physics pass for wide and lateral stances (sumo, lateral lunge, Cossack).
   Feet stay planted, knees track the toes, the pelvis sinks until the legs reach the floor, and the
   trunk leans just enough to keep the centre of mass (Dempster segment masses) over the base of support.
   Ankle dorsiflexion is limited, so a deeper squat pushes the hips back and tips the chest forward.
   Keyframe fields: w half stance width, turn toe-out (deg), dep hip drop, side 0..1 shift over the near
   leg (far leg goes straight), heelF 0..1 far foot rolls onto the heel, lp preferred trunk lean (deg).
   Anim fields: arms "clasp" | "fwd" | "hang", load extra mass in the hands (fraction of body mass). */
const Stance = (() => {
  const v = (x, y, z) => [x, y, z];
  const ad = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
  const sb = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const ln = a => Math.hypot(a[0], a[1], a[2]);
  const nm = (a, fb = [1, 0, 0]) => { const l = ln(a); return l < 1e-6 ? fb : [a[0] / l, a[1] / l, a[2] / l]; };
  const LEG = LEN.th + LEN.sh, ARM = LEN.ua + LEN.fa, ANK = 2;
  const M = { head: .081, trunk: .497, ua: .028, fa: .022, th: .1, sh: .0465, ft: .0145 };

  // two-bone IK in 3D; the middle joint bends toward pole
  function ik(a, c, l1, l2, pole) {
    const d0 = sb(c, a), D = ln(d0), d = Math.min(Math.max(D, Math.abs(l1 - l2) + .01), l1 + l2 - .001);
    const u = nm(d0, [0, -1, 0]), x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const n = nm(sb(pole, ad([0, 0, 0], u, dt(pole, u))), [1, 0, 0]);
    return [ad(ad(a, u, x), n, h), ad(a, u, d)];
  }

  function feet(p) {
    const out = {};
    for (const s of ["N", "F"]) {
      const sg = s === "N" ? 1 : -1, tr = p.turn / DEG, h = [Math.cos(tr), 0, sg * Math.sin(tr)];
      const roll = s === "F" ? (p.heelF || 0) * 62 / DEG : 0;
      const td = [h[0] * Math.cos(roll), Math.sin(roll), h[2] * Math.cos(roll)];
      const nup = ad(ad([0, 0, 0], [0, 1, 0], Math.cos(roll)), h, -Math.sin(roll)); // foot's own "up"
      const heel = [-2.6, 0, sg * p.w + (p.ox || 0)];
      const ank = ad(ad(heel, td, 2.6), nup, ANK);
      out[s] = { ank, td, h, heel, flat: roll < .2, mid: ad(heel, h, roll < .2 ? 5 : 1) };
    }
    return out;
  }

  function build(p, an, F, hx) {
    const hw = LEN.hw, reach = LEG * .985;
    // stand height: highest hip that both legs can reach
    const maxY = (hz, x) => Math.min(...["N", "F"].map(s => {
      const hp = [x, 0, hz + (s === "N" ? hw : -hw)], a = F[s].ank, r2 = reach * reach - (hp[0] - a[0]) ** 2 - (hp[2] - a[2]) ** 2;
      return r2 > 0 ? a[1] + Math.sqrt(r2) : a[1];
    }));
    const ox = p.ox || 0;
    let yh = maxY(ox, hx) - p.dep, hz = ox;
    if (p.side > 0) { // far leg straight: how far over the near foot can the pelvis travel at this height
      const a = F.F.ank, r2 = (LEG * .99) ** 2 - (hx - a[0]) ** 2 - (yh - a[1]) ** 2;
      const zmax = r2 > 0 ? a[2] + Math.sqrt(r2) + hw : 0;
      hz = ox + p.side * Math.max(0, zmax - ox);
    }
    yh = Math.min(yh, maxY(hz, hx));
    const hip = [hx, yh, hz], J = { hip };
    J.hipN = ad(hip, [0, 0, hw]); J.hipF = ad(hip, [0, 0, -hw]);
    let legX = 0, mlegs = 0, dorsi = 0;
    for (const s of ["N", "F"]) {
      const f = F[s], pole = f.flat ? nm(ad(f.h, [0, .15, 0])) : nm(ad(f.td, [0, .3, 0]));
      const [knee, foot] = ik(J["hip" + s], f.ank, LEN.th, LEN.sh, pole);
      J["knee" + s] = knee; J["foot" + s] = foot;
      J["toe" + s] = ad(foot, f.td, 6.4); J["ball" + s] = ad(foot, f.td, 4);
      legX += M.th * ad(J["hip" + s], sb(knee, J["hip" + s]), .433)[0] + M.sh * ad(knee, sb(foot, knee), .433)[0] + M.ft * f.mid[0];
      mlegs += M.th + M.sh + M.ft;
      if (f.flat) { const sh = sb(knee, foot); dorsi = Math.max(dorsi, Math.atan2(dt(sh, f.h), sh[1]) * DEG); }
    }
    // base of support: weighted toward the foot under the pelvis
    const wN = 1 / (Math.abs(hz - F.N.ank[2]) + 6) * (F.N.flat ? 1 : .2), wF = 1 / (Math.abs(hz - F.F.ank[2]) + 6) * (F.F.flat ? 1 : .2);
    const target = (F.N.mid[0] * wN + F.F.mid[0] * wF) / (wN + wF);
    const upper = lean => {
      const up = [Math.sin(lean / DEG), Math.cos(lean / DEG), 0], fw = [Math.cos(lean / DEG), -Math.sin(lean / DEG), 0];
      const U = {}; U.sho = ad(hip, up, LEN.torso); U.spc = ad(hip, up, LEN.torso / 2);
      const nd = nm(ad(up, [0, 1, 0], 1.4)); U.head = ad(U.sho, nd, LEN.neck);
      U.face = ad(ad(U.head, [1, 0, 0], 3.4), nd, 1);
      U.shoN = ad(U.sho, [0, 0, LEN.sw]); U.shoF = ad(U.sho, [0, 0, -LEN.sw]);
      for (const s of ["N", "F"]) {
        const sg = s === "N" ? 1 : -1, sh = U["sho" + s];
        let tgt, pole;
        if (an.arms === "fwd") { tgt = ad(sh, nm([1, -.12, -sg * .08]), ARM * .97); pole = [0, -1, sg * .3]; }
        else if (an.arms === "hang") { const dz = sh[2] - sg * 4.5; tgt = [sh[0] + 1.5, sh[1] - Math.sqrt(Math.max(0, (ARM * .97) ** 2 - dz * dz - 2.25)), sg * 4.5]; pole = [-.3, 0, sg]; }
        else { tgt = ad(ad(ad(U.sho, fw, 13), up, -5), [0, 0, sg * 3]); pole = ad(ad(ad([0, 0, 0], up, -1), fw, .5), [0, 0, sg * .6]); }
        const [elb, hand] = ik(sh, tgt, LEN.ua, LEN.fa, pole);
        U["elb" + s] = elb; U["hand" + s] = hand;
      }
      let x = M.trunk * U.spc[0] + M.head * U.head[0], m = M.trunk + M.head;
      for (const s of ["N", "F"]) {
        x += M.ua * (U["sho" + s][0] + U["elb" + s][0]) / 2 + M.fa * (U["elb" + s][0] + U["hand" + s][0]) / 2 + (an.load || 0) / 2 * U["hand" + s][0];
        m += M.ua + M.fa + (an.load || 0) / 2;
      }
      return { U, x, m };
    };
    // trunk lean that balances the body: Newton steps on the horizontal centre of mass
    let lean = p.lp || 0, com = 0, U;
    for (let i = 0; i < 6; i++) {
      const r = upper(lean); U = r.U; com = (legX + r.x) / (mlegs + r.m);
      const r2 = upper(lean + 1), c2 = (legX + r2.x) / (mlegs + r2.m), g = c2 - com;
      if (Math.abs(g) < 1e-5) break;
      lean = Math.max(-8, Math.min(75, lean + (target - com) / g));
    }
    const r = upper(lean); U = r.U; com = (legX + r.x) / (mlegs + r.m);
    const cost = .015 * (lean - (p.lp || 0)) ** 2 + 4 * Math.max(0, dorsi - 36) ** 2 + 300 * (com - target) ** 2 + .02 * hx * hx;
    return { J: Object.assign(J, U), cost };
  }

  function solve(anim, p) {
    const F = feet(p);
    let best = null, bx = 0;
    for (let x = -22; x <= 6; x += 2) { const r = build(p, anim, F, x); if (!best || r.cost < best.cost) { best = r; bx = x; } }
    let a = bx - 2, b = bx + 2; // golden-section refine, so the motion stays smooth frame to frame
    const g = .618;
    for (let i = 0; i < 14; i++) {
      const c = b - g * (b - a), d = a + g * (b - a);
      if (build(p, anim, F, c).cost < build(p, anim, F, d).cost) b = d; else a = c;
    }
    const W = build(p, anim, F, (a + b) / 2).J;
    // into the front-view convention: J = [lateral, -up], D = forward
    const J = {}, D = {};
    for (const k in W) { J[k] = [W[k][2], -W[k][1]]; D[k] = W[k][0]; }
    return { J, D, ang: {}, front: true };
  }
  return { solve };
})();

/* pose(): 2D joints J (the drawing plane) plus D, each joint's third coordinate.
   Side view: D is lateral (near side +, far side -). Front view: D is depth toward the viewer.
   Out-of-plane movement per segment: auN/afN (upper/fore arm), atN/asN (thigh/shin) in degrees,
   or a scale below 1, which is read as foreshortening. */
function pose(anim, p) {
  if (anim.solve === "stance") return Stance.solve(anim, p);
  const front = anim.v === "f", rel = anim.rel ? p.t - 180 : 0;
  const J = {}, D = {}, ang = {};
  const hd = p.hd ?? p.t;
  J.hip = [0, 0]; D.hip = 0;
  J.sho = add(J.hip, dir(p.t), LEN.torso); D.sho = 0;
  J.head = add(J.sho, dir(hd), LEN.neck); D.head = 0;
  J.spc = add([(J.hip[0] + J.sho[0]) / 2, (J.hip[1] + J.sho[1]) / 2], dir(p.t + 90), p.sp || 0); D.spc = 0;
  J.face = add(add(J.head, dir(hd - 90), front ? 0 : 3.4), dir(hd), 1); D.face = front ? 3.4 : 0;
  if (front) {
    const pr = dir(p.t - 90);
    J.shoN = add(J.sho, pr, LEN.sw); J.shoF = add(J.sho, pr, -LEN.sw);
    J.hipN = add(J.hip, pr, LEN.hw); J.hipF = add(J.hip, pr, -LEN.hw);
    D.shoN = D.shoF = D.hipN = D.hipF = 0;
  } else {
    J.shoN = J.shoF = J.sho; J.hipN = J.hipF = J.hip;
    D.shoN = LEN.sw; D.shoF = -LEN.sw; D.hipN = LEN.hw; D.hipF = -LEN.hw;
  }
  for (const s of ["N", "F"]) {
    ang["u" + s] = p["u" + s] + rel; ang["f" + s] = p["f" + s] + rel;
    ang["t" + s] = p["t" + s]; ang["s" + s] = p["s" + s];
  }
  // out-of-plane split of one segment: returns [in-plane length, out-of-plane length]
  const split = (L, sc, ab) => {
    if (ab) return [L * sc * Math.cos(ab / DEG), L * sc * Math.sin(ab / DEG)];
    if (sc < 1) return [L * sc, L * Math.sqrt(1 - sc * sc)];
    return [L * sc, 0];
  };
  const sgn = s => front ? 1 : (s === "N" ? 1 : -1);
  const seg = (from, to, a, L, sc, ab, s) => {
    const m = front && s === "F", [lp, lo] = split(L, sc, ab);
    J[to] = add(J[from], dir(a, m), lp); D[to] = D[from] + sgn(s) * lo;
  };
  const arm = s => {
    seg("sho" + s, "elb" + s, ang["u" + s], LEN.ua, p["su" + s], p["au" + s], s);
    seg("elb" + s, "hand" + s, ang["f" + s], LEN.fa, p["sf" + s], p["af" + s], s);
  };
  const leg = s => {
    const m = front && s === "F";
    seg("hip" + s, "knee" + s, ang["t" + s], LEN.th, p["st" + s], p["at" + s], s);
    seg("knee" + s, "foot" + s, ang["s" + s], LEN.sh, p["ss" + s], p["as" + s], s);
    const ft = p["ft" + s] ?? ang["s" + s] + 90;
    J["toe" + s] = add(J["foot" + s], dir(ft, m), front ? 3.5 : LEN.foot);
    J["ball" + s] = add(J["foot" + s], dir(ft, m), front ? 2 : 4.5);
    const fd = front ? 4 : 0;
    D["toe" + s] = D["foot" + s] + fd; D["ball" + s] = D["foot" + s] + fd / 2;
  };
  arm("N"); arm("F"); leg("N"); leg("F");

  const [rj, rx, ry] = anim.root || ["footN", 0, -2];
  const cx = rx + (p.dx || 0), cy = ry + (p.dy || 0);
  const ox = cx - J[rj][0], oy = cy - J[rj][1];
  for (const k in J) J[k] = [J[k][0] + ox, J[k][1] + oy];

  for (const k of ["footN", "footF", "handN", "handF"]) {
    const tg = p.ik[k];
    if (!tg) continue;
    const s = k.slice(-1), isLeg = k[0] === "f", m = front && s === "F";
    const target = typeof tg === "string" ? J[tg] : tg;
    const sign = typeof tg !== "string" && tg[2] != null ? tg[2] : (isLeg ? 1 : -1);
    const base = isLeg ? J["hip" + s] : J["sho" + s];
    const l1 = isLeg ? split(LEN.th, p["st" + s], p["at" + s])[0] : split(LEN.ua, p["su" + s], p["au" + s])[0];
    const l2 = isLeg ? split(LEN.sh, p["ss" + s], p["as" + s])[0] : split(LEN.fa, p["sf" + s], p["af" + s])[0];
    const [a1, a2] = solveIK(base, target, l1, l2, sign, m);
    if (isLeg) { ang["t" + s] = a1; ang["s" + s] = a2; leg(s); }
    else { ang["u" + s] = a1; ang["f" + s] = a2; arm(s); }
  }
  if (p.rot) {
    const c = Math.cos(p.rot / DEG), sn = Math.sin(p.rot / DEG);
    for (const k in J) { const x = J[k][0] - cx, y = J[k][1] - cy; J[k] = [cx + x * c - y * sn, cy + x * sn + y * c]; }
    for (const k in ang) if (/^[uf][NF]$/.test(k)) ang[k] -= p.rot;
  }
  // toes never go through the floor: the foot pivots at the ankle until the toes rest on it
  for (const s of ["N", "F"]) {
    const A = J["foot" + s], T = J["toe" + s];
    if (T[1] <= -0.3 || A[1] > -0.3) continue;
    const dx = T[0] - A[0], dy = T[1] - A[1], L = Math.hypot(dx, dy) || 1, v = (-0.3 - A[1]) / L;
    if (Math.abs(v) > 1) continue;
    const nx = A[0] + Math.sign(dx || 1) * L * Math.sqrt(1 - v * v), ny = -0.3;
    const bx = J["ball" + s], bl = Math.hypot(bx[0] - A[0], bx[1] - A[1]) / L;
    J["toe" + s] = [nx, ny]; J["ball" + s] = [A[0] + (nx - A[0]) * bl, A[1] + (ny - A[1]) * bl];
  }
  return { J, D, ang, front };
}

/* Muscle → figure segment highlighting */
const SEG_OF = { chest: "torso", abs: "torso", obliques: "torso", upperBack: "torso", lats: "torso", lowerBack: "torso",
  shoulders: "ua", rearDelts: "ua", biceps: "ua", triceps: "ua", forearms: "fa",
  glutes: "th", quads: "th", hamstrings: "th", adductors: "th", hipFlexors: "th", calves: "sh" };

const SVGNS = "http://www.w3.org/2000/svg";
const mk = (tag, attrs, parent) => {
  const e = document.createElementNS(SVGNS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
};
const setLine = (el, a, b) => { el.setAttribute("x1", a[0].toFixed(2)); el.setAttribute("y1", a[1].toFixed(2)); el.setAttribute("x2", b[0].toFixed(2)); el.setAttribute("y2", b[1].toFixed(2)); };
const resolvePt = (J, x) => typeof x === "string" ? J[x] : x;

const FIGS = new Set();
class FigureSVG {
  constructor(host, ex, opts = {}) {
    this.opts = opts;
    this.svg = mk("svg", { viewBox: "-62 -116 124 122", class: "fig", "aria-hidden": "true" });
    host.appendChild(this.svg);
    mk("line", { x1: -62, y1: 0.8, x2: 62, y2: 0.8, class: "ground" }, this.svg);
    this.pb = mk("g", {}, this.svg);
    const limbSet = cls => {
      const g = mk("g", { class: cls }, this.svg);
      return { g, ua: mk("line", { class: "seg ua" }, g), fa: mk("line", { class: "seg fa" }, g), th: mk("line", { class: "seg th" }, g), sh: mk("line", { class: "seg sh" }, g), ft: mk("line", { class: "seg ft" }, g), hand: mk("circle", { r: 2.4, class: "hand" }, g) };
    };
    this.far = limbSet("far");
    const body = mk("g", { class: "body" }, this.svg);
    this.torso = mk("path", { class: "seg torso" }, body);
    this.neck = mk("line", { class: "seg neck" }, body);
    this.sbar = mk("line", { class: "seg bar" }, body);
    this.hbar = mk("line", { class: "seg bar" }, body);
    this.head = mk("circle", { r: 6, class: "head" }, body);
    this.face = mk("circle", { r: 1.3, class: "face" }, body);
    this.near = limbSet("near");
    this.pf = mk("g", {}, this.svg);
    this.time0 = performance.now() / 1000 + Math.random() * 2;
    this.set(ex);
    FIGS.add(this);
  }
  set(ex) {
    this.ex = ex;
    if (!ex) { this.svg.style.visibility = "hidden"; return; }
    this.svg.style.visibility = "";
    const a = ex.a, front = a.v === "f";
    this.svg.classList.toggle("front", front);
    const hl = {};
    for (const m of ex.sec || []) hl[SEG_OF[m]] = "hl2";
    for (const m of ex.prim || []) hl[SEG_OF[m]] = "hl1";
    for (const set of [this.far, this.near]) for (const s of ["ua", "fa", "th", "sh"]) set[s].setAttribute("class", "seg " + s + " " + (hl[s] || ""));
    this.torso.setAttribute("class", "seg torso " + (hl.torso || ""));
    this.sbar.style.display = this.hbar.style.display = front ? "" : "none";
    this.face.style.display = front ? "none" : "";
    // props
    this.pb.innerHTML = ""; this.pf.innerHTML = "";
    const pr = a.props || {};
    this.rings = (pr.rings ? pr.rings.at : []).map(at => ({ at, anchor: pr.rings.a, strap: mk("line", { class: "strap" }, this.pb), ring: mk("circle", { r: 2.7, class: "ring" }, this.pf) }));
    if (pr.rings) mk("line", { x1: pr.rings.a[0] - 7, y1: pr.rings.a[1], x2: pr.rings.a[0] + 7, y2: pr.rings.a[1], class: "bar-anchor" }, this.pb);
    this.bands = (pr.band || []).map(([f, t]) => ({ f, t, el: mk("line", { class: "band" }, this.pb) }));
    if (pr.anchor) mk("rect", { x: pr.anchor[0] - 2.2, y: pr.anchor[1] - 2.2, width: 4.4, height: 4.4, rx: 1, class: "anchor" }, this.pb);
    this.kbs = (pr.kb || []).map(j => {
      const g = mk("g", { class: "kb" }, this.pf);
      mk("path", { d: "M-3 -2.8 C-3.8 -8.6 3.8 -8.6 3 -2.8", class: "kb-h" }, g);
      mk("circle", { r: 4.4, class: "kb-b" }, g);
      return { j, g, mode: pr.kbMode || "hang" };
    });
    this.draw(0);
  }
  draw(time) {
    if (!this.ex) return;
    const a = this.ex.a, p = sample(a, time), { J, ang } = pose(a, p);
    for (const [set, s] of [[this.far, "F"], [this.near, "N"]]) {
      setLine(set.ua, J["sho" + s], J["elb" + s]); setLine(set.fa, J["elb" + s], J["hand" + s]);
      setLine(set.th, J["hip" + s], J["knee" + s]); setLine(set.sh, J["knee" + s], J["foot" + s]);
      setLine(set.ft, J["foot" + s], J["toe" + s]);
      set.hand.setAttribute("cx", J["hand" + s][0].toFixed(2)); set.hand.setAttribute("cy", J["hand" + s][1].toFixed(2));
    }
    this.torso.setAttribute("d", `M${J.hip[0].toFixed(2)} ${J.hip[1].toFixed(2)} Q${J.spc[0].toFixed(2)} ${J.spc[1].toFixed(2)} ${J.sho[0].toFixed(2)} ${J.sho[1].toFixed(2)}`);
    setLine(this.neck, J.sho, J.head);
    setLine(this.sbar, J.shoN, J.shoF); setLine(this.hbar, J.hipN, J.hipF);
    this.head.setAttribute("cx", J.head[0].toFixed(2)); this.head.setAttribute("cy", J.head[1].toFixed(2));
    this.face.setAttribute("cx", J.face[0].toFixed(2)); this.face.setAttribute("cy", J.face[1].toFixed(2));
    for (const r of this.rings) { const pt = J[r.at]; setLine(r.strap, r.anchor, pt); r.ring.setAttribute("cx", pt[0].toFixed(2)); r.ring.setAttribute("cy", (pt[1] - 0.5).toFixed(2)); }
    for (const b of this.bands) setLine(b.el, resolvePt(J, b.f), resolvePt(J, b.t));
    for (const k of this.kbs) {
      const h = J[k.j], s = k.j.slice(-1);
      const f = k.mode === "arm" ? ang["f" + s] || 0 : 0;
      const c = k.mode === "on" ? [h[0], h[1] - 6] : add(h, dir(f), 6.2);
      k.g.setAttribute("transform", `translate(${c[0].toFixed(2)} ${c[1].toFixed(2)}) rotate(${(-f).toFixed(1)})`);
    }
  }
  tick(now) {
    if (!this.svg.isConnected) { FIGS.delete(this); return; }
    const t = this.opts.clock ? this.opts.clock() : now - this.time0;
    this.draw(t);
  }
}
(function loop() {
  const now = performance.now() / 1000;
  for (const f of FIGS) f.tick(now);
  requestAnimationFrame(loop);
})();

/* Muscle map: front + back, abstract */
function muscleMap(prim = [], sec = []) {
  const st = k => prim.includes(k) ? "m1" : sec.includes(k) ? "m2" : "m0";
  const pair = (k, cx, x, y, rx, ry) => `<ellipse class="${st(k)}" cx="${cx - x}" cy="${y}" rx="${rx}" ry="${ry}"/><ellipse class="${st(k)}" cx="${cx + x}" cy="${y}" rx="${rx}" ry="${ry}"/>`;
  const base = cx => `<g class="mbase"><circle cx="${cx}" cy="10" r="6.5"/>
    <path d="M${cx - 12} 21 Q${cx} 17 ${cx + 12} 21 L${cx + 10} 44 Q${cx + 9} 55 ${cx + 9.5} 63 L${cx - 9.5} 63 Q${cx - 9} 55 ${cx - 10} 44 Z"/>
    <polyline points="${cx - 13},24 ${cx - 16},44 ${cx - 18},64" /><polyline points="${cx + 13},24 ${cx + 16},44 ${cx + 18},64" />
    <polyline points="${cx - 5},62 ${cx - 6.5},90 ${cx - 6.5},116" /><polyline points="${cx + 5},62 ${cx + 6.5},90 ${cx + 6.5},116" /></g>`;
  const F = 30, B = 92;
  return `<svg viewBox="0 0 122 128" class="mmap" role="img" aria-label="Muscle map: front and back">
  ${base(F)}
  ${pair("shoulders", F, 13, 24.5, 4, 4.2)}${pair("chest", F, 5.5, 28.5, 5.5, 4.5)}${pair("biceps", F, 14.8, 35, 2.6, 6)}${pair("forearms", F, 17, 52, 2.4, 7)}
  <rect class="${st("abs")}" x="${F - 4.2}" y="34" width="8.4" height="21" rx="3"/>${pair("obliques", F, 8.4, 46, 2.1, 7)}
  ${pair("hipFlexors", F, 4.6, 60.5, 2.8, 2.6)}${pair("quads", F, 6.4, 77, 3.7, 11)}${pair("adductors", F, 2.4, 71, 1.4, 6)}
  ${base(B)}
  <ellipse class="${st("upperBack")}" cx="${B}" cy="29" rx="6" ry="7.5"/>${pair("rearDelts", B, 13, 24.5, 4, 4.2)}${pair("lats", B, 7.4, 41, 3.6, 9)}
  ${pair("triceps", B, 14.8, 35, 2.6, 6)}${pair("forearms", B, 17, 52, 2.4, 7)}<rect class="${st("lowerBack")}" x="${B - 3.5}" y="47" width="7" height="12" rx="3"/>
  ${pair("glutes", B, 4.6, 65, 4.6, 4.6)}${pair("hamstrings", B, 6.2, 81, 3.4, 10)}${pair("calves", B, 6.4, 101, 3, 7)}
  <text x="${F}" y="126" class="mlabel">Front</text><text x="${B}" y="126" class="mlabel">Back</text></svg>`;
}
