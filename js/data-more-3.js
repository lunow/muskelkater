/* Muskelkater – extra kettlebell exercises */
(() => {
  const KBN = { kb: ["handN"] }, KB2 = { kb: ["handN", "handF"] };
  const RACK = { uN: 18, fN: 172 };
  const HIKE = { t: 115, hd: 130, ...legs(38, -10), ...both(-18, -22) };
  const SUPH = { t: -92, hd: -100 };
  const FEET = { ik: { footN: [20, -2], footF: [20, -2] } };

  const anim = {
    clean: { v: "s", root: R("footN", 2, -2), d: 1.8, k: [{ ...HIKE, uF: -20, fF: 60 }, { t: 180, hd: 180, ...legs(4, -2), ...RACK }], props: KBN },
    snatch: { v: "s", root: R("footN", 2, -2), d: 1.8, k: [{ ...HIKE, uF: -20, fF: 60 }, { t: 182, hd: 180, ...legs(0, 0), uN: 178, fN: 180 }], props: KBN },
    pushpress: { v: "s", root: STAND, d: 1.8, k: [{ ...RACK, uF: -20, fF: 70, ...legs(22, -18), t: 178 }, { ...legs(0, 0), uN: 178, fN: 180 }], props: KBN },
    sumoDL: { v: "f", solve: "stance", arms: "hang", load: .15, d: 3, k: [{ w: 17, turn: 30, dep: 0, side: 0, heelF: 0, lp: 3 }, { dep: 15, lp: 38 }], props: KBN },
    cossack: { v: "f", solve: "stance", arms: "clasp", load: .15, d: 3.4, k: [{ w: 26, turn: 18, dep: 0, side: 0, heelF: 0, lp: 2 }, { dep: 25, side: 1, heelF: 1, lp: 6 }], props: KBN },
    slrdl: { v: "s", root: R("footF", 0, -2), d: 3.2, k: [{ tN: -5, sN: -5, ...both(2, 2) }, { t: 100, hd: 110, tF: 8, sF: -3, tN: -80, sN: -80, ...both(0, 0) }], props: KBN },
    renegade: { v: "s", root: R("toeN", -38, -1), d: 2.6, loop: 1, k: [
      { t: 110, hd: 114, ...legs(-70, -70), ik: { handN: [29, -6], handF: [29, -6] } },
      { ik: { handN: [16, -24, -1] } }, { ik: { handN: [29, -6] } }, { ik: { handF: [16, -24, -1] } }, { ik: { handF: [29, -6] } }], props: KB2 },
    gorilla: { v: "s", root: R("footN", 4, -2), d: 3, loop: 1, k: [
      { t: 112, hd: 120, ...legs(30, -8), ...both(0, 0) }, { uN: -125, fN: -5 }, { uN: 0, fN: 0 }, { uF: -125, fF: -5 }, { uF: 0, fF: 0 }], props: KB2 },
    hipthrust: { ...A.bridge, props: { kb: ["hip"], kbMode: "on" } },
    pullover: { v: "s", root: R("hip", 0, -5), d: 3.4, k: [{ ...SUPH, ...both(180, 180), ...FEET }, both(262, 262)], props: KBN },
    skull: { v: "s", root: R("hip", 0, -5), d: 2.6, k: [{ ...SUPH, ...both(180, 180), ...FEET }, { uN: 176, fN: 262, uF: 176, fF: 262 }], props: KBN },
    revfly: { v: "s", root: STAND, d: 2.6, k: [{ t: 110, hd: 120, ...legs(25, -6), ...both(0, 0) }, { auN: 80, afN: 80, auF: 80, afF: 80 }], props: KB2 },
    deadlift: { v: "s", root: STAND, d: 3, k: [both(0, 0), { t: 135, hd: 145, ...legs(70, -25) }], props: KBN },
    frontsquat: { v: "s", root: STAND, d: 3, k: [{ ...RACK, uF: 10, fF: 90 }, { t: 158, hd: 168, ...legs(80, -20) }], props: KBN },
    latlunge: { v: "f", solve: "stance", arms: "clasp", load: .15, d: 3, k: [{ w: 23, turn: 10, dep: 0, side: 0, heelF: 0, lp: 4 }, { dep: 15, side: 1, lp: 14 }], props: KBN },
    halo: { v: "f", root: R("hip", 0, -45), d: 3.2, loop: 1, k: [
      { ...both(20, -150) }, { uN: 150, fN: -120, uF: 20, fF: 175, afF: 40 }, { uN: 165, fN: -100, uF: 165, fF: -100, afN: -40, afF: -40 },
      { uN: 20, fN: 175, afN: 40, uF: 150, fF: -120, afF: 0 }, { ...both(20, -150), afN: 0, afF: 0 }], props: KBN }
  };

  addEx([
    { id: "kbclean", name: "Kettlebell clean", kind: ["main"], goals: ["hyp", "end"], eq: "kb", load: "mid", uni: 1, r: ["full", "legs", "back"], pat: "hinge", prim: ["glutes", "hamstrings"], sec: ["upperBack", "forearms", "abs"], a: anim.clean,
      how: "Hike the bell back, drive the hips and guide it into the rack at the chest", cues: ["Keep the bell close, like zipping a jacket", "Hips do the work, the arm guides", "Soft landing in the rack, wrist straight"] },
    { id: "kbsnatch", name: "Kettlebell snatch", kind: ["main"], goals: ["end"], adv: 1, eq: "kb", load: "light", uni: 1, r: ["full", "shoulders", "legs"], pat: "hinge", prim: ["glutes", "shoulders"], sec: ["hamstrings", "upperBack", "forearms"], a: anim.snatch,
      how: "Advanced. One explosive move from the hike to a locked-out overhead position", cues: ["Use the lightest bell until the technique is smooth", "Punch the hand through at the top so the bell doesn't flip", "Lock out with the biceps by the ear"] },
    { id: "kbpushpress", name: "Kettlebell push press", kind: ["main"], goals: ["hyp", "end"], eq: "kb", load: "mid", uni: 1, r: ["shoulders", "arms", "legs"], pat: "vpush", prim: ["shoulders", "triceps"], sec: ["quads", "abs"], a: anim.pushpress,
      how: "A short knee dip drives the bell overhead", cues: ["Dip straight down, heels stay down", "Drive with the legs, finish with the arm", "Lower to the rack with control"] },
    { id: "kbsumo", name: "Kettlebell sumo deadlift", kind: ["main"], goals: ["hyp", "end"], eq: "kb", load: "heavy", r: ["legs", "back"], pat: "hinge", prim: ["glutes", "adductors", "quads"], sec: ["hamstrings", "forearms"], a: anim.sumoDL,
      how: "Wide stance, bell between the feet", cues: ["Feet wide, toes out", "Knees push out, chest up", "Stand tall, squeeze the glutes"] },
    { id: "kbcossack", name: "Goblet Cossack squat", kind: ["main"], goals: ["hyp", "end"], eq: "kb", load: "light", uni: 1, r: ["legs"], pat: "lunge", prim: ["adductors", "quads", "glutes"], sec: ["abs"], a: anim.cossack,
      how: "Deep side-to-side squat holding a light bell at the chest", cues: ["Bell as a counterweight in front", "Straight leg toes up", "Only as deep as the heel stays down"] },
    { id: "kbslrdl", name: "Single-leg kettlebell deadlift", kind: ["main"], goals: ["hyp", "end"], eq: "kb", load: "mid", uni: 1, r: ["legs", "back", "core"], pat: "hinge", prim: ["hamstrings", "glutes"], sec: ["obliques", "forearms"], a: anim.slrdl,
      how: "Bell in the hand opposite the standing leg", cues: ["Hips square, no opening to the side", "Back leg and torso in one line", "Bell travels straight down"] },
    { id: "kbrenegade", name: "Renegade row", kind: ["main"], goals: ["hyp", "end"], eq: "kb", load: "light", r: ["back", "core", "arms"], pat: "pull", prim: ["lats", "abs"], sec: ["upperBack", "obliques", "triceps"], a: anim.renegade,
      how: "Push-up position on two bells, row one at a time. One bell and a hand on the floor works too", cues: ["Feet wide for stability", "Row without rotating the hips", "Bells stable under the shoulders"] },
    { id: "kbgorilla", name: "Gorilla row", kind: ["main"], goals: ["hyp", "end"], eq: "kb", load: "heavy", r: ["back", "arms"], pat: "pull", prim: ["lats", "upperBack"], sec: ["biceps", "lowerBack"], a: anim.gorilla,
      how: "Wide hinged stance, bells between the feet, row alternately", cues: ["Flat back, hips high", "Row toward the hip", "Push the other bell into the floor"] },
    { id: "kbhipthrust", name: "Kettlebell glute bridge", kind: ["main"], goals: ["hyp", "end"], eq: "kb", load: "heavy", r: ["legs"], pat: "bridge", prim: ["glutes"], sec: ["hamstrings"], a: anim.hipthrust,
      how: "Bell resting on the hips, hold it with both hands", cues: ["Hold the bell steady on the hip bones", "Drive through the heels", "Ribs down at the top"] },
    { id: "kbpullover", name: "Kettlebell pullover", kind: ["main"], goals: ["hyp", "end"], eq: "kb", load: "light", r: ["chest", "back"], pat: "fly", prim: ["lats", "chest"], sec: ["triceps", "abs"], a: anim.pullover,
      how: "On your back, lower the bell behind the head with long arms", cues: ["Hold the bell by the horns", "Lower only as far as the ribs stay down", "Pull back over the chest with the lats"] },
    { id: "kbskull", name: "Kettlebell skull crusher", kind: ["main"], goals: ["hyp", "end"], eq: "kb", load: "light", r: ["arms"], pat: "ext-arm", prim: ["triceps"], sec: [], a: anim.skull,
      how: "On your back, bend only at the elbows", cues: ["Upper arms vertical and still", "Lower the bell toward the forehead slowly", "Fully straighten at the top"] },
    { id: "kbrevfly", name: "Kettlebell reverse fly", kind: ["main"], goals: ["hyp", "end"], eq: "kb", load: "light", r: ["shoulders", "back"], pat: "rear", prim: ["rearDelts", "upperBack"], sec: [], a: anim.revfly,
      how: "Use the lightest bells and hinge forward", cues: ["Flat back", "Lead with the elbows, slight bend", "Stop at shoulder height"] },
    { id: "kbdeadlift", name: "Kettlebell deadlift", kind: ["main"], goals: ["hyp", "end"], eq: "kb", load: "heavy", r: ["legs", "back", "full"], pat: "hinge", prim: ["glutes", "quads", "hamstrings"], sec: ["lowerBack", "forearms"], a: anim.deadlift,
      how: "Bell between the feet, lift it by standing up", cues: ["Bell under the middle of the feet", "Flat back, arms long", "Push the floor away"] },
    { id: "kbfrontsquat", name: "Kettlebell front squat", kind: ["main"], goals: ["hyp", "end"], eq: "kb", load: "mid", uni: 1, r: ["legs", "core"], pat: "squat", prim: ["quads", "glutes"], sec: ["abs", "obliques"], a: anim.frontsquat,
      how: "Bell in the rack position on one side", cues: ["Rack tight against the chest", "Don't lean toward the bell", "Full depth, knees over toes"] },
    { id: "kblatlunge", name: "Goblet lateral lunge", kind: ["main"], goals: ["hyp", "end"], eq: "kb", load: "mid", uni: 1, r: ["legs"], pat: "lunge", prim: ["adductors", "glutes", "quads"], sec: [], a: anim.latlunge,
      how: "Lateral lunge holding the bell at the chest", cues: ["Sit back into the hip", "Straight leg stays long", "Bell close to the chest"] },
    { id: "kbhalo", name: "Kettlebell halo", kind: ["warm", "mob", "main"], role: "mob", goals: ["end"], eq: "kb", load: "light", r: ["shoulders", "core", "arms"], pat: "halo", prim: ["shoulders"], sec: ["upperBack", "triceps", "abs"], a: anim.halo,
      how: "Circle a light bell around the head, holding it by the horns", cues: ["Bell close to the head", "Ribs down, glutes tight", "Change direction every few reps"] }
  ]);
})();
