/* Muskelkater – UI, plan view, library and player */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
};
const fmt = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
const fmtMin = s => { const m = Math.round(s / 60); return m + " min"; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const PHASE = { warm: "Warm-up", main: "Training", cool: "Stretch" };
const EQ_LABEL = { bw: "Bodyweight", rings: "Rings", band: "Band", kb: "Kettlebell" };

const ICONS = {
  bw: '<svg viewBox="0 0 24 24"><circle cx="12" cy="4.5" r="1.5"/><path d="m9 21 3-7 3 7"/><path d="m6 9 6 1.5L18 9"/><path d="M12 10.5V14"/></svg>',
  rings: '<svg viewBox="0 0 24 24"><path d="M7.5 2v10M16.5 2v10"/><circle cx="7.5" cy="16" r="4"/><circle cx="16.5" cy="16" r="4"/></svg>',
  band: '<svg viewBox="0 0 24 24"><path d="M5 7c4-3 10-3 14 0 3 2.5 3 7.5 0 10-4 3-10 3-14 0-3-2.5-3-7.5 0-10z"/><path d="M7 11c3-1.5 7-1.5 10 0"/></svg>',
  kb: '<svg viewBox="0 0 24 24"><path d="M8 10.5c-.5-6.5 8.5-6.5 8 0"/><circle cx="12" cy="15" r="6"/></svg>',
  swap: '<svg class="ic" viewBox="0 0 24 24"><path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/></svg>',
  more: '<svg class="ic" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1" class="fill"/><rect x="14" y="4" width="4" height="16" rx="1" class="fill"/>',
  play: '<polygon points="7 4 20 12 7 20 7 4" class="fill"/>'
};

/* ---------------- Settings ---------------- */
const cfg = Object.assign({ rings: true, band: true, kg: [8, 12, 16], regions: ["full"], goal: "hyp", format: null, minutes: 30 }, store.get("mk.cfg", {}));
let plan = null, seed = store.get("mk.seed", 1234);

function saveCfg() { store.set("mk.cfg", cfg); }

function renderSetup() {
  $$("[data-ic]").forEach(el => el.innerHTML = ICONS[el.dataset.ic]);
  $("#eq-rings").classList.toggle("on", cfg.rings);
  $("#eq-band").classList.toggle("on", cfg.band);
  $$(".kgs button").forEach(b => b.classList.toggle("on", cfg.kg.includes(+b.dataset.kg)));
  $("#eq-kb").classList.toggle("on", cfg.kg.length > 0);
  $("#regions").innerHTML = REGIONS.map(r => `<button type="button" class="chip ${cfg.regions.includes(r.id) ? "on" : ""}" data-r="${r.id}" aria-pressed="${cfg.regions.includes(r.id)}">${r.label}</button>`).join("");
  $("#goals").innerHTML = Object.entries(GOALS).map(([k, g]) => `<button type="button" class="goal ${cfg.goal === k ? "on" : ""}" data-g="${k}" aria-pressed="${cfg.goal === k}"><b>${g.label}</b><i>${g.de}</i><span>${g.params}</span></button>`).join("");
  renderFormats();
  $("#minutes-quick").innerHTML = [15, 20, 30, 45, 60].map(m => `<button type="button" data-m="${m}" class="${cfg.minutes === m ? "on" : ""}">${m}</button>`).join("");
  $("#minutes").value = cfg.minutes; $("#min-val").textContent = cfg.minutes;
  renderSplit($("#split-setup"), phaseSplit(cfg.minutes, cfg.goal));
  renderSummary();
}
function renderSplit(el, sp) {
  const T = sp.warm + sp.main + sp.cool;
  const keys = ["warm", "main", "cool"];
  el.innerHTML = `<div class="split-bar">${keys.map(k => `<span class="${k}" style="flex:${sp[k] / T}"></span>`).join("")}</div>
    <div class="split-legend">${keys.map(k => `<span>${PHASE[k]} <b>${fmtMin(sp[k])}</b></span>`).join("")}</div>`;
}

const FORMAT_DIAGRAM = { straight: ["AAA BBB", "CCC DDD"], superset: ["ABABAB", "CDCDCD"], circuit: ["ABCD", "ABCD", "ABCD"], single: ["ABCDEFG", "HIJKLMN"] };
function formatDiagram(k) {
  const rows = FORMAT_DIAGRAM[k], cls = { A: "blk b1", B: "blk b2" };
  const y0 = (40 - (rows.length * 10 - 4)) / 2;
  return `<svg viewBox="0 0 64 40" aria-hidden="true">${rows.map((r, ri) => [...r].map((c, i) => c === " " ? "" : `<rect x="${i * 9}" y="${y0 + ri * 10}" width="6" height="6" rx="1.5" class="${cls[c] || "blk"}"/>`).join("")).join("")}</svg>`;
}
function renderFormats() {
  const mob = cfg.goal === "mob", cur = formatOf(cfg);
  $("#formats").hidden = mob; $("#format-note").hidden = !mob;
  if (mob) return;
  $("#formats").innerHTML = Object.entries(FORMATS).map(([k, f]) => `<button type="button" class="format ${cur === k ? "on" : ""}" data-f="${k}" aria-pressed="${cur === k}">${formatDiagram(k)}<b>${f.label}${DEFAULT_FORMAT[cfg.goal] === k ? `<small>recommended</small>` : ""}</b><span>${f.desc}</span></button>`).join("");
}
$("#formats").onclick = e => { const b = e.target.closest("[data-f]"); if (!b) return; cfg.format = b.dataset.f; saveCfg(); renderSetup(); };

/* Live preview beside the form: shows the lead exercise this setup would pick */
let sumFig = null;
function renderSummary() {
  const g = GOALS[cfg.goal];
  const preview = generate(cfg, seed);
  const lead = (preview.main.items[0] || preview.warm.items[0]).ex;
  if (!sumFig) sumFig = new Figure($("#sum-fig"), lead);
  else if (sumFig.ex !== lead) sumFig.set(lead);
  $("#sum-title").textContent = g.label;
  $("#sum-sub").textContent = `${g.de} · ${cfg.minutes} min`;
  const regs = cfg.regions.map(r => REGIONS.find(x => x.id === r).label).join(", ");
  const eq = [cfg.rings && "Rings", cfg.band && "bands", cfg.kg.length && cfg.kg.join("/") + " kg"].filter(Boolean).join(", ").replace(/^./, c => c.toUpperCase()) || "Bodyweight only";
  const nMain = new Set(preview.main.items.map(i => i.ex.id)).size;
  $("#sum-list").innerHTML = `<dt>Focus</dt><dd>${regs}</dd><dt>Equipment</dt><dd>${eq}</dd>${formatOf(cfg) ? `<dt>Format</dt><dd>${FORMATS[formatOf(cfg)].label}</dd>` : ""}<dt>Main block</dt><dd>${nMain} exercises</dd><dt>Key exercise</dt><dd>${esc(lead.name)}</dd>`;
}

$("#eq-rings").onclick = () => { cfg.rings = !cfg.rings; saveCfg(); renderSetup(); };
$("#eq-band").onclick = () => { cfg.band = !cfg.band; saveCfg(); renderSetup(); };
$$(".kgs button").forEach(b => b.onclick = () => {
  const kg = +b.dataset.kg;
  cfg.kg = cfg.kg.includes(kg) ? cfg.kg.filter(x => x !== kg) : [...cfg.kg, kg].sort((a, c) => a - c);
  saveCfg(); renderSetup();
});
$("#regions").onclick = e => {
  const b = e.target.closest("[data-r]"); if (!b) return;
  const r = b.dataset.r;
  if (r === "full") cfg.regions = ["full"];
  else {
    let s = cfg.regions.filter(x => x !== "full");
    s = s.includes(r) ? s.filter(x => x !== r) : [...s, r];
    cfg.regions = s.length ? s : ["full"];
  }
  saveCfg(); renderSetup();
};
$("#goals").onclick = e => { const b = e.target.closest("[data-g]"); if (!b) return; cfg.goal = b.dataset.g; saveCfg(); renderSetup(); };
$("#minutes-quick").onclick = e => { const b = e.target.closest("[data-m]"); if (!b) return; cfg.minutes = +b.dataset.m; saveCfg(); renderSetup(); };
$("#minutes").oninput = e => { cfg.minutes = +e.target.value; saveCfg(); renderSetup(); };

/* ---------------- Views ---------------- */
function show(view) {
  for (const v of ["setup", "plan", "lib"]) $("#view-" + v).hidden = v !== view;
  $("#nav-setup").classList.toggle("on", view !== "lib");
  $("#nav-lib").classList.toggle("on", view === "lib");
  window.scrollTo(0, 0);
}
$("#nav-setup").onclick = () => { history.replaceState(null, "", location.pathname); show(plan ? "plan" : "setup"); };
$("#nav-lib").onclick = () => { location.hash = "library"; };
window.addEventListener("hashchange", route);
function route() { if (location.hash === "#library") { renderLibrary(); show("lib"); } else show(plan ? "plan" : "setup"); }

$("#build").onclick = () => { plan = generate(cfg, seed); renderPlan(); show("plan"); };
$("#shuffle").onclick = () => { seed = (Math.random() * 1e9) | 0; store.set("mk.seed", seed); plan = generate(cfg, seed); renderPlan(); };
$("#edit").onclick = () => show("setup");
$("#start").onclick = () => startPlayer();

/* ---------------- Plan view ---------------- */
const WHY = {
  hyp: [
    "Sets taken close to failure (1–3 reps in reserve) drive growth across a wide range of loads, so lighter kettlebells and bands work when the reps go up (Schoenfeld et al., 2017).",
    "Each muscle gets at least 60–120 s between its own sets; longer rests help keep volume up (Schoenfeld et al., 2016).",
    "About 10 or more hard sets per muscle per week is a good target: repeat this session 2–3 times a week."
  ],
  end: [
    "Muscular endurance responds best to higher reps (15–25+) with short rests of roughly 20–60 s (ACSM position stand, 2009).",
    "Short rests keep the work density high and train fatigue resistance in many muscles at once.",
    "Keep each rep clean. When form slips, slow down rather than stopping completely."
  ],
  mob: [
    "Slow, active range-of-motion drills restore movement without adding much fatigue.",
    "Static holds of 30–60 s per muscle add up to lasting flexibility gains when repeated regularly (Behm et al., 2016).",
    "Light activity can ease perceived soreness a little; sleep and protein do more for actual recovery."
  ],
  all: [
    "Warm-up raises the heart rate first, easy to brisk, with mobility and activation drills for your focus in between. That follows the RAMP idea (Jeffreys, 2007), and nothing in it repeats in the training block.",
    "Dynamic movement before training, static stretching after it, where it doesn't blunt performance."
  ]
};

function renderPlan() {
  const g = GOALS[cfg.goal];
  const regs = cfg.regions.map(r => REGIONS.find(x => x.id === r).label).join(", ");
  $("#plan-eyebrow").textContent = `${g.de} · ${cfg.minutes} min`;
  $("#plan-title").textContent = `${g.label} · ${regs}`;
  const eq = ["Bodyweight", cfg.rings && "Rings", cfg.band && "Bands", cfg.kg.length && "Kettlebells " + cfg.kg.join(" / ") + " kg"].filter(Boolean);
  const fm = formatOf(cfg);
  $("#plan-tags").innerHTML = [...(fm ? [FORMATS[fm].label] : []), ...eq].map(e => `<span class="tag">${e}</span>`).join("");
  renderSplit($("#split-plan"), plan.split);
  $("#why-list").innerHTML = [...WHY[cfg.goal], ...(fm ? [FORMATS[fm].why] : []), ...WHY.all].map(t => `<li>${t}</li>`).join("");
  const host = $("#plan-phases");
  host.innerHTML = "";
  for (const ph of ["warm", "main", "cool"]) {
    const part = plan[ph];
    const sec = document.createElement("section");
    sec.className = "phase";
    sec.style.setProperty("--pc", `var(--${ph})`);
    const label = ph === "main" ? (cfg.goal === "mob" ? "Mobility flow" : `Training · ${FORMATS[fm].label.toLowerCase()}`) : PHASE[ph];
    sec.innerHTML = `<div class="phase-h"><h2>${label}</h2><span>${fmtMin(plan.split[ph])}</span>${part.note ? `<span class="note">${part.note}</span>` : ""}</div>`;
    let lastGroup = null;
    part.items.forEach(it => {
      if (it.group && it.group !== lastGroup) { lastGroup = it.group; sec.insertAdjacentHTML("beforeend", `<div class="group-l">${esc(it.group.split(" · ")[0])}${it.group.includes(" · ") ? `<span>${esc(it.group.split(" · ")[1])}</span>` : ""}</div>`); }
      sec.appendChild(itemRow(it, ph));
    });
    host.appendChild(sec);
  }
}

function itemRow(it, ph) {
  const ex = it.ex, kg = pickKg(ex, cfg, ph);
  const row = document.createElement("div");
  row.className = "item";
  row.innerHTML = `<button class="thumb" type="button" aria-label="Show details for ${esc(ex.name)}"></button>
    <div style="min-width:0"><div class="nm">${esc(ex.name)}</div>
    <div class="meta"><span class="mono">${it.meta}</span>${kg ? `<span class="kg">${kg} kg</span>` : ""}<span>${EQ_LABEL[ex.eq]}</span><span>${ex.prim.map(m => MUSCLE[m]).join(", ")}</span></div></div>
    <div class="acts"><button class="iconbtn" type="button" data-act="swap" aria-label="Swap ${esc(ex.name)}" title="Swap exercise">${ICONS.swap}</button><button class="iconbtn" type="button" data-act="more" aria-label="Details" aria-expanded="false" title="Details">${ICONS.more}</button></div>`;
  new Figure($(".thumb", row), ex);
  const toggle = () => {
    const d = $(".detail", row);
    $('[data-act="more"]', row).setAttribute("aria-expanded", String(!d));
    if (d) { d.remove(); return; }
    row.insertAdjacentHTML("beforeend", `<div class="detail"><div><p>${esc(ex.how)}</p><ol>${ex.cues.map(c => `<li>${esc(c)}</li>`).join("")}</ol><p class="target">${targetFor(ex, ph, cfg.goal)}</p></div><div>${muscleMap(ex.prim, ex.sec)}</div></div>`);
  };
  $(".thumb", row).onclick = () => openViewer(ex);
  $('[data-act="more"]', row).onclick = toggle;
  $('[data-act="swap"]', row).onclick = () => {
    const np = swapExercise(plan, ph, ex.id);
    if (np) { plan = np; renderPlan(); }
  };
  return row;
}

/* ---------------- Library ---------------- */
let libFilter = "all";
function renderLibrary() {
  const f = [["all", "All"], ["warm", "Warm-up"], ["main", "Strength"], ["mob", "Mobility"], ["str", "Stretch"], ["bw", "Bodyweight"], ["rings", "Rings"], ["band", "Bands"], ["kb", "Kettlebells"]];
  $("#lib-filter").innerHTML = f.map(([k, l]) => `<button type="button" class="chip ${libFilter === k ? "on" : ""}" data-f="${k}">${l}</button>`).join("");
  const list = EX.filter(e => libFilter === "all" || e.kind.includes(libFilter) || e.eq === libFilter);
  const grid = $("#lib-grid");
  grid.innerHTML = "";
  for (const ex of list) {
    const c = document.createElement("article");
    c.className = "lcard";
    c.innerHTML = `<div class="lfig"></div><b>${esc(ex.name)}</b><small>${EQ_LABEL[ex.eq]} · ${ex.prim.map(m => MUSCLE[m]).join(", ")}</small><ol>${ex.cues.map(x => `<li>${esc(x)}</li>`).join("")}</ol>`;
    new Figure($(".lfig", c), ex);
    $(".lfig", c).onclick = () => openViewer(ex);
    $(".lfig", c).setAttribute("role", "button"); $(".lfig", c).tabIndex = 0;
    $(".lfig", c).onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openViewer(ex); } };
    grid.appendChild(c);
  }
}
$("#lib-filter").onclick = e => { const b = e.target.closest("[data-f]"); if (!b) return; libFilter = b.dataset.f; renderLibrary(); };

