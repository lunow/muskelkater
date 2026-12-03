/* Muskelkater – extra ring and band exercises */
(() => {
  const RG = (x, at) => ({ rings: { a: [x, -114], at: at || ["handN", "handF"] } });
  const BF = { band: [["ballN", "handN"]] };
  const BAND_AT = (x, y, z) => ({ band: [[[x, y, z || 0], "handN"], [[x, y, z || 0], "handF"]], anchor: [x, y, z || 0] });
  const KNEEL = { ...legs(0, -90), ftN: -90, ftF: -90 };
  const SPLIT = { tN: 12, sN: 0, tF: -12, sF: 0 };
  const HANG = { t: 180, hd: 180, ...both(180, 180), ...legs(20, -70) };

  const anim = {
    ringFly: { v: "s", root: R("toeN", -38, -1), d: 3, k: [{ t: 118, hd: 120, ...legs(-62, -62), ...both(0, 0) }, { t: 106, hd: 110, ...legs(-74, -74), auN: 70, afN: 70, auF: 70, afF: 70, uN: -5, fN: 5, uF: -5, fF: 5 }], props: RG(26) },
    ringL: { v: "s", root: R("handN", 0, -58), d: 4, k: [{ t: 182, hd: 182, ...both(0, 0), ...legs(90, 90) }, { t: 184, ...legs(88, 88) }], props: RG(0) },
    ringSupport: { v: "s", root: R("handN", 0, -58), d: 4, k: [{ t: 180, hd: 180, ...both(0, 0), ...legs(12, -70) }, { t: 178 }], props: RG(0) },
    ringHam: { v: "s", root: R("sho", -34, -4), d: 3, k: [{ t: -80, hd: -95, ...both(90, 90), ik: { footN: [16, -14], footF: [16, -14] } }, { t: -62, hd: -92, ik: { footN: [0, -14], footF: [0, -14] } }], props: RG(16, ["footN", "footF"]) },
    ringPike: { v: "s", root: R("handN", 26, -1), d: 3, k: [{ t: 97, hd: 100, ...both(0, 0), ...legs(-83, -83) }, { t: 25, hd: 20, ...legs(-30, -30) }], props: RG(-20, ["footN", "footF"]) },
    ringSaw: { v: "s", root: R("elbN", 26, -2), d: 3, k: [{ t: 97, hd: 100, ...both(0, 90), ...legs(-83, -83) }, { uN: -30, uF: -30, t: 99 }], props: RG(-24, ["footN", "footF"]) },
    ringBulg: { v: "s", root: R("footN", 10, -2), d: 3, k: [{ ...HIPS, tN: 15, sN: 0, ik: { footF: [-30, -16] } }, { tN: 80, sN: -5 }], props: RG(-32, ["footF"]) },
    ringKnee: { v: "s", root: R("handN", 0, -100), d: 2.8, k: [HANG, { tN: 105, sN: 10, tF: 105, sF: 10, t: 174 }], props: RG(0) },
    ringT: { v: "s", root: R("footN", 22, -2), d: 2.8, k: [{ t: 218, hd: 213, ...legs(38, 38), ...both(128, 128) }, { t: 208, hd: 203, ...legs(28, 28), auN: 80, afN: 80, auF: 80, afF: 80 }], props: RG(12) },
    ringPistol: { v: "s", root: R("footF", 0, -2), d: 3.4, k: [{ tN: 60, sN: 60, ...both(110, 110) }, { t: 150, hd: 160, tF: 105, sF: -35, tN: 85, sN: 85, ...both(80, 80) }], props: RG(34) },

    bandGM: { v: "s", root: STAND, rel: 1, d: 3, k: [both(-30, 150), { t: 110, hd: 120, ...legs(35, -8) }], props: BF },
    bandKick: { v: "s", root: R("kneeF", -6, -2), d: 2.4, k: [{ ...QUAD, ...both(0, 0) }, { tN: -95, sN: -95, ftN: -5 }], props: { band: [["handN", "ballN"]] } },
    bandBridge: { ...A.bridge, props: { band: [["handN", "hip"]] } },
    bandClam: { v: "f", root: R("hip", 0, -8), d: 2.4, k: [{ rot: -90, t: 180, tN: 2, sN: 0, tF: -2, sF: 0, atN: 60, asN: -60, atF: 60, asF: -60, uF: 162, fF: 162, uN: 20, fN: -40 }, { tN: 38 }], props: { band: [["kneeN", "kneeF"]] } },
    bandDL: { v: "s", root: STAND, d: 3, k: [both(0, 0), { t: 135, hd: 145, ...legs(70, -25) }], props: BF },
    bandHam: { v: "s", root: R("hip", -6, -5), d: 2.6, k: [{ t: 92, hd: 98, ...legs(-90, -90), ...both(150, 90), ftN: -90 }, { sN: -172, sF: -172 }], props: { band: [[[-60, -4], "footN"]], anchor: [-60, -4] } },
    bandSplit: { ...A.splitSquat, k: [{ ...A.splitSquat.k[0], ...both(35, 165) }, A.splitSquat.k[1]], props: BF },
    bandPulldown: { v: "s", root: R("kneeN", 0, -2), d: 2.6, k: [{ t: 176, hd: 172, ...KNEEL, ...both(165, 165) }, { ...both(10, 160) }], props: BAND_AT(22, -112) },
    bandStraight: { v: "s", root: R("footN", 4, -2), d: 2.6, k: [{ t: 160, hd: 165, ...SPLIT, ...both(140, 140) }, both(4, 4)], props: BAND_AT(44, -104) },
    bandOHTri: { v: "s", root: R("footN", 8, -2), d: 2.6, k: [{ t: 172, ...SPLIT, ...both(170, -15) }, both(152, 152)], props: BAND_AT(-46, -8) },
    pallof: { v: "s", root: STAND, d: 3, k: [{ tN: 6, tF: -6, ...both(-60, 88) }, both(88, 88)], props: BAND_AT(0, -66, -60) },
    bandRevFly: { v: "s", root: STAND, d: 2.6, k: [{ t: 110, hd: 120, ...legs(25, -6), ...both(0, 0) }, { auN: 80, afN: 80, auF: 80, afF: 80 }], props: { band: [["handN", "handF"]] } },
    bandFront: { v: "s", root: STAND, d: 2.6, k: [both(5, 5), both(90, 90)], props: BF },
    bandLat: { v: "s", root: R("footN", 6, -2), d: 5, k: [{ t: 112, hd: 125, ...legs(25, -8), ...both(108, 108) }, { t: 106 }], props: BAND_AT(52, -62) }
  };

  addEx([
    // rings
    { id: "ringfly", name: "Ring chest fly", kind: ["main"], goals: ["hyp"], eq: "rings", r: ["chest", "shoulders"], pat: "fly", prim: ["chest"], sec: ["shoulders", "biceps"], a: anim.ringFly,
      how: "From a ring push-up position, let the arms open wide and squeeze back", cues: ["Start with the rings high so it stays controllable", "Slight bend in the elbows, fixed", "Open only as far as you can pull back"] },
    { id: "ringlsit", name: "Ring L-sit", kind: ["main"], goals: ["hyp"], hold: 1, adv: 1, eq: "rings", r: ["core", "arms"], pat: "flex", prim: ["abs", "hipFlexors"], sec: ["triceps", "shoulders"], a: anim.ringL,
      how: "Advanced. Bent knees (tuck) make it easier", cues: ["Arms locked, rings turned slightly out", "Shoulders pushed down away from the ears", "Legs straight and level, toes pointed"] },
    { id: "ringsupport", name: "Ring support hold", kind: ["main"], goals: ["hyp", "end"], hold: 1, eq: "rings", r: ["arms", "chest", "shoulders"], pat: "push", prim: ["triceps", "shoulders"], sec: ["chest", "abs"], a: anim.ringSupport,
      how: "The foundation for dips. Keep the feet on a box if needed", cues: ["Arms straight, elbows locked", "Rings close to the hips", "Stop the shaking by squeezing harder"] },
    { id: "ringhamcurl", name: "Ring hamstring curl", kind: ["main"], goals: ["hyp", "end"], eq: "rings", r: ["legs"], pat: "curl-leg", prim: ["hamstrings"], sec: ["glutes", "calves"], a: anim.ringHam,
      how: "Heels in the straps, hips up, pull the heels toward you", cues: ["Hips stay up the whole time", "Pull the heels toward the glutes", "Extend slowly, don't drop the hips"] },
    { id: "ringpike", name: "Ring pike", kind: ["main"], goals: ["hyp", "end"], adv: 1, eq: "rings", r: ["core", "shoulders"], pat: "flex", prim: ["abs", "hipFlexors"], sec: ["shoulders"], a: anim.ringPike,
      how: "Feet in the straps, lift the hips high with straight legs", cues: ["Arms locked, shoulders over the hands", "Lift the hips, legs stay straight", "Lower back to a clean plank"] },
    { id: "ringsaw", name: "Ring body saw", kind: ["main"], goals: ["hyp", "end"], eq: "rings", r: ["core"], pat: "antiext", prim: ["abs"], sec: ["shoulders", "lats"], a: anim.ringSaw,
      how: "Forearm plank with the feet in the straps, rock the body back and forth", cues: ["Plank stays rigid", "Move from the shoulders", "Small range first, then grow it"] },
    { id: "ringbulg", name: "Ring Bulgarian split squat", kind: ["main"], goals: ["hyp", "end"], uni: 1, eq: "rings", r: ["legs"], pat: "lunge", prim: ["quads", "glutes"], sec: ["adductors"], a: anim.ringBulg,
      how: "Back foot in a ring strap at knee height", cues: ["Most weight on the front leg", "Drop straight down", "Let the ring move with the back foot"] },
    { id: "ringknee", name: "Hanging knee raise", kind: ["main"], goals: ["hyp", "end"], eq: "rings", r: ["core"], pat: "flex", prim: ["abs", "hipFlexors"], sec: ["forearms", "lats"], a: anim.ringKnee,
      how: "Hang from high rings and pull the knees up", cues: ["Shoulders engaged, no passive hang", "Curl the pelvis up, not just the knees", "No swinging"] },
    { id: "ringt", name: "Ring T-raise", kind: ["main"], goals: ["hyp", "end"], eq: "rings", r: ["shoulders", "back"], pat: "rear", prim: ["rearDelts", "upperBack"], sec: [], a: anim.ringT,
      how: "Lean back and open the straight arms into a T", cues: ["Arms straight, body rigid", "Open to a T at shoulder height", "Squeeze the shoulder blades"] },
    { id: "ringpistol", name: "Ring-assisted pistol squat", kind: ["main"], goals: ["hyp", "end"], uni: 1, eq: "rings", r: ["legs"], pat: "lunge", prim: ["quads", "glutes"], sec: ["adductors"], a: anim.ringPistol,
      how: "Hold the rings for balance and only as much help as needed", cues: ["Free leg straight forward", "Pull on the rings only to keep balance", "Heel down, knee over toes"] },
    // bands
    { id: "bandgm", name: "Band good morning", kind: ["main"], goals: ["hyp", "end"], eq: "band", r: ["legs", "back"], pat: "hinge", prim: ["hamstrings", "glutes"], sec: ["lowerBack"], a: anim.bandGM,
      how: "Stand on the band, loop it behind the neck, hinge forward", cues: ["Band across the upper back, not the neck", "Push the hips back", "Flat back, stand up by squeezing the glutes"] },
    { id: "bandkick", name: "Band glute kickback", kind: ["main"], goals: ["hyp", "end"], uni: 1, eq: "band", r: ["legs"], pat: "glute", prim: ["glutes"], sec: ["hamstrings"], a: anim.bandKick,
      how: "On all fours, band from the hands around the foot, kick back", cues: ["Drive the heel back and up", "Hips stay level", "Control the return"] },
    { id: "bandbridge", name: "Banded glute bridge", kind: ["main"], goals: ["hyp", "end"], eq: "band", r: ["legs"], pat: "bridge", prim: ["glutes"], sec: ["hamstrings"], a: anim.bandBridge,
      how: "Band across the hips, ends pinned under the hands", cues: ["Hands press the band to the floor", "Drive the hips up against the band", "Pause at the top"] },
    { id: "bandclam", name: "Band clamshell", kind: ["main", "warm"], role: "act", goals: ["hyp", "end"], uni: 1, eq: "band", r: ["legs"], pat: "abd", prim: ["glutes"], sec: [], a: anim.bandClam,
      how: "Side-lying with bent knees, open the top knee against a band", cues: ["Feet stay together", "Hips stacked, don't roll back", "Open slowly, close slower"] },
    { id: "banddl", name: "Band deadlift", kind: ["main"], goals: ["hyp", "end"], eq: "band", r: ["legs", "back", "full"], pat: "hinge", prim: ["glutes", "hamstrings", "quads"], sec: ["lowerBack", "forearms"], a: anim.bandDL,
      how: "Stand on the band, hips back and knees bent, stand up tall", cues: ["Flat back, chest proud", "Push the floor away", "Lock out with the glutes"] },
    { id: "bandhamcurl", name: "Band hamstring curl", kind: ["main"], goals: ["hyp", "end"], eq: "band", r: ["legs"], pat: "curl-leg", prim: ["hamstrings"], sec: ["calves"], a: anim.bandHam,
      how: "Face down, band anchored low behind you, curl the heel toward the glutes", cues: ["Hips pressed into the floor", "Curl all the way", "Slow on the way back"] },
    { id: "bandsplit", name: "Band split squat", kind: ["main"], goals: ["hyp", "end"], uni: 1, eq: "band", r: ["legs"], pat: "lunge", prim: ["quads", "glutes"], sec: ["adductors"], a: anim.bandSplit,
      how: "Band under the front foot, hands at the shoulders", cues: ["Front foot pins the band", "Drop straight down", "Drive up through the front heel"] },
    { id: "bandpulldown", name: "Kneeling band pulldown", kind: ["main"], goals: ["hyp", "end"], eq: "band", r: ["back", "arms"], pat: "vpull", prim: ["lats"], sec: ["biceps", "upperBack"], a: anim.bandPulldown,
      how: "Anchor high, kneel and pull the elbows down to the ribs", cues: ["Chest up, slight lean back", "Pull the elbows to the back pockets", "Let the arms rise slowly"] },
    { id: "bandstraight", name: "Straight-arm pulldown", kind: ["main"], goals: ["hyp", "end"], eq: "band", r: ["back", "core"], pat: "vpull", prim: ["lats"], sec: ["triceps", "abs"], a: anim.bandStraight,
      how: "Anchor high, sweep straight arms down to the thighs", cues: ["Arms stay straight", "Ribs down, no arching", "Squeeze the lats at the bottom"] },
    { id: "bandohtri", name: "Band overhead triceps extension", kind: ["main"], goals: ["hyp", "end"], eq: "band", r: ["arms"], pat: "ext-arm", prim: ["triceps"], sec: [], a: anim.bandOHTri,
      how: "Anchor low behind you, extend the arms forward and up", cues: ["Elbows point forward and stay put", "Fully straighten the arms", "Return slowly behind the head"] },
    { id: "pallof", name: "Pallof press", kind: ["main"], goals: ["hyp", "end"], eq: "band", r: ["core"], pat: "antirot", prim: ["obliques", "abs"], sec: ["shoulders"], a: anim.pallof,
      how: "Anchor to your side at chest height, press straight forward and resist the twist", cues: ["Stand side-on to the anchor", "Press straight out, don't let the band turn you", "Hold 2 s with straight arms"] },
    { id: "bandrevfly", name: "Band reverse fly", kind: ["main"], goals: ["hyp", "end"], eq: "band", r: ["shoulders", "back"], pat: "rear", prim: ["rearDelts", "upperBack"], sec: [], a: anim.bandRevFly,
      how: "Hinge forward and pull the band apart below the chest", cues: ["Flat back, hips hinged", "Slight bend in the elbows", "Squeeze the shoulder blades at the top"] },
    { id: "bandfront", name: "Band front raise", kind: ["main"], goals: ["hyp", "end"], eq: "band", r: ["shoulders"], pat: "front", prim: ["shoulders"], sec: ["upperBack"], a: anim.bandFront,
      how: "Stand on the band, raise straight arms to shoulder height", cues: ["Arms nearly straight", "Stop at shoulder height", "No swinging from the hips"] },
    { id: "sbandlat", name: "Band lat stretch", kind: ["str"], eq: "band", r: ["back", "shoulders"], prim: ["lats"], sec: ["shoulders", "triceps"], a: anim.bandLat,
      how: "Hold a high anchor and sit the hips back", cues: ["Arms long, head between the arms", "Sit back and let the band pull", "Breathe into the side of the ribs"] }
  ]);
})();
