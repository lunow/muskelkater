/* Muskelkater – plan generation and timeline */
const GOALS = {
  mob: { label: "Mobility & recovery", de: "Beweglichkeit & Regeneration", params: "Slow drills · 45–60 s stretch holds", target: "Slow and controlled · breathe" },
  hyp: { label: "Muscle growth", de: "Muskelaufbau", params: "8–15 reps · 1–3 reps in reserve · 60–120 s rest", target: "8–15 reps · 3 s down · stop 1–3 reps before failure" },
  end: { label: "Muscular endurance", de: "Muskelausdauer", params: "15–25+ reps · circuits · 20–60 s rest", target: "Steady pace · 15–25+ reps · about 60–70 % effort" }
};

function mulberry32(a) {
  return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function phaseSplit(min, goal) {
  const T = min * 60;
  let w, c;
  if (goal === "mob") { w = clamp(T * 0.2, 180, 600); c = clamp(T * 0.3, 180, 900); }
  else { w = clamp(T * 0.15, 120, 480); c = clamp(T * 0.13, 90, 420); } // short sessions keep more time for training
  w = Math.round(w / 30) * 30; c = Math.round(c / 30) * 30;
  return { warm: w, main: T - w - c, cool: c };
}

function available(ex, cfg) {
  if (ex.eq === "bw") return true;
  if (ex.eq === "rings") return cfg.rings;
  if (ex.eq === "band") return cfg.band;
  if (ex.eq === "kb") return cfg.kg.length > 0;
  return false;
}
const isFull = cfg => cfg.regions.includes("full");
function relevance(ex, cfg) {
  if (isFull(cfg)) return 1 + (ex.r.includes("full") ? 0.5 : 0);
  return ex.r.filter(r => cfg.regions.includes(r)).length;
}

function rankMain(cfg, rng) {
  const kindKey = cfg.goal === "mob" ? "mob" : "main";
  let pool = EX.filter(e => e.kind.includes(kindKey) && available(e, cfg) && (kindKey === "mob" || (e.goals || []).includes(cfg.goal)));
  const order = isFull(cfg) ? ["legs", "chest", "back", "core", "legs", "shoulders", "back", "arms", "chest", "core"] : cfg.regions;
  const picks = [], usedPat = {}, eqCount = {};
  for (let i = 0; i < 30 && pool.length; i++) {
    const reg = order[i % order.length];
    let c = pool.filter(e => e.r.includes(reg));
    if (!c.length) c = pool.filter(e => relevance(e, cfg) > 0);
    if (!c.length) c = pool;
    let best = null, bs = -1e9;
    for (const e of c) {
      let s = rng() * 1.6 + relevance(e, cfg) * 0.3;
      if (e.eq !== "bw") s += 1.3;
      s -= (eqCount[e.eq] || 0) * 0.35;
      if (e.pat && usedPat[e.pat]) s -= 1.2;
      if (e.adv) s -= 0.9;
      if (s > bs) { bs = s; best = e; }
    }
    picks.push(best.id);
    pool = pool.filter(e => e !== best);
    if (best.pat) usedPat[best.pat] = 1;
    eqCount[best.eq] = (eqCount[best.eq] || 0) + 1;
  }
  return picks;
}

/* Warm-up: mostly pulse raisers (heart rate up first), easiest first, with a few mobility and
   activation drills for today's focus slotted in between. Nothing that the main block already uses. */
function rankWarm(cfg, rng, exclude = new Set()) {
  const pool = EX.filter(e => e.kind.includes("warm") && available(e, cfg) && !exclude.has(e.id));
  const mob = cfg.goal === "mob";
  const sortBy = (arr, f) => arr.map(e => [f(e), e]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  const raisers = sortBy(pool.filter(e => e.role === "raise" && (!mob || (e.inten || 1) <= 2)),
    e => rng() * 2 + relevance(e, cfg) * 0.4 + (mob && e.inten === 1 ? 1 : 0));
  const prep = sortBy(pool.filter(e => e.role !== "raise"), e => relevance(e, cfg) * 2 + rng() * 1.5 + (e.r.includes("full") ? 0.4 : 0));
  const n = Math.max(3, Math.round(phaseSplit(cfg.minutes, cfg.goal).warm / 48));
  const nR = Math.min(raisers.length, mob ? Math.ceil(n / 3) : Math.ceil(n * 2 / 3));
  const R = raisers.slice(0, nR).sort((a, b) => (a.inten || 1) - (b.inten || 1)), P = prep.slice(0, n - nR);
  // pattern: two raisers, one drill (mobility goal: one raiser, two drills); the last raiser ends the warm-up
  const out = [], rq = [...R], pq = [...P], per = mob ? [1, 2] : [2, 1];
  while (rq.length || pq.length) {
    for (let i = 0; i < per[0] && rq.length; i++) out.push(rq.shift());
    for (let i = 0; i < per[1] && pq.length && (rq.length || mob); i++) out.push(pq.shift());
    if (!rq.length) { out.push(...pq.splice(0)); }
  }
  if (!mob && out.length > 1 && out[out.length - 1].role !== "raise") { // finish on the brisk one
    const j = out.map(e => e.role).lastIndexOf("raise"); if (j >= 0) out.push(...out.splice(j, 1));
  }
  // spares for swaps and odd fits
  const spare = [...raisers.slice(nR), ...prep.slice(n - nR)];
  return [...out, ...spare].map(e => e.id);
}

function rankCool(cfg, rng) {
  return EX.filter(e => e.kind.includes("str") && available(e, cfg))
    .map(e => [relevance(e, cfg) * 2 + rng() * 1.5, e]).sort((a, b) => b[0] - a[0]).map(x => x[1].id);
}

function pickKg(ex, cfg, phase) {
  if (ex.eq !== "kb" || !cfg.kg.length) return null;
  const k = [...cfg.kg].sort((a, b) => a - b), n = k.length;
  let i = ex.load === "heavy" ? n - 1 : ex.load === "light" ? 0 : Math.round((n - 1) / 2);
  if (cfg.goal === "end" || phase !== "main") i = Math.max(0, i - 1);
  if (cfg.goal === "mob") i = 0;
  return k[i];
}

function targetFor(ex, phase, goal) {
  if (phase === "warm") return ex.hold ? "Easy hold" : "Easy pace · about 50 % effort";
  if (phase === "cool") return "Hold · breathe slowly · mild tension, never pain";
  if (goal === "mob") return GOALS.mob.target;
  if (ex.hold) return goal === "hyp" ? "Hold with maximum tension · good form first" : "Hold · steady breathing";
  return GOALS[goal].target;
}

/* Timeline segments: {phase, type: prep|work|rest, ex, dur, sub, side, next} */
function workSegs(ex, phase, w, uniW, sw, sub, cfg, alt) {
  const kg = pickKg(ex, cfg, phase), target = targetFor(ex, phase, cfg.goal);
  const base = { phase, type: "work", ex, kg, target };
  if (!ex.uni) return [{ ...base, dur: w, sub }];
  const s = sub ? sub + " · " : "";
  if (alt) return [{ ...base, dur: Math.round(w / 2), sub: s + "Left side" }, { ...base, dur: w - Math.round(w / 2), sub: s + "Right side", side2: 1 }];
  return [{ ...base, dur: uniW, sub: s + "Left side" }, { phase, type: "rest", ex, next: ex, dur: sw, sub: "Switch sides", sw: 1 }, { ...base, dur: uniW, sub: s + "Right side", side2: 1 }];
}

function fillSimple(ids, T, phase, o, cfg) {
  const slot = ex => (ex.uni ? o.uniWork * 2 + o.sw : o.work) + o.trans;
  const items = []; let sum = 0, i = 0;
  const max = o.repeat ? 60 : ids.length;
  while (ids.length && i < max) {
    const ex = EXM[ids[i % ids.length]], s = slot(ex);
    if (items.length && sum + s > T * 1.06) break;
    items.push(ex); sum += s; i++;
    if (sum >= T) break;
  }
  const transTotal = items.length * o.trans;
  const workBase = sum - transTotal;
  const f = Math.max(0.5, (T - transTotal) / workBase);
  const segs = [];
  items.forEach((ex, j) => {
    const w = Math.round(o.work * f), uw = Math.round(o.uniWork * f);
    segs.push(...workSegs(ex, phase, w, uw, o.sw, "", cfg));
    segs.push({ phase, type: "rest", dur: o.trans, sub: "Next up", next: items[j + 1] || null });
  });
  fixTotal(segs, T);
  return { segs, items: items.map(ex => ({ ex, meta: ex.uni ? `${Math.round(o.uniWork * f)} s each side` : `${Math.round(o.work * f)} s` })) };
}

function fixTotal(segs, T) {
  const sum = segs.reduce((a, s) => a + s.dur, 0);
  const last = [...segs].reverse().find(s => s.type === "rest" && !s.sw) || segs[segs.length - 1];
  if (!last) return;
  const want = last.dur + (T - sum);
  last.dur = Math.max(3, want);
  if (want < 3) { const w = segs.filter(s => s.type === "work").sort((a, b) => b.dur - a.dur)[0]; if (w) w.dur += want - 3; }
}

/* ---------- Training block formats ---------- */
const FORMATS = {
  straight: { label: "Straight sets", de: "Klassische Sätze", desc: "All sets of one exercise, then move on",
    why: "Straight sets let you rest fully between sets of the same exercise, which keeps the load and the rep quality high." },
  superset: { label: "Supersets", de: "Supersätze", desc: "Two exercises for different muscles, alternated",
    why: "Pairing exercises for different muscles as supersets saves time without reducing total work (Robbins et al., 2010)." },
  circuit: { label: "Circuit", de: "Zirkeltraining", desc: "One set per station, then repeat the round",
    why: "A circuit moves through every station before repeating, so each muscle recovers while the others work." },
  single: { label: "Every exercise once", de: "Jede Übung nur einmal", desc: "A long chain of exercises, none repeats",
    why: "Every exercise once trades repeated sets for variety: many movements, one hard set each. The weekly total still adds up if you train several times a week." }
};
const DEFAULT_FORMAT = { hyp: "superset", end: "circuit" };
const formatOf = cfg => cfg.goal === "mob" ? null : (FORMATS[cfg.format] ? cfg.format : DEFAULT_FORMAT[cfg.goal]);

/* Work and rest by goal. alt: unilateral exercises switch sides inside one work block */
const PARAMS = {
  hyp: { W: 45, UW: 35, SW: 5, alt: false, sets: 3, setRest: 90, trans: 20, roundRest: 75, stationRest: 20, singleW: 50, singleRest: 40, cap: 150 },
  end: { W: 40, UW: 20, SW: 0, alt: true, sets: 3, setRest: 30, trans: 15, roundRest: 60, stationRest: 20, singleW: 40, singleRest: 20, cap: 90 }
};

function seqStraight(exs, P, cfg) {
  const segs = [];
  exs.forEach((ex, i) => {
    for (let s = 1; s <= P.sets; s++) {
      segs.push(...workSegs(ex, "main", P.W, P.UW, P.SW, `Set ${s} of ${P.sets}`, cfg, P.alt));
      const last = s === P.sets;
      segs.push({ phase: "main", type: "rest", dur: P.setRest, kind: "set", sub: last ? "Rest · next exercise" : "Rest between sets", next: last ? exs[i + 1] || null : ex });
    }
  });
  return segs;
}
function seqSuperset(exs, P, cfg) {
  const segs = [];
  for (let i = 0, g = 0; i < exs.length; i += 2, g++) {
    const pair = exs.slice(i, i + 2), label = (pair.length > 1 ? "Superset " : "Block ") + "ABCDEFGH"[g];
    for (let s = 1; s <= P.sets; s++) {
      pair.forEach((ex, j) => {
        segs.push(...workSegs(ex, "main", P.W, P.UW, P.SW, `Set ${s} of ${P.sets}`, cfg, P.alt).map(x => ({ ...x, group: label })));
        if (j < pair.length - 1) segs.push({ phase: "main", type: "rest", dur: P.trans, kind: "trans", sub: "Superset · next", next: pair[j + 1], group: label });
      });
      const nxt = s < P.sets ? pair[0] : exs[i + 2] || null;
      segs.push({ phase: "main", type: "rest", dur: P.roundRest, kind: "set", sub: s < P.sets ? "Rest between rounds" : "Rest · next exercise", next: nxt, group: label });
    }
  }
  return segs;
}
function seqCircuit(exs, P, cfg, rounds) {
  const segs = [], label = `Circuit · ${rounds} ${rounds === 1 ? "round" : "rounds"}`;
  for (let r = 1; r <= rounds; r++) {
    exs.forEach((ex, j) => {
      segs.push(...workSegs(ex, "main", P.W, P.UW, P.SW, `Round ${r} of ${rounds}`, cfg, true).map(x => ({ ...x, group: label })));
      if (j < exs.length - 1) segs.push({ phase: "main", type: "rest", dur: P.stationRest, kind: "trans", sub: "Next station", next: exs[j + 1], group: label });
    });
    segs.push({ phase: "main", type: "rest", dur: P.roundRest, kind: "set", sub: r < rounds ? "Rest between rounds" : "Circuit done", next: r < rounds ? exs[0] : null, group: label });
  }
  return segs;
}
function seqSingle(exs, P, cfg) {
  const segs = [];
  exs.forEach((ex, i) => {
    segs.push(...workSegs(ex, "main", P.singleW, Math.round(P.singleW * 0.75), P.SW, `${i + 1} of ${exs.length}`, cfg, P.alt));
    segs.push({ phase: "main", type: "rest", dur: P.singleRest, kind: "set", sub: "Next exercise", next: exs[i + 1] || null });
  });
  return segs;
}
const total = segs => segs.reduce((a, s) => a + s.dur, 0);

/* Grow rests (then work) to fill the block exactly, within sensible limits */
function stretch(segs, T, P) {
  let left = T - total(segs);
  if (left < 0) { // slightly over: trim the longer rests, never below 70 %
    const rests = segs.filter(s => s.type === "rest" && s.kind === "set");
    const room = rests.reduce((a, s) => a + Math.round(s.dur * 0.3), 0);
    const f = Math.min(1, -left / (room || 1));
    rests.forEach(s => { s.dur -= Math.round(s.dur * 0.3 * f); });
    return;
  }
  if (left === 0) return;
  const rests = segs.filter(s => s.type === "rest" && s.kind === "set");
  const restRoom = rests.reduce((a, s) => a + Math.max(0, Math.min(P.cap, s.dur * 2) - s.dur), 0);
  if (restRoom > 0) {
    const f = Math.min(1, left / restRoom);
    rests.forEach(s => { const add = Math.round((Math.min(P.cap, s.dur * 2) - s.dur) * f); s.dur += add; left -= add; });
  }
  if (left > 0) {
    const works = segs.filter(s => s.type === "work");
    const room = works.reduce((a, s) => a + Math.round(s.dur * 0.25), 0);
    const f = Math.min(1, left / (room || 1));
    works.forEach(s => { const add = Math.round(s.dur * 0.25 * f); s.dur += add; left -= add; });
  }
}

function buildMain(ids, T, cfg) {
  const fmt = formatOf(cfg);
  let P = PARAMS[cfg.goal];
  const exs = ids.map(id => EXM[id]);
  let best = null;
  if (fmt === "circuit") {
    for (let k = Math.min(6, exs.length); k >= 3; k--) for (let r = 1; r <= 16; r++) {
      const segs = seqCircuit(exs.slice(0, k), P, cfg, r), t = total(segs);
      if (t > T * 1.04) break;
      const score = t / T + (r >= 2 ? 1 : 0) + k * 0.01;
      if (!best || score > best.score) best = { segs, n: k, score, rounds: r };
    }
  } else {
    const seq = fmt === "straight" ? seqStraight : fmt === "superset" ? seqSuperset : seqSingle;
    // short blocks: keep at least two exercises (one full superset) by dropping to two sets, then shorter rests
    const minN = Math.min(exs.length, fmt === "single" ? 3 : 2);
    const short = (V, f) => ({ ...V, setRest: Math.round(P.setRest * f), roundRest: Math.round(P.roundRest * f), trans: Math.round(P.trans * Math.max(.75, f)) });
    const variants = fmt === "single" ? [P] : [P, short(P, .67), { ...P, sets: 2 }, short({ ...P, sets: 2 }, .67), short({ ...P, sets: 2 }, .5)];
    for (const V of variants) {
      let found = null;
      for (let n = exs.length; n >= 1; n--) {
        const segs = seq(exs.slice(0, n), V, cfg);
        if (total(segs) <= T * 1.04) { found = { segs, n }; break; }
      }
      if (found && (!best || found.n > best.n)) { best = found; P = V; }
      if (best && best.n >= minN) break;
    }
    // still one short: one-sided exercises take twice the time, so move two-sided ones to the front
    if (best && best.n < minN && exs.some(e => e.uni)) {
      const V = variants[variants.length - 1], order = [...exs.filter(e => !e.uni), ...exs.filter(e => e.uni)];
      const segs = seq(order.slice(0, minN), V, cfg);
      if (total(segs) <= T * 1.04) { exs.splice(0, exs.length, ...order); best = { segs, n: minN }; P = V; }
    }
    // every exercise once: if the pool is too small for the time, run the chain again in reverse
    if (fmt === "single" && best && best.n === exs.length && total(best.segs) < T * 0.8) {
      let chain = [...exs], pass = 1;
      while (pass < 6) {
        const nextPass = pass % 2 ? [...exs].reverse() : [...exs];
        const trial = seqSingle([...chain, ...nextPass], P, cfg);
        if (total(trial) > T * 1.04) {
          for (let n = nextPass.length; n >= 1; n--) { const t2 = seqSingle([...chain, ...nextPass.slice(0, n)], P, cfg); if (total(t2) <= T * 1.04) { chain = [...chain, ...nextPass.slice(0, n)]; break; } }
          break;
        }
        chain = [...chain, ...nextPass]; pass++;
      }
      best = { segs: seqSingle(chain, P, cfg), n: exs.length, passes: Math.ceil(chain.length / exs.length) };
    }
  }
  if (!best) best = { segs: fmt === "circuit" ? seqCircuit(exs.slice(0, 3), P, cfg, 1) : seqStraight(exs.slice(0, 1), { ...P, sets: 2 }, cfg), n: fmt === "circuit" ? 3 : 1, rounds: 1 };
  stretch(best.segs, T, P);
  fixTotal(best.segs, T);
  // plan rows: one per exercise, with the real (stretched) durations
  const used = exs.slice(0, best.n), items = [];
  for (const ex of used) {
    const ws = best.segs.filter(s => s.type === "work" && s.ex === ex);
    const sets = ws.filter(s => !s.side2).length;
    const side = ex.uni && ws.some(s => s.side2);
    const dur = ws[0].dur;
    const per = `${dur} s${side ? " each side" : ""}`;
    const meta = fmt === "single" ? `${per} · once` : fmt === "circuit" ? `${per} per station` : `${sets} sets × ${per}`;
    items.push({ ex, group: ws[0].group, meta });
  }
  const rests = best.segs.filter(s => s.type === "rest" && s.kind === "set").map(s => s.dur);
  const avg = rests.length ? Math.round(rests.reduce((a, b) => a + b, 0) / rests.length / 5) * 5 : 0;
  if (best.passes > 1) return { segs: best.segs, items, format: fmt,
    note: `Only ${exs.length} different exercises fit this equipment and focus, so the chain runs ${best.passes} times` };
  const note = { straight: `${avg} s rest between sets`, superset: `${avg} s rest after each pair`, circuit: `${avg} s rest between rounds`, single: `${avg} s between exercises` }[fmt];
  return { segs: best.segs, items, note, format: fmt };
}

function buildPlan(cfg, lists) {
  const split = phaseSplit(cfg.minutes, cfg.goal);
  const mob = cfg.goal === "mob";
  let main;
  if (cfg.goal !== "mob") main = buildMain(lists.main, split.main, cfg);
  else main = fillSimple(lists.main, split.main, "main", { work: 60, uniWork: 40, sw: 5, trans: 10, repeat: true }, cfg);
  // every exercise appears in one phase only
  const inMain = new Set(main.items.map(i => i.ex.id));
  const warm = fillSimple(lists.warm.filter(id => !inMain.has(id)), split.warm, "warm", { work: 40, uniWork: 25, sw: 3, trans: 8 }, cfg);
  const taken = new Set([...inMain, ...warm.items.map(i => i.ex.id)]);
  const cool = fillSimple(lists.cool.filter(id => !taken.has(id)), split.cool, "cool", { work: mob ? 60 : 40, uniWork: mob ? 45 : 30, sw: 5, trans: 8 }, cfg);
  // link phase transitions to the next phase's first exercise
  const link = (segs, nextEx) => { const r = [...segs].reverse().find(s => s.type === "rest" && !s.sw); if (r && !r.next) { r.next = nextEx; r.sub = "Next phase"; } };
  link(warm.segs, main.segs.find(s => s.type === "work")?.ex);
  link(main.segs, cool.segs.find(s => s.type === "work")?.ex);
  const lastRest = cool.segs[cool.segs.length - 1];
  if (lastRest && lastRest.type === "rest" && !lastRest.next) { lastRest.sub = "Almost done"; }
  const first = warm.segs.find(s => s.type === "work");
  const timeline = [{ phase: "warm", type: "prep", dur: 10, sub: "Get ready", next: first.ex }, ...warm.segs, ...main.segs, ...cool.segs];
  return { cfg, lists, split, warm, main, cool, timeline, total: timeline.reduce((a, s) => a + s.dur, 0) };
}

function generate(cfg, seed) {
  const rng = mulberry32(seed);
  const main = rankMain(cfg, rng), split = phaseSplit(cfg.minutes, cfg.goal);
  const used = cfg.goal === "mob" ? fillSimple(main, split.main, "main", { work: 60, uniWork: 40, sw: 5, trans: 10, repeat: true }, cfg) : buildMain(main, split.main, cfg);
  const exclude = new Set(used.items.map(i => i.ex.id));
  return buildPlan(cfg, { warm: rankWarm(cfg, rng, exclude), main, cool: rankCool(cfg, rng) });
}

/* Replace one exercise with the next best alternative */
function swapExercise(plan, phase, id) {
  const key = phase === "main" ? "main" : phase;
  const list = plan.lists[key];
  const ex = EXM[id], cfg = plan.cfg;
  const kindKey = phase === "warm" ? "warm" : phase === "cool" ? "str" : cfg.goal === "mob" ? "mob" : "main";
  const used = new Set([...plan.lists.warm, ...plan.lists.main, ...plan.lists.cool]);
  const shown = new Set([...plan.warm.items, ...plan.main.items, ...plan.cool.items].map(i => i.ex.id));
  const cands = EX.filter(e => e.kind.includes(kindKey) && available(e, cfg) && !shown.has(e.id) && e.id !== id &&
    (kindKey !== "main" || (e.goals || []).includes(cfg.goal)) && (kindKey !== "warm" || e.role === ex.role || !ex.role));
  if (!cands.length) return null;
  const sc = e => e.r.filter(r => ex.r.includes(r)).length * 2 + (e.pat && e.pat === ex.pat ? 2 : 0) + (used.has(e.id) ? -0.5 : 0) + Math.random();
  cands.sort((a, b) => sc(b) - sc(a));
  const lists = { warm: [...plan.lists.warm], main: [...plan.lists.main], cool: [...plan.lists.cool] };
  const i = lists[key].indexOf(id);
  const j = lists[key].indexOf(cands[0].id);
  if (j >= 0) [lists[key][i], lists[key][j]] = [lists[key][j], lists[key][i]];
  else lists[key][i] = cands[0].id;
  return buildPlan(cfg, lists);
}