/* ---------------- Audio, voice, wake lock ---------------- */
let actx = null, wakeLock = null;
const opts = Object.assign({ beep: true, voice: true }, store.get("mk.opts", {}));
$("#opt-beep").checked = opts.beep; $("#opt-voice").checked = opts.voice;
$("#opt-beep").onchange = e => { opts.beep = e.target.checked; store.set("mk.opts", opts); };
$("#opt-voice").onchange = e => { opts.voice = e.target.checked; store.set("mk.opts", opts); if (!opts.voice) try { speechSynthesis.cancel(); } catch (x) { } };
function beep(freq = 880, dur = 0.12, vol = 0.25) {
  if (!opts.beep || !actx) return;
  try {
    const o = actx.createOscillator(), g = actx.createGain();
    o.frequency.value = freq; o.type = "sine";
    g.gain.setValueAtTime(vol, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + dur);
    o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + dur + 0.02);
  } catch (e) { }
}
function say(text) {
  if (!opts.voice || !("speechSynthesis" in window)) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = "en-US"; u.rate = 1.03; speechSynthesis.speak(u); } catch (e) { }
}
async function lockScreen() { try { wakeLock = await navigator.wakeLock?.request("screen"); } catch (e) { wakeLock = null; } }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && !$("#player").hidden) lockScreen(); });

