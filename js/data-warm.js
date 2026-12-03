/* Muskelkater – pulse raisers for the warm-up. inten: 1 low impact, 2 moderate, 3 brisk */
(() => {
  const RUN = { dy: -1.5 };
  const anim = {
    jog: { v: "s", root: R("hip", 0, -45), d: 0.55, k: [
      { ...RUN, tN: 48, sN: -40, tF: -6, sF: -12, uN: -35, fN: 55, uF: 40, fF: 125 },
      { tN: -6, sN: -12, tF: 48, sF: -40, uN: 40, fN: 125, uF: -35, fF: 55 }] },
    stepjacks: { v: "f", root: R("hip", 0, -45), d: 2.4, loop: 1, k: [
      { ...both(12, 10), ...legs(3, 2) },
      { uN: 165, fN: 172, uF: 165, fF: 172, tN: 20, sN: 18, tF: 3, sF: 2 },
      { ...both(12, 10), ...legs(3, 2) },
      { uN: 165, fN: 172, uF: 165, fF: 172, tN: 3, sN: 2, tF: 20, sF: 18 },
      { ...both(12, 10), ...legs(3, 2) }] },
    crossjacks: { v: "f", root: R("hip", 0, -45), d: 1.1, k: [
      { ...both(100, 100), ...legs(15, 15), dy: -2 },
      { uN: 25, fN: 25, uF: 25, fF: 25, auN: 62, afN: 62, auF: 55, afF: 55, tN: -4, sN: -4, tF: 6, sF: 6, dy: -1 }] },
    skater: (() => {
      // landing leg bends toward the viewer (knee forward, foot back under the hip); the other sweeps behind
      const land = (L, S) => ({ ["t" + L]: 4, ["s" + L]: 4, ["at" + L]: 38, ["as" + L]: -30, ["t" + S]: -18, ["s" + S]: -22, ["at" + S]: -42, ["as" + S]: -20,
        ["u" + L]: 25, ["f" + L]: 25, ["au" + L]: 55, ["af" + L]: 60, ["u" + S]: 55, ["f" + S]: 60, ["au" + S]: -35, ["af" + S]: -35 });
      const air = { dx: 0, dy: -3, ...legs(10, 8), atN: 0, asN: 0, atF: 0, asF: 0, ...both(45, 50), auN: 0, afN: 0, auF: 0, afF: 0 };
      return { v: "f", root: R("hip", 0, -45), d: 1.6, loop: 1, k: [
        { dx: 12, dy: 7, ...land("N", "F") }, air, { dx: -12, dy: 7, ...land("F", "N") }, air, { dx: 12, dy: 7, ...land("N", "F") }] };
    })(),
    shadowbox: { v: "s", root: R("hip", 0, -44), d: 1.6, loop: 1, k: [
      { t: 178, tN: 12, sN: 2, tF: -10, sF: -16, uN: 25, fN: 165, uF: 20, fF: 160, dy: 0 },
      { uN: 88, fN: 90, dy: -1 },
      { uN: 25, fN: 165, dy: 0 },
      { uF: 88, fF: 90, dy: -1 },
      { uF: 20, fF: 160, dy: 0 }] },
    ropeskip: { v: "s", root: R("hip", 0, -45), d: 0.45, k: [
      { ...legs(4, -6), ftN: 90, ftF: 90, uN: 8, fN: 70, uF: 4, fF: 66, dy: 0.6 },
      { ...legs(0, 0), ftN: 35, ftF: 35, uN: 14, fN: 82, uF: 10, fF: 78, dy: -4 }] },
    squatreach: { v: "s", root: STAND, d: 2, k: [{ ...both(175, 178), dy: 0 }, { ...SQ_B, ...both(95, 95) }] },
    shuffle: { v: "f", solve: "stance", arms: "clasp", d: 1.4, k: [
      { w: 16, ox: -9, turn: 8, dep: 11, side: 0, heelF: 0, lp: 14 },
      { w: 9, ox: -2 }, { w: 16, ox: 5 }, { w: 9, ox: 11 }] }
  };
  const raise = (id, name, inten, r, prim, sec, a, how, cues) =>
    ({ id, name, kind: ["warm"], role: "raise", inten, eq: "bw", r, prim, sec, a, how, cues });
  addEx([
    raise("jog", "Jog on the spot", 1, ["full", "legs"], ["calves", "quads"], ["hipFlexors"], anim.jog,
      "Easy running on the spot with relaxed arms", ["Land softly on the balls of the feet", "Relaxed shoulders, arms swing", "Breathe through the nose to start"]),
    raise("stepjacks", "Step jacks", 1, ["full", "legs", "shoulders"], ["shoulders", "glutes"], ["calves"], anim.stepjacks,
      "Low-impact jacks: step one foot out as the arms go up", ["Step wide, arms all the way up", "Alternate sides at a steady rhythm", "Pick up the pace once warm"]),
    raise("squatreach", "Squat to overhead reach", 1, ["full", "legs", "shoulders"], ["quads", "glutes"], ["shoulders", "upperBack"], anim.squatreach,
      "Quick bodyweight squat, stand and reach high", ["Sit down between the heels", "Stand tall and reach long", "Keep a smooth, continuous rhythm"]),
    raise("shadowbox", "Shadow boxing", 2, ["full", "shoulders", "core"], ["shoulders", "obliques"], ["calves", "triceps"], anim.shadowbox,
      "Light, bouncing stance with alternating straight punches", ["Stay light on the feet", "Hands back to the chin after each punch", "Turn through the hips, not just the arms"]),
    raise("crossjacks", "Cross jacks", 2, ["full", "chest", "shoulders", "legs"], ["shoulders", "chest"], ["calves", "adductors"], anim.crossjacks,
      "Jump the arms wide, then cross arms and legs in front", ["Open the chest wide", "Alternate which arm and leg cross on top", "Soft knees on landing"]),
    raise("ropeskip", "Rope skipping, no rope", 2, ["full", "legs"], ["calves"], ["quads", "forearms"], anim.ropeskip,
      "Small, quick hops while the wrists turn an imaginary rope", ["Hop only a few centimetres", "Elbows close to the ribs", "Land on the balls of the feet"]),
    raise("shuffle", "Lateral shuffle", 2, ["full", "legs"], ["glutes", "adductors", "quads"], ["calves"], anim.shuffle,
      "Low athletic stance, shuffle side to side without crossing the feet", ["Hips low, chest proud", "Push off the trailing leg", "Feet never click together"]),
    raise("skater", "Skater hops", 3, ["full", "legs"], ["glutes", "quads"], ["calves", "adductors"], anim.skater,
      "Bound side to side, land on one leg, the other sweeps behind", ["Land softly on a bent knee", "Hold the landing for a beat", "Step instead of hop to make it easier"])
  ]);
  // familiar cardio moves get an intensity, mountain climbers can also warm up
  const set = (id, inten) => { const e = EXM[id]; if (!e) return; e.inten = inten; e.role = "raise"; if (!e.kind.includes("warm")) e.kind.push("warm"); };
  set("march", 1); set("jacks", 2); set("buttkicks", 2); set("highknees", 3); set("climbers", 3);
})();