/* ---------------- Player ---------------- */
const P = { tl: [], i: 0, left: 0, playing: false, last: 0, segT: 0, lastSec: -1, fig: null, figEx: null, done: false };
function startPlayer() {
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch (e) { }
  P.tl = plan.timeline; P.i = 0; P.done = false;
  const T = plan.split.warm + plan.split.main + plan.split.cool;
  ["warm", "main", "cool"].forEach(k => $(`#pl-bar .pb.${k}`).style.flex = plan.split[k] / T);
  ["warm", "main", "cool"].forEach(k => $(`.pl-phl [data-ph="${k}"]`).style.flex = plan.split[k] / T);
  $("#player").hidden = false; $("#pl-done").hidden = true;
  document.body.style.overflow = "hidden";
  if (!P.fig) { P.fig = new Figure($("#pl-fig"), null, { clock: () => P.segT, interactive: true }); $("#pl-hint").hidden = false; }
  lockScreen();
  enter(0);
  setPlaying(true);
}
function stopPlayer() {
  P.playing = false;
  $("#player").hidden = true;
  document.body.style.overflow = "";
  try { speechSynthesis.cancel(); } catch (e) { }
  try { wakeLock?.release(); } catch (e) { }
}
function setPlaying(on) {
  P.playing = on;
  $("#player").classList.toggle("paused", !on);
  $("#pl-play").setAttribute("aria-label", on ? "Pause" : "Play");
  $("#pl-play-ic").innerHTML = on ? ICONS.pause : ICONS.play;
  P.last = performance.now();
}
function enter(i) {
  P.i = i; const s = P.tl[i];
  P.left = s.dur; P.segT = 0; P.lastSec = -1;
  const resting = s.type !== "work";
  const ex = resting ? (s.next || s.ex) : s.ex;
  const pl = $("#player");
  pl.dataset.phase = resting && s.next && s.type !== "prep" ? phaseOfNext(i) : s.phase;
  pl.classList.toggle("resting", resting);
  if (ex !== P.figEx) { P.fig.set(ex || null); P.figEx = ex; }
  const kicker = s.type === "prep" ? "Get ready" : resting ? (s.sw ? "Switch sides" : "Rest") + (s.group ? " · " + s.group : "") : PHASE[s.phase] + (s.group ? " · " + s.group : "");
  $("#pl-kicker").textContent = kicker;
  $("#pl-badge").textContent = s.type === "prep" ? "Get ready" : resting ? (s.sw ? "Switch sides" : ex ? "Up next" : "Rest") : "Work";
  $("#pl-name").textContent = ex ? ex.name : "Breathe";
  const kg = ex ? pickKg(ex, cfg, resting ? phaseOfNext(i) : s.phase) : null;
  const sub = resting ? (s.sw ? "Same exercise, other side" : s.sub) : s.sub;
  $("#pl-sub").innerHTML = esc(sub || "") + (kg ? `<span class="kg">${kg} kg</span>` : "");
  $("#pl-target").textContent = resting ? (ex ? "Up next: " + targetFor(ex, phaseOfNext(i), cfg.goal) : "Shake out, breathe deeply") : s.target;
  $("#pl-cues").innerHTML = ex ? ex.cues.map(c => `<li>${esc(c)}</li>`).join("") : "";
  $("#pl-how").textContent = ex ? ex.how : "";
  $("#pl-map").innerHTML = ex ? muscleMap(ex.prim, ex.sec) : "";
  $("#pl-mchips").innerHTML = ex ? [...ex.prim.map(m => `<span class="mchip p">${MUSCLE[m]}</span>`), ...ex.sec.map(m => `<span class="mchip">${MUSCLE[m]}</span>`)].join("") : "";
  $$(".pl-phl span").forEach(e => e.classList.toggle("on", e.dataset.ph === s.phase));
  // voice
  if (s.type === "prep") say(`Get ready. First up: ${ex.name}.`);
  else if (s.type === "work") say(s.side2 ? "Other side." : `${ex.name}. ${s.sub && !/side/i.test(s.sub) ? s.sub + "." : ""}${s.sub && /Left/.test(s.sub) ? " Left side first." : ""}`);
  else if (s.sw) say("Switch sides.");
  else if (ex) say(`Rest. Next: ${ex.name}.`);
  else say("Rest.");
  render(true);
}
function phaseOfNext(i) { for (let j = i + 1; j < P.tl.length; j++) if (P.tl[j].type === "work") return P.tl[j].phase; return P.tl[i].phase; }
function next() { if (P.i < P.tl.length - 1) enter(P.i + 1); else finish(); }
function prev() {
  if (P.segT > 3) { enter(P.i); return; }
  let j = P.i - 1;
  while (j > 0 && P.tl[j].type !== "work") j--;
  enter(Math.max(0, j));
}
function finish() {
  P.done = true; setPlaying(false);
  const work = P.tl.filter(s => s.type === "work");
  const exs = new Set(work.map(s => s.ex.id)).size;
  $("#done-stats").textContent = `${cfg.minutes} min · ${exs} exercises · ${work.filter(s => s.phase === "main").length} work intervals in the main block`;
  $("#pl-done").hidden = false;
  beep(660, .2); setTimeout(() => beep(990, .35), 220);
  say("Training complete. Great work.");
}
function render(force) {
  const s = P.tl[P.i]; if (!s) return;
  const sec = Math.ceil(P.left);
  if (sec !== P.lastSec || force) { $("#pl-time").textContent = fmt(P.left); }
  const prog = 100 * (1 - P.left / s.dur);
  $("#pl-ringprog").style.strokeDashoffset = (100 - prog).toFixed(2);
  let done = 0; for (let j = 0; j < P.i; j++) done += P.tl[j].dur;
  done += s.dur - P.left;
  const total = plan.total;
  $("#pl-remain").textContent = fmt(total - done);
  const prep = P.tl[0].dur, T = total - prep, d = Math.max(0, done - prep);
  const w = plan.split.warm, m = plan.split.main, c = plan.split.cool;
  const fill = (k, a, len) => { $(`#pl-bar .${k} i`).style.width = (100 * Math.max(0, Math.min(1, (d - a) / len))) + "%"; };
  fill("warm", 0, w); fill("main", w, m); fill("cool", w + m, c);
}
function tick(now) {
  if (P.playing && !$("#player").hidden) {
    const dt = Math.min(0.25, (now - P.last) / 1000);
    P.left -= dt; P.segT += dt;
    const sec = Math.ceil(P.left);
    if (sec !== P.lastSec) {
      if (sec <= 3 && sec >= 1) beep(sec === 1 ? 990 : 880, .1);
      render(); P.lastSec = sec;
    } else render();
    if (P.left <= 0) {
      const wasWork = P.tl[P.i].type === "work";
      beep(wasWork ? 520 : 1180, .28, .3);
      next();
    }
  }
  P.last = now;
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

$("#pl-play").onclick = () => setPlaying(!P.playing);
$("#pl-time").onclick = () => setPlaying(!P.playing);
$("#pl-next").onclick = () => next();
$("#pl-prev").onclick = () => prev();
$("#pl-exit").onclick = () => stopPlayer();
$("#done-back").onclick = () => stopPlayer();
document.addEventListener("keydown", e => {
  if ($("#player").hidden || e.target.matches("input")) return;
  if (e.code === "Space") { e.preventDefault(); setPlaying(!P.playing); }
  else if (e.key === "ArrowRight") next();
  else if (e.key === "ArrowLeft") prev();
  else if (e.key === "Escape") stopPlayer();
});

/* ---------------- 3D viewer modal ---------------- */
let vmFig = null, vmLast = null;
function openViewer(ex) {
  vmLast = document.activeElement;
  $("#vm").hidden = false;
  document.body.style.overflow = "hidden";
  if (!vmFig) vmFig = new Figure($("#vm-stage"), ex, { interactive: true });
  vmFig.resize(); vmFig.set(ex);
  $("#vm-eq").textContent = `${EQ_LABEL[ex.eq]}${ex.uni ? " · one side at a time" : ""}${ex.hold ? " · hold" : ""}`;
  $("#vm-name").textContent = ex.name;
  $("#vm-how").textContent = ex.how;
  $("#vm-cues").innerHTML = ex.cues.map(c => `<li>${esc(c)}</li>`).join("");
  $("#vm-map").innerHTML = `<div class="pl-mapwrap">${muscleMap(ex.prim, ex.sec)}<div class="mchips">${[...ex.prim.map(m => `<span class="mchip p">${MUSCLE[m]}</span>`), ...ex.sec.map(m => `<span class="mchip">${MUSCLE[m]}</span>`)].join("")}</div></div>`;
  $("#vm-close").focus();
}
function closeViewer() { $("#vm").hidden = true; document.body.style.overflow = ""; if (vmLast) vmLast.focus(); }
$("#vm-close").onclick = closeViewer;
$("#vm").onclick = e => { if (e.target.id === "vm") closeViewer(); };
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#vm").hidden) closeViewer(); });

/* ---------------- Boot ---------------- */
renderSetup();
plan = generate(cfg, seed);
renderPlan();
if (location.hash === "#library") { renderLibrary(); show("lib"); } else show("setup");
