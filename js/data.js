/* Muskelkater – exercise library.
   Animation spec: v = 's' (side view, facing right) | 'f' (front view)
   Angles in degrees: 0 = pointing down, 90 = forward (right), 180 = up, -90 = backward.
   t torso, hd head, uN/fN near upper/fore arm, uF/fF far arm, tN/sN near thigh/shin, tF/sF far leg.
   root: [joint, x, y] pins a joint in place. ik: {handN:[x,y,sign] | 'jointName'} solves a limb to a target.
   Ground is y = 0. */

const MUSCLE = {
  chest: "Chest", shoulders: "Front & side delts", rearDelts: "Rear delts", biceps: "Biceps",
  triceps: "Triceps", forearms: "Forearms & grip", abs: "Abs", obliques: "Obliques",
  upperBack: "Upper back & traps", lats: "Lats", lowerBack: "Lower back", glutes: "Glutes",
  quads: "Quads", hamstrings: "Hamstrings", adductors: "Adductors", hipFlexors: "Hip flexors", calves: "Calves"
};

const REGIONS = [
  { id: "full", label: "Full body" }, { id: "chest", label: "Chest" }, { id: "back", label: "Back" },
  { id: "shoulders", label: "Shoulders" }, { id: "arms", label: "Arms" }, { id: "core", label: "Core" },
  { id: "legs", label: "Legs & glutes" }
];

const R = (j, x, y) => [j, x, y];
const both = (u, f) => ({ uN: u, fN: f, uF: u, fF: f });
const legs = (t, s) => ({ tN: t, sN: s, tF: t, sF: s });
const SQ_B = { t: 150, hd: 160, ...legs(80, -20) };
const LUNGE_B = { tN: 80, sN: 0, tF: -20, sF: -80 };
const DEEP = { t: 160, hd: 165, ...legs(100, -32) };
const SUP = { t: -90, hd: -100 };
const QUAD = { t: 107, hd: 110, ...legs(0, -90), ftN: -90, ftF: -90 };
const GOB = both(20, 160);
const HIPS = both(-20, 70);
const STAND = R("footN", 0, -2);

const A = {};
A.jacks = { v: "f", root: R("hip", 0, -45), d: 1.1, k: [{ ...both(12, 10), ...legs(3, 2) }, { ...both(165, 172), ...legs(15, 15), dy: -2 }] };
A.march = { v: "s", root: R("hip", 0, -45), d: 1.2, k: [{ tN: 80, sN: 0, tF: 0, sF: 0, uN: -30, fN: -10, uF: 40, fF: 120 }, { tN: 0, tF: 80, uN: 40, fN: 120, uF: -30, fF: -10 }] };
A.circles = { v: "s", root: STAND, d: 2.4, loop: 1, ease: "lin", k: [both(0, 0), both(90, 90), both(180, 180), both(270, 270), both(360, 360)] };
A.hinge = { v: "s", root: STAND, rel: 1, d: 3, k: [both(40, 160), { t: 110, hd: 120, ...legs(35, -8) }] };
A.squat = { v: "s", root: STAND, d: 3, k: [both(20, 30), { ...SQ_B, ...both(90, 90) }] };
A.lungeReach = { v: "s", root: STAND, d: 3.2, k: [{}, { ...LUNGE_B, uN: 175, fN: 178, uF: 172, fF: 176 }] };
A.lunge = { v: "s", root: STAND, d: 3, k: [HIPS, LUNGE_B] };
A.splitSquat = { v: "s", root: STAND, d: 3, k: [{ ...HIPS, tN: 25, sN: 0, ik: { footF: [-46, -2] } }, { tN: 80, sN: 0 }] };
A.catcow = { v: "s", root: R("kneeN", -14, -2), d: 4, k: [{ ...QUAD, sp: -5, hd: 140, ik: { handN: [15, -2], handF: [15, -2] } }, { sp: 7, hd: 55 }] };
A.legswing = { v: "s", root: R("footF", 0, -2), d: 1.5, k: [{ tN: 55, sN: 45, uN: 80, fN: 85, uF: -10, fF: 0 }, { tN: -35, sN: -40 }] };
A.bridge = { v: "s", root: R("sho", -34, -4), d: 3, k: [{ ...SUP, ...both(90, 90), ik: { footN: [14, -2], footF: [14, -2] } }, { t: -70, hd: -95 }] };
A.bridgeSL = { v: "s", root: R("sho", -34, -4), d: 3, k: [{ ...SUP, ...both(90, 90), tF: 140, sF: 140, ik: { footN: [14, -2] } }, { t: -70, hd: -95, tF: 110, sF: 110 }] };
A.pullapart = { v: "f", root: R("hip", 0, -45), d: 2.2, k: [{ ...both(88, 88), suN: .28, sfN: .28, suF: .28, sfF: .28 }, { suN: 1, sfN: 1, suF: 1, sfF: 1 }], props: { band: [["handN", "handF"]] } };
A.dislocate = { v: "f", root: R("hip", 0, -45), d: 3.2, k: [both(30, 30), both(175, 178)], props: { band: [["handN", "handF"]] } };
const DB = { ...SUP, ...both(180, 180), ...legs(180, 90) };
A.deadbug = { v: "s", root: R("hip", 0, -5), d: 5.2, loop: 1, k: [DB, { uN: 265, fN: 265, tF: 95, sF: 95 }, { uN: 180, fN: 180, tF: 180, sF: 90 }, { uF: 265, fF: 265, tN: 95, sN: 95 }, { uF: 180, fF: 180, tN: 180, sN: 90 }] };
A.kbDeadbug = { v: "s", root: R("hip", 0, -5), d: 5.2, loop: 1, k: [DB, { tF: 95, sF: 95 }, { tF: 180, sF: 90 }, { tN: 95, sN: 95 }, { tN: 180, sN: 90 }], props: { kb: ["handN"] } };
A.pushup = { v: "s", root: R("toeN", -38, -1), d: 2.6, k: [{ t: 108, hd: 112, ...legs(-72, -72), ik: { handN: [29, -1], handF: [29, -1] } }, { t: 95, hd: 98, ...legs(-85, -85) }] };
A.pike = { v: "s", root: R("toeN", -16, -1), d: 2.8, k: [{ t: 70, hd: 62, ...legs(-28, -28), ik: { handN: [24, -1], handF: [24, -1] } }, { t: 35, hd: 25, ...legs(-40, -40) }] };
A.plank = { v: "s", root: R("toeN", -40, -1), d: 4, k: [{ t: 97, hd: 100, ...legs(-83, -83), uN: 0, fN: 90, uF: 0, fF: 90 }, { t: 97.6, sp: -1.2 }] };
A.sideplank = { v: "f", root: R("footF", 30, -2), d: 4, k: [{ rot: -75, uF: 90, fF: 90, suF: .55, sfF: .55, uN: 90, fN: 90, ...legs(2, 2) }, { rot: -72 }] };
A.superman = { v: "s", root: R("hip", -8, -5), d: 3, k: [{ t: 90, hd: 100, ...legs(-90, -90), ...both(90, 90) }, { t: 103, hd: 110, ...legs(-100, -100), ...both(110, 112) }] };
A.proneY = { v: "s", root: R("hip", -8, -5), d: 3, k: [{ t: 90, hd: 100, ...legs(-90, -90), ...both(95, 95) }, { t: 97, hd: 106, ...both(122, 124) }] };
A.calf = { v: "s", root: R("toeN", 7, -0.5), d: 2, k: [{ ftN: 90, ftF: 90 }, { ftN: 42, ftF: 42 }] };
A.squatJump = { v: "s", root: STAND, d: 1.6, k: [{ t: 145, hd: 155, ...legs(80, -20), ...both(-30, -30), ftN: 70, ftF: 70 }, { t: 180, hd: 180, ...legs(0, 0), ...both(170, 175), dy: -12, ftN: 30, ftF: 30 }] };

// Rings
const RINGS = (x, at) => ({ rings: { a: [x, -114], at: at || ["handN", "handF"] } });
A.ringRow = { v: "s", root: R("footN", 26, -2), d: 2.8, k: [{ t: 230, hd: 225, ...legs(50, 50), ik: { handN: [1.7, -60.5, -1], handF: [1.7, -60.5, -1] } }, { t: 205, hd: 200, ...legs(25, 25), ik: { handN: [2, -60, -1], handF: [2, -60, -1] } }], props: RINGS(6) };
A.ringPush = { v: "s", root: R("toeN", -38, -1), d: 2.6, k: [{ t: 118, hd: 120, ...legs(-62, -62), ik: { handN: [26, -10], handF: [26, -10] } }, { t: 103, hd: 106, ...legs(-77, -77) }], props: RINGS(26) };
A.ringDip = { v: "s", root: R("handN", 0, -58), d: 3, k: [{ t: 180, hd: 180, ...both(0, 0), ...legs(12, -70) }, { t: 165, hd: 170, ...both(-60, 20) }], props: RINGS(0) };
A.ringCurl = { v: "s", root: R("footN", 24, -2), d: 2.8, k: [{ t: 225, hd: 220, ...legs(45, 45), ik: { handN: [-2.2, -71.4, -1], handF: [-2.2, -71.4, -1] } }, { t: 205, hd: 200, ...legs(25, 25), ik: { handN: [-4, -80.6, -1], handF: [-4, -80.6, -1] } }], props: RINGS(16) };
A.ringTri = { v: "s", root: R("footN", -22, -2), d: 2.8, k: [{ t: 150, hd: 150, ...legs(-30, -30), ik: { handN: [42.6, -78.5, 1], handF: [42.6, -78.5, 1] } }, { t: 140, hd: 140, ...legs(-40, -40), ik: { handN: [36.7, -61.1, 1], handF: [36.7, -61.1, 1] } }], props: RINGS(55) };
A.ringFace = { v: "s", root: R("footN", 26, -2), d: 2.8, k: [{ t: 230, hd: 225, ...legs(50, 50), ik: { handN: [1.7, -60.5, 1], handF: [1.7, -60.5, 1] } }, { t: 205, hd: 200, ...legs(25, 25), ik: { handN: [-3.7, -79.8, 1], handF: [-3.7, -79.8, 1] } }], props: RINGS(6) };
A.ringFallout = { v: "s", root: R("kneeN", -15, -2), d: 3.4, k: [{ t: 165, hd: 165, ...legs(-20, -90), ftN: -90, ftF: -90, ...both(40, 40) }, { t: 125, hd: 125, tN: -55, tF: -55, ...both(112, 112) }], props: RINGS(45) };
A.ringPull = { v: "s", root: R("handN", 0, -96), d: 3, k: [{ t: 180, hd: 180, ...both(180, 180), ...legs(20, -70) }, { t: 172, hd: 175, ...both(-30, 160) }], props: RINGS(0) };
A.ringTuck = { v: "s", root: R("handN", 26, -1), d: 2.4, k: [{ t: 97, hd: 100, ...both(0, 0), ...legs(-83, -83) }, { t: 80, hd: 70, ...legs(75, -60) }], props: RINGS(-20, ["footN"]) };
A.ringY = { v: "s", root: R("footN", 22, -2), d: 2.8, k: [{ t: 218, hd: 213, ...legs(38, 38), ...both(128, 128) }, { t: 205, hd: 200, ...legs(25, 25), ...both(205, 205) }], props: RINGS(12) };
A.ringSquat = { v: "s", root: STAND, d: 4, k: [{ ...both(120, 120) }, { ...DEEP, ...both(140, 140) }], props: RINGS(30) };

// Bands
const BANDFOOT = { band: [["ballN", "handN"]] };
const anchorBand = (x, y) => ({ band: [[[x, y], "handN"]], anchor: [x, y] });
const SPLIT = { tN: 12, sN: 0, tF: -12, sF: 0 };
A.bandRow = { v: "s", root: R("footN", 4, -2), d: 2.6, k: [{ ...SPLIT, ...both(85, 85) }, both(-40, 85)], props: anchorBand(58, -70) };
A.bandPress = { v: "s", root: R("footN", 4, -2), d: 2.6, k: [{ ...SPLIT, ...both(-60, 88) }, both(88, 88)], props: anchorBand(-58, -70) };
A.bandOHP = { v: "f", root: R("hip", 0, -45), d: 2.6, k: [both(75, 172), both(168, 176)], props: { band: [["ballN", "handN"], ["ballF", "handF"]] } };
A.bandLat = { v: "f", root: R("hip", 0, -45), d: 2.6, k: [both(12, 12), both(85, 88)], props: { band: [["ballN", "handN"], ["ballF", "handF"]] } };
A.bandCurl = { v: "s", root: STAND, d: 2.4, k: [both(2, 4), both(4, 155)], props: BANDFOOT };
A.bandPushdown = { v: "s", root: STAND, d: 2.4, k: [{ t: 172, ...both(-4, 150) }, both(-4, 8)], props: anchorBand(24, -110) };
A.bandFace = { v: "s", root: R("footN", 4, -2), d: 2.6, k: [{ ...SPLIT, ...both(98, 98) }, both(-118, 92)], props: anchorBand(58, -88) };
A.bandSquat = { v: "s", root: STAND, d: 3, k: [both(35, 165), SQ_B], props: BANDFOOT };
A.bandRDL = { v: "s", root: STAND, d: 3, k: [both(0, 0), { t: 108, hd: 120, ...legs(20, -6) }], props: BANDFOOT };
A.bandCrunch = { v: "s", root: R("kneeN", 0, -2), rel: 1, d: 2.8, k: [{ t: 178, ...legs(0, -90), ftN: -90, ftF: -90, ...both(120, -100) }, { t: 110, hd: 80, sp: 6 }], props: anchorBand(-10, -112) };
A.bandWalk = { v: "f", root: R("hip", 0, -45), d: 2.4, loop: 1, k: [{ ...legs(4, 3), ...both(40, -40) }, { tN: 14, sN: 12 }, { tN: 4, sN: 3 }, { tF: 14, sF: 12 }, { tF: 4, sF: 3 }], props: { band: [["kneeN", "kneeF"]] } };
A.bandPullThrough = { v: "s", root: R("footN", 4, -2), d: 2.6, k: [{ t: 105, hd: 115, ...legs(35, -10), ...both(-25, -25) }, { t: 180, hd: 180, ...legs(0, 0), ...both(10, 15) }], props: anchorBand(-55, -10) };

// Kettlebells
const KB = (mode) => ({ kb: ["handN"], kbMode: mode || "hang" });
A.goblet = { v: "s", root: STAND, d: 3, k: [GOB, { t: 155, hd: 165, ...legs(80, -20) }], props: KB() };
A.swing = { v: "s", root: R("footN", 2, -2), d: 1.5, k: [{ t: 115, hd: 130, ...legs(38, -10), ...both(-18, -22) }, { t: 182, hd: 180, ...legs(0, 0), ...both(92, 94) }], props: KB("arm") };
A.kbRDL = { v: "s", root: STAND, d: 3, k: [both(0, 0), { t: 108, hd: 120, ...legs(20, -6) }], props: KB() };
A.kbRow = { v: "s", root: R("footN", 8, -2), d: 2.4, k: [{ t: 112, hd: 120, ...legs(22, -6), uN: 0, fN: 0, ik: { handF: "kneeF" } }, { uN: -125, fN: -5 }], props: KB() };
A.kbFloor = { v: "s", root: R("hip", 0, -5), d: 2.6, k: [{ ...SUP, uN: 90, suN: .5, fN: 180, uF: 90, fF: 90, ik: { footN: [20, -2], footF: [20, -2] } }, { uN: 180, suN: 1, fN: 180 }], props: KB() };
A.kbPress = { v: "s", root: STAND, d: 2.6, k: [{ uN: 18, fN: 172, uF: -20, fF: 70 }, { uN: 178, fN: 180 }], props: KB() };
A.kbLunge = { v: "s", root: STAND, d: 3, k: [GOB, LUNGE_B], props: KB() };
A.kbCurl = { v: "s", root: STAND, d: 2.4, k: [both(2, 3), both(8, 150)], props: KB() };
A.kbTri = { v: "s", root: STAND, d: 2.6, k: [both(172, 176), both(168, -12)], props: KB() };
A.kbMarch = { v: "s", root: R("hip", 0, -45), d: 1.6, k: [{ tN: 80, sN: 0, tF: 0, sF: 0, uN: 0, fN: 0, uF: 40, fF: 120 }, { tN: 0, tF: 80, uF: -30, fF: -10 }], props: KB() };
A.thruster = { v: "s", root: STAND, d: 2, k: [{ t: 155, hd: 165, ...legs(80, -20), ...GOB }, { t: 180, hd: 180, ...legs(0, 0), ...both(178, 180) }], props: KB() };

// Mobility
A.hipFlexRock = { v: "s", root: R("kneeF", -14, -2), d: 3.6, k: [{ t: 180, tF: 0, sF: -90, ftF: -90, ...HIPS, ik: { footN: [10, -2] } }, { tF: -25 }] };
A.deepSquat = { v: "s", root: STAND, d: 4, k: [{ ...DEEP, ...both(60, 140) }, { t: 165, ...both(172, 176) }] };
A.thread = { v: "s", root: R("kneeN", -14, -2), d: 4, k: [{ ...QUAD, hd: 150, uN: 180, fN: 180, ik: { handF: [15, -2] } }, { t: 80, hd: 40, uN: -20, fN: -88 }] };
const CHILD = { t: 85, hd: 80, ...legs(68, -90), ftN: -90, ftF: -90, sp: 4, ik: { handN: [40, -2], handF: [40, -2] } };
const COBRA = { t: 135, hd: 150, tN: -85, tF: -85, sp: -4 };
A.childCobra = { v: "s", root: R("kneeN", 0, -2), d: 9, loop: 1, k: [CHILD, { t: 107, hd: 110, tN: 0, tF: 0, sp: 0 }, COBRA, { t: 107, hd: 110, tN: 0, tF: 0, sp: 0 }, { t: 85, hd: 80, tN: 68, tF: 68, sp: 4 }] };
A.rollDown = { v: "s", root: STAND, d: 5, k: [{ ik: { handN: [3, -42], handF: [3, -42] } }, { t: 40, hd: 10, sp: 9, ...legs(12, -4), ik: { handN: [10, -4], handF: [10, -4] } }] };
A.gobletPry = { v: "s", root: STAND, d: 4, k: [{ ...DEEP, t: 158, ...GOB }, { t: 166, hd: 170, tN: 95, tF: 95 }], props: KB() };
A.bandFloss = { v: "s", root: R("hip", 0, -5), d: 3, k: [{ ...SUP, tF: 90, sF: 90, tN: 150, sN: 150, ik: { handN: "kneeN", handF: "kneeN" } }, { tN: 188, sN: 188 }], props: BANDFOOT };

// Stretches (gentle breathing motion)
A.sQuad = { v: "s", root: R("footF", 0, -2), d: 5, k: [{ tN: -5, sN: -170, uF: 80, fF: 85, ik: { handN: "footN" } }, { tN: -10 }] };
A.sHipFlex = { v: "s", root: R("kneeF", -14, -2), d: 5, k: [{ t: 180, tF: -25, sF: -90, ftF: -90, uN: -20, fN: 70, uF: 178, fF: 180, ik: { footN: [10, -2] } }, { tF: -29, t: 184, hd: 184 }] };
A.sHam = { v: "s", root: R("footF", -6, -2), d: 5, k: [{ t: 125, hd: 130, tF: 30, sF: -15, ftN: 150, ik: { footN: [8, -3], handN: "kneeN", handF: "kneeN" } }, { t: 119, hd: 124 }] };
A.sFold = { v: "s", root: R("hip", 0, -5), d: 5, k: [{ t: 140, hd: 130, sp: 3, ...legs(90, 90), ik: { handN: "footN", handF: "footN" } }, { t: 128, hd: 118, sp: 5 }] };
A.sFig4 = { v: "s", root: R("hip", 0, -5), d: 5, k: [{ ...SUP, tN: 150, sN: 80, ik: { footF: [20, -2], handN: "kneeF", handF: "kneeF" } }, { tN: 158, ik: { footF: [16, -2] } }] };
A.sChild = { v: "s", root: R("kneeN", 0, -2), d: 5, k: [CHILD, { sp: 6, t: 87 }] };
A.sCobra = { v: "s", root: R("kneeN", 0, -2), d: 5, k: [{ ...CHILD, ...COBRA }, { t: 139, hd: 156 }] };
A.sChest = { v: "s", root: STAND, d: 5, k: [{ hd: 172, ...both(-40, -40) }, both(-55, -55)] };
A.sCross = { v: "f", root: R("hip", 0, -45), d: 5, k: [{ uN: -88, fN: -88, suN: .95, uF: 40, fF: -120 }, { uN: -94, fN: -94 }] };
A.sTri = { v: "f", root: R("hip", 0, -45), d: 5, k: [{ uN: 165, fN: -8, uF: 185, fF: -90 }, { uN: 169, uF: 188 }] };
A.sCalf = { v: "s", root: R("footF", -22, -2), d: 5, k: [{ t: 155, hd: 160, tF: -25, sF: -25, ftF: 90, ik: { footN: [8, -2], handN: "kneeN", handF: "kneeN" } }, { t: 151, hd: 156 }] };
A.sSide = { v: "f", root: R("hip", 0, -45), d: 5, k: [{ t: 166, hd: 162, uF: 200, fF: 208, uN: 30, fN: -30 }, { t: 160, hd: 156, uF: 206, fF: 214 }] };
A.sButterfly = { v: "f", root: R("hip", 0, -4), d: 5, k: [{ tN: 94, sN: -100, tF: 94, sF: -100, ik: { handN: "footN", handF: "footF" } }, { tN: 84, tF: 84 }] };
A.sDog = { v: "s", root: R("toeN", -28, -1), d: 5, k: [{ t: 40, hd: 25, ...legs(-25, -25), ik: { handN: [24, -1], handF: [24, -1] } }, { t: 45, hd: 30 }] };
A.sBandHam = { v: "s", root: R("hip", 0, -5), d: 5, k: [{ ...SUP, tF: 90, sF: 90, tN: 182, sN: 182, ik: { handN: "kneeN", handF: "kneeN" } }, { tN: 190, sN: 190 }], props: BANDFOOT };

/* kind: warm | main | mob | str.  role (warm): raise | mob | act.  goals (main): hyp, end.
   eq: bw | rings | band | kb.  load (kb): heavy | mid | light.  uni: one side at a time.  hold: isometric. */
const EX = [
  // ---------- Warm-up ----------
  { id: "jacks", name: "Jumping jacks", kind: ["warm", "main"], role: "raise", goals: ["end"], eq: "bw", r: ["full", "legs", "shoulders"], pat: "cardio", prim: ["calves", "shoulders"], sec: ["quads", "glutes"], a: A.jacks,
    how: "Classic full-body rhythm to raise heart rate and body temperature",
    cues: ["Land softly on the balls of your feet", "Keep knees soft and tracking over your toes", "Full arm arc overhead, breathe rhythmically"] },
  { id: "march", name: "High-knee march", kind: ["warm"], role: "raise", eq: "bw", r: ["full", "legs", "core"], prim: ["hipFlexors", "quads"], sec: ["abs", "calves"], a: A.march,
    how: "March on the spot, gradually speeding up. Low impact, joint-friendly.",
    cues: ["Drive each knee to hip height", "Stand tall, don't lean back", "Swing the opposite arm to the knee"] },
  { id: "circles", name: "Arm circles", kind: ["warm", "mob"], role: "mob", eq: "bw", r: ["shoulders", "chest", "back", "arms"], prim: ["shoulders"], sec: ["upperBack", "chest"], a: A.circles,
    how: "Big, slow circles forward, then reverse direction halfway",
    cues: ["Start small and let the circles grow", "Keep ribs down, no arching of the lower back", "Reverse the direction halfway through"] },
  { id: "hinge", name: "Good morning hinge", kind: ["warm"], role: "mob", eq: "bw", r: ["back", "legs"], prim: ["hamstrings", "glutes"], sec: ["lowerBack"], a: A.hinge,
    how: "Bodyweight hip hinge that wakes up the whole posterior chain",
    cues: ["Push the hips back like closing a car door", "Keep a long, neutral spine", "Soft knees, feel the stretch in your hamstrings"] },
  { id: "wsquat", name: "Bodyweight squat", kind: ["warm"], role: "act", eq: "bw", r: ["legs", "full"], pat: "squat", prim: ["quads", "glutes"], sec: ["adductors", "abs"], a: A.squat,
    how: "Easy-paced squats to groove the pattern before loading it",
    cues: ["Feet shoulder-width, toes slightly out", "Knees track over your toes", "Sit between your hips, chest proud"] },
  { id: "lungereach", name: "Reverse lunge with reach", kind: ["warm", "mob"], role: "mob", eq: "bw", uni: 1, r: ["legs", "core", "shoulders", "full"], prim: ["hipFlexors", "glutes", "quads"], sec: ["abs", "shoulders"], a: A.lungeReach,
    how: "Step back into a lunge and reach both arms overhead to open the front of the hip",
    cues: ["Step back long, lower the back knee gently", "Squeeze the back glute to open the hip", "Reach tall through your fingertips"] },
  { id: "catcow", name: "Cat–cow", kind: ["warm", "mob"], role: "mob", eq: "bw", r: ["back", "core"], prim: ["lowerBack", "upperBack"], sec: ["abs"], a: A.catcow,
    how: "Flow between a rounded and an arched spine on hands and knees",
    cues: ["Hands under shoulders, knees under hips", "Move segment by segment through the spine", "Inhale into cow, exhale into cat"] },
  { id: "legswing", name: "Leg swings", kind: ["warm", "mob"], role: "mob", eq: "bw", uni: 1, r: ["legs"], prim: ["hamstrings", "hipFlexors"], sec: ["glutes"], a: A.legswing,
    how: "Front-to-back swings. Hold on to a wall or door frame for balance.",
    cues: ["Hold on to something for balance", "Swing relaxed, grow the range gradually", "Keep the torso still and tall"] },
  { id: "wbridge", name: "Glute bridge", kind: ["warm", "mob", "main"], role: "act", goals: ["end"], eq: "bw", r: ["legs", "core"], pat: "bridge", prim: ["glutes"], sec: ["hamstrings", "abs"], a: A.bridge,
    how: "Lift the hips from the floor by squeezing the glutes",
    cues: ["Feet hip-width, heels close to your hips", "Push through the heels, squeeze glutes at the top", "Ribs down, don't arch the lower back"] },
  { id: "pullapart", name: "Band pull-apart", kind: ["warm", "main"], role: "act", goals: ["hyp", "end"], eq: "band", r: ["back", "shoulders"], pat: "rear", prim: ["rearDelts", "upperBack"], sec: [], a: A.pullapart,
    how: "Hold a light band at chest height and pull it apart to your chest",
    cues: ["Arms straight, band at chest height", "Pull by squeezing the shoulder blades together", "Return slowly, shoulders away from your ears"] },
  { id: "dislocate", name: "Band pass-through", kind: ["warm", "mob"], role: "mob", eq: "band", r: ["shoulders", "chest", "back", "arms"], prim: ["shoulders", "chest"], sec: ["upperBack"], a: A.dislocate,
    how: "Move a band with straight arms from in front of the hips to overhead and behind",
    cues: ["Wide grip, widen it if anything pinches", "Keep the arms straight throughout", "Ribs down, move slowly overhead and back"] },
  { id: "deadbug", name: "Dead bug", kind: ["warm", "main", "mob"], role: "act", goals: ["hyp", "end"], eq: "bw", r: ["core"], pat: "antiext", prim: ["abs"], sec: ["hipFlexors", "obliques"], a: A.deadbug, hold: 0,
    how: "Lying on your back, extend the opposite arm and leg while the trunk stays still",
    cues: ["Press the lower back gently into the floor", "Extend opposite arm and leg slowly", "Exhale fully as you extend"] },
  { id: "wpush", name: "Easy push-ups", kind: ["warm"], role: "act", eq: "bw", r: ["chest", "arms", "shoulders"], prim: ["chest", "triceps"], sec: ["shoulders"], a: A.pushup,
    how: "A few easy reps, on the knees if needed, to prime the pushing muscles",
    cues: ["Keep it easy, well short of fatigue", "Body in one straight line", "Smooth tempo, full range"] },
  { id: "wrow", name: "Easy ring rows", kind: ["warm"], role: "act", eq: "rings", r: ["back", "arms"], prim: ["lats", "upperBack"], sec: ["biceps"], a: A.ringRow,
    how: "Stand fairly upright so the reps feel light",
    cues: ["Stand more upright to keep it easy", "Pull the rings to your lower ribs", "Squeeze the shoulder blades together"] },

  // ---------- Main: bodyweight ----------
  { id: "pushup", name: "Push-up", kind: ["main"], goals: ["hyp", "end"], eq: "bw", r: ["chest", "arms", "shoulders", "core", "full"], pat: "push", prim: ["chest", "triceps"], sec: ["shoulders", "abs"], a: A.pushup,
    how: "Too hard: hands on a raised surface or knees down. Too easy: slow 4 s descent with a pause.",
    cues: ["Hands slightly wider than shoulders, elbows about 45° from the body", "One straight line from head to heels, squeeze the glutes", "Lower until the chest is a fist's height off the floor"] },
  { id: "closepush", name: "Close-grip push-up", kind: ["main"], goals: ["hyp", "end"], eq: "bw", r: ["arms", "chest"], pat: "push", prim: ["triceps"], sec: ["chest", "shoulders"], a: A.pushup,
    how: "Hands under the shoulders shifts the work to the triceps",
    cues: ["Hands directly under the shoulders", "Elbows brush the ribs on the way down", "Lock out fully at the top"] },
  { id: "pike", name: "Pike push-up", kind: ["main"], goals: ["hyp", "end"], eq: "bw", r: ["shoulders", "arms"], pat: "vpush", prim: ["shoulders", "triceps"], sec: ["upperBack"], a: A.pike,
    how: "Hips high in an upside-down V. Feet on a step makes it harder.",
    cues: ["Hips high, form an upside-down V", "Lower the head forward of the hands to make a triangle", "Push the floor away until the arms lock"] },
  { id: "squat", name: "Tempo squat", kind: ["main"], goals: ["hyp", "end"], eq: "bw", r: ["legs", "full"], pat: "squat", prim: ["quads", "glutes"], sec: ["adductors"], a: A.squat,
    how: "Bodyweight squat with a slow 3 s lowering and a 1 s pause at the bottom",
    cues: ["3 seconds down, 1 second pause, drive up", "Knees track over the middle toes", "Keep the whole foot on the floor"] },
  { id: "lunge", name: "Reverse lunge", kind: ["main"], goals: ["hyp", "end"], eq: "bw", uni: 1, r: ["legs", "full"], pat: "lunge", prim: ["quads", "glutes"], sec: ["hamstrings", "adductors"], a: A.lunge,
    how: "Step back into a lunge, alternate sides per block",
    cues: ["Long step back, front shin stays fairly vertical", "Lower until the back knee hovers above the floor", "Drive through the front heel to stand"] },
  { id: "splitsquat", name: "Split squat", kind: ["main"], goals: ["hyp"], eq: "bw", uni: 1, r: ["legs"], pat: "lunge", prim: ["quads", "glutes"], sec: ["adductors"], a: A.splitSquat,
    how: "Stay in a staggered stance and move straight up and down",
    cues: ["Stance about one leg-length long", "Drop straight down, torso tall", "Front knee tracks over the middle toes"] },
  { id: "bridgesl", name: "Single-leg glute bridge", kind: ["main"], goals: ["hyp", "end"], eq: "bw", uni: 1, r: ["legs", "core"], pat: "bridge", prim: ["glutes", "hamstrings"], sec: ["abs"], a: A.bridgeSL,
    how: "One foot planted, the other leg extended in line with the thigh",
    cues: ["Keep the hips level, no dropping to one side", "Drive through the planted heel", "Pause 1 s at the top with glutes squeezed"] },
  { id: "plank", name: "Forearm plank", kind: ["main"], goals: ["hyp", "end"], hold: 1, eq: "bw", r: ["core", "full"], pat: "antiext", prim: ["abs"], sec: ["shoulders", "glutes"], a: A.plank,
    how: "Too easy: walk the elbows further forward.",
    cues: ["Elbows under the shoulders", "Squeeze the glutes and brace like before a punch", "Neutral neck, look at the floor"] },
  { id: "sideplank", name: "Side plank", kind: ["main"], goals: ["hyp", "end"], hold: 1, uni: 1, eq: "bw", r: ["core"], pat: "antilat", prim: ["obliques"], sec: ["glutes", "shoulders"], a: A.sideplank,
    how: "Easier: bottom knee down. Harder: lift the top leg.",
    cues: ["Elbow directly under the shoulder", "Lift the hips, straight line from head to feet", "Stack or stagger the feet for balance"] },
  { id: "superman", name: "Back extension (superman)", kind: ["main"], goals: ["hyp", "end"], eq: "bw", r: ["back", "core"], pat: "ext", prim: ["lowerBack", "glutes"], sec: ["upperBack"], a: A.superman,
    how: "Lying face down, lift chest and legs a few centimetres",
    cues: ["Lift only a few centimetres, no cranking the neck", "Squeeze the glutes and reach long", "Hold 1–2 s at the top"] },
  { id: "proney", name: "Prone Y-raise", kind: ["main"], goals: ["hyp", "end"], eq: "bw", r: ["back", "shoulders"], pat: "rear", prim: ["upperBack", "rearDelts"], sec: ["lowerBack"], a: A.proneY,
    how: "Face down, arms in a Y with thumbs up, lift the arms from the floor",
    cues: ["Thumbs point to the ceiling", "Pull the shoulder blades down and back", "Forehead stays close to the floor"] },
  { id: "climbers", name: "Mountain climbers", kind: ["main"], goals: ["end"], eq: "bw", r: ["core", "full"], pat: "cardio", prim: ["abs", "hipFlexors"], sec: ["shoulders", "quads"], a: { v: "s", root: R("handN", 28, -1), d: 0.8, k: [{ t: 104, hd: 108, ...both(0, 0), ik: { footN: [-37, -2], footF: [2, -6] } }, { ik: { footN: [2, -6], footF: [-37, -2] } }] },
    how: "Fast alternating knee drives from a high plank",
    cues: ["Hands under the shoulders, hips level", "Drive the knees toward the chest rhythmically", "Keep breathing, don't hold your breath"] },
  { id: "calf", name: "Calf raise", kind: ["main"], goals: ["hyp", "end"], eq: "bw", r: ["legs"], pat: "calf", prim: ["calves"], sec: [], a: A.calf,
    how: "Harder: one leg at a time or with the heels hanging off a step.",
    cues: ["Rise as high as you can", "Pause 1 s at the top", "Lower slowly all the way down"] },
  { id: "squatjump", name: "Squat jump", kind: ["main"], goals: ["end"], eq: "bw", r: ["legs", "full"], pat: "jump", prim: ["quads", "glutes", "calves"], sec: [], a: A.squatJump,
    how: "Explosive squats. Swap for tempo squats if your knees complain.",
    cues: ["Land quietly, absorb through hips and knees", "Knees track over the toes on landing", "Reset your stance before the next jump"] },

  // ---------- Main: rings ----------
  { id: "ringrow", name: "Ring row", kind: ["main"], goals: ["hyp", "end"], eq: "rings", r: ["back", "arms", "full"], pat: "pull", prim: ["lats", "upperBack"], sec: ["biceps", "rearDelts"], a: A.ringRow,
    how: "Walk the feet forward to make it harder, back to make it easier",
    cues: ["Body rigid from heels to head", "Pull the rings to the lower ribs, elbows close", "Lower with control, arms fully straight"] },
  { id: "ringpush", name: "Ring push-up", kind: ["main"], goals: ["hyp", "end"], eq: "rings", r: ["chest", "arms", "core"], pat: "push", prim: ["chest", "triceps"], sec: ["shoulders", "abs"], a: A.ringPush,
    how: "Rings a few centimetres above the floor. Higher rings make it easier.",
    cues: ["Keep the rings close, don't let them drift wide", "Body stays in one straight line", "Turn the rings out slightly at the top"] },
  { id: "ringdip", name: "Ring dip", kind: ["main"], goals: ["hyp"], adv: 1, eq: "rings", r: ["chest", "arms", "shoulders"], pat: "push", prim: ["chest", "triceps"], sec: ["shoulders"], a: A.ringDip,
    how: "Advanced. Keep the feet on the floor for assistance if needed.",
    cues: ["Start from a stable support with straight arms", "Lower until shoulders are just below the elbows, only if pain-free", "Keep the rings close to your body"] },
  { id: "ringcurl", name: "Ring biceps curl", kind: ["main"], goals: ["hyp", "end"], eq: "rings", r: ["arms"], pat: "curl", prim: ["biceps"], sec: ["forearms"], a: A.ringCurl,
    how: "Lean back with palms up and curl yourself toward the rings",
    cues: ["Elbows stay high, pointing at the anchor", "Curl the hands toward your forehead", "Lower with control over 3 seconds"] },
  { id: "ringtri", name: "Ring triceps extension", kind: ["main"], goals: ["hyp", "end"], eq: "rings", r: ["arms"], pat: "ext-arm", prim: ["triceps"], sec: ["abs", "shoulders"], a: A.ringTri,
    how: "Lean into the rings from a plank and bend only at the elbows",
    cues: ["Lean in with a rigid plank", "Bend only the elbows, hands toward the forehead", "Press back to straight arms"] },
  { id: "ringface", name: "Ring face pull", kind: ["main"], goals: ["hyp", "end"], eq: "rings", r: ["shoulders", "back"], pat: "rear", prim: ["rearDelts", "upperBack"], sec: ["biceps"], a: A.ringFace,
    how: "Like a row, but the rings travel to the forehead with elbows high",
    cues: ["Elbows high and wide", "Pull the rings toward your forehead", "Squeeze the shoulder blades, pause 1 s"] },
  { id: "ringfallout", name: "Ring fallout", kind: ["main"], goals: ["hyp", "end"], eq: "rings", r: ["core"], pat: "antiext", prim: ["abs"], sec: ["lats", "shoulders"], a: A.ringFallout,
    how: "From kneeling, let the arms travel overhead as the body falls forward",
    cues: ["Start kneeling, rings in front of the hips", "Keep a hollow body, no sagging lower back", "Only go as far as you can pull back with control"] },
  { id: "ringpull", name: "Ring pull-up", kind: ["main"], goals: ["hyp"], adv: 1, eq: "rings", r: ["back", "arms"], pat: "vpull", prim: ["lats", "biceps"], sec: ["upperBack", "forearms"], a: A.ringPull,
    how: "Advanced. Use the feet on the floor to assist if needed.",
    cues: ["Start from a dead hang with engaged shoulders", "Pull the rings to your chest, let them rotate", "Lower all the way with control"] },
  { id: "ringtuck", name: "Ring knee tuck", kind: ["main"], goals: ["hyp", "end"], eq: "rings", r: ["core"], pat: "flex", prim: ["abs", "hipFlexors"], sec: ["shoulders"], a: A.ringTuck,
    how: "Feet in the straps, hands on the floor in a high plank",
    cues: ["Hands under the shoulders, arms locked", "Pull the knees toward the chest by rounding slightly", "Return to a straight plank without sagging"] },
  { id: "ringy", name: "Ring Y-raise", kind: ["main"], goals: ["hyp", "end"], eq: "rings", r: ["shoulders", "back"], pat: "rear", prim: ["rearDelts", "upperBack"], sec: ["shoulders"], a: A.ringY,
    how: "Lean back slightly and raise straight arms into a Y",
    cues: ["Arms stay straight", "Raise the arms into a Y overhead", "Thumbs up, ribs down"] },

  // ---------- Main: bands ----------
  { id: "bandrow", name: "Band row", kind: ["main"], goals: ["hyp", "end"], eq: "band", r: ["back", "arms"], pat: "pull", prim: ["upperBack", "lats"], sec: ["biceps", "rearDelts"], a: A.bandRow,
    how: "Anchor the band at chest height in a door frame",
    cues: ["Stand tall in a split stance", "Pull the hands to the lower ribs", "Squeeze the shoulder blades, return slowly"] },
  { id: "bandpress", name: "Band chest press", kind: ["main"], goals: ["hyp", "end"], eq: "band", r: ["chest", "arms", "shoulders"], pat: "push", prim: ["chest"], sec: ["triceps", "shoulders"], a: A.bandPress,
    how: "Anchor behind you at chest height and press forward",
    cues: ["Split stance, brace the core", "Press straight forward until the arms are long", "Control the return, elbows about 45°"] },
  { id: "bandohp", name: "Band overhead press", kind: ["main"], goals: ["hyp", "end"], eq: "band", r: ["shoulders", "arms"], pat: "vpush", prim: ["shoulders", "triceps"], sec: ["upperBack"], a: A.bandOHP,
    how: "Stand on the band and press the handles overhead",
    cues: ["Squeeze the glutes, ribs down", "Press up and slightly back over the head", "Lower to shoulder height with control"] },
  { id: "bandlat", name: "Band lateral raise", kind: ["main"], goals: ["hyp", "end"], eq: "band", r: ["shoulders"], pat: "lat", prim: ["shoulders"], sec: [], a: A.bandLat,
    how: "Stand on the band and raise the arms out to the sides",
    cues: ["Slight bend in the elbows", "Lead with the elbows to shoulder height", "Lower slowly, no swinging"] },
  { id: "bandcurl", name: "Band biceps curl", kind: ["main"], goals: ["hyp", "end"], eq: "band", r: ["arms"], pat: "curl", prim: ["biceps"], sec: ["forearms"], a: A.bandCurl,
    how: "Stand on the band, palms forward",
    cues: ["Elbows pinned to your sides", "Curl all the way up and squeeze", "Lower over 3 seconds"] },
  { id: "bandpushdown", name: "Band triceps pushdown", kind: ["main"], goals: ["hyp", "end"], eq: "band", r: ["arms"], pat: "ext-arm", prim: ["triceps"], sec: [], a: A.bandPushdown,
    how: "Anchor the band high and push down",
    cues: ["Upper arms stay still at your sides", "Fully straighten the elbows", "Let the band back up slowly"] },
  { id: "bandface", name: "Band face pull", kind: ["main"], goals: ["hyp", "end"], eq: "band", r: ["shoulders", "back"], pat: "rear", prim: ["rearDelts", "upperBack"], sec: [], a: A.bandFace,
    how: "Anchor at head height and pull toward the face",
    cues: ["Elbows high and wide", "Pull the band toward your eyes", "Rotate the hands back at the end"] },
  { id: "bandsquat", name: "Band squat", kind: ["main"], goals: ["hyp", "end"], eq: "band", r: ["legs", "full"], pat: "squat", prim: ["quads", "glutes"], sec: ["adductors"], a: A.bandSquat,
    how: "Stand on the band, hands at the shoulders",
    cues: ["Feet shoulder-width on the band", "Sit down between the hips, chest up", "Drive up hard, the band gets heavier at the top"] },
  { id: "bandrdl", name: "Band Romanian deadlift", kind: ["main"], goals: ["hyp", "end"], eq: "band", r: ["legs", "back"], pat: "hinge", prim: ["hamstrings", "glutes"], sec: ["lowerBack"], a: A.bandRDL,
    how: "Stand on the band and hinge at the hips",
    cues: ["Push the hips back, soft knees", "Flat back, hands slide close to the legs", "Squeeze the glutes to stand tall"] },
  { id: "bandcrunch", name: "Kneeling band crunch", kind: ["main"], goals: ["hyp", "end"], eq: "band", r: ["core"], pat: "flex", prim: ["abs"], sec: ["obliques"], a: A.bandCrunch,
    how: "Anchor the band high, kneel and crunch down",
    cues: ["Hands stay beside the head", "Curl the ribs toward the pelvis", "Hips stay still, the movement is in the spine"] },
  { id: "bandwalk", name: "Lateral band walk", kind: ["main"], goals: ["hyp", "end"], eq: "band", r: ["legs"], pat: "abd", prim: ["glutes"], sec: ["adductors"], a: A.bandWalk,
    how: "Band above the knees, small steps sideways in a half-squat",
    cues: ["Stay low in a quarter squat", "Push the knees out against the band", "Small steps, keep tension the whole time"] },
  { id: "bandpullthrough", name: "Band pull-through", kind: ["main"], goals: ["hyp", "end"], eq: "band", r: ["legs", "back"], pat: "hinge", prim: ["glutes", "hamstrings"], sec: ["lowerBack"], a: A.bandPullThrough,
    how: "Anchor low behind you, pull the band through the legs",
    cues: ["Hinge back, arms long between the legs", "Drive the hips forward to stand", "Squeeze the glutes, don't lean back"] },

  // ---------- Main: kettlebells ----------
  { id: "goblet", name: "Goblet squat", kind: ["main"], goals: ["hyp", "end"], eq: "kb", load: "heavy", r: ["legs", "core", "full"], pat: "squat", prim: ["quads", "glutes"], sec: ["adductors", "abs", "upperBack"], a: A.goblet,
    how: "Hold the bell by the horns at your chest",
    cues: ["Bell close to the chest, elbows down", "Elbows track inside the knees at the bottom", "Drive up through the whole foot"] },
  { id: "swing", name: "Kettlebell swing", kind: ["main"], goals: ["hyp", "end"], eq: "kb", load: "heavy", r: ["legs", "back", "full", "core"], pat: "hinge", prim: ["glutes", "hamstrings"], sec: ["lowerBack", "abs", "forearms"], a: A.swing,
    how: "A hinge, not a squat. The hips do the work.",
    cues: ["Hinge and hike the bell back high between the thighs", "Snap the hips forward, arms only guide the bell", "Brace and squeeze the glutes at the top, stand tall"] },
  { id: "kbrdl", name: "Kettlebell Romanian deadlift", kind: ["main"], goals: ["hyp", "end"], eq: "kb", load: "heavy", r: ["legs", "back"], pat: "hinge", prim: ["hamstrings", "glutes"], sec: ["lowerBack", "forearms"], a: A.kbRDL,
    how: "Slow hinge with the bell held in front of the legs",
    cues: ["Push the hips back, slight knee bend", "Flat back, bell stays close to the legs", "Feel the hamstrings stretch, then squeeze up"] },
  { id: "kbrow", name: "Single-arm kettlebell row", kind: ["main"], goals: ["hyp", "end"], eq: "kb", load: "heavy", uni: 1, r: ["back", "arms"], pat: "pull", prim: ["lats", "upperBack"], sec: ["biceps", "rearDelts"], a: A.kbRow,
    how: "Support the free hand on the thigh, hinge forward",
    cues: ["Flat back, free hand on the thigh", "Pull the elbow toward the hip pocket", "No twisting, lower fully"] },
  { id: "kbfloor", name: "Kettlebell floor press", kind: ["main"], goals: ["hyp", "end"], eq: "kb", load: "mid", uni: 1, r: ["chest", "arms"], pat: "push", prim: ["chest", "triceps"], sec: ["shoulders"], a: A.kbFloor,
    how: "Lying on the floor, press the bell straight up",
    cues: ["Upper arm about 45° from the body", "Pause briefly with the elbow on the floor", "Press straight up, wrist stacked over the elbow"] },
  { id: "kbpress", name: "Kettlebell overhead press", kind: ["main"], goals: ["hyp", "end"], eq: "kb", load: "mid", uni: 1, r: ["shoulders", "arms", "core"], pat: "vpush", prim: ["shoulders", "triceps"], sec: ["abs", "upperBack"], a: A.kbPress,
    how: "Bell in the rack position, press overhead",
    cues: ["Squeeze the glutes and brace, no leaning back", "Press up until the biceps is beside the ear", "Lower back to the rack with control"] },
  { id: "kblunge", name: "Goblet reverse lunge", kind: ["main"], goals: ["hyp", "end"], eq: "kb", load: "mid", uni: 1, r: ["legs", "full"], pat: "lunge", prim: ["quads", "glutes"], sec: ["adductors", "abs"], a: A.kbLunge,
    how: "Hold the bell at the chest and step back",
    cues: ["Bell tight to the chest", "Long step back, back knee hovers", "Push through the front heel"] },
  { id: "kbcurl", name: "Kettlebell curl", kind: ["main"], goals: ["hyp", "end"], eq: "kb", load: "light", r: ["arms"], pat: "curl", prim: ["biceps"], sec: ["forearms"], a: A.kbCurl,
    how: "Hold the bell by the horns or one handle per hand",
    cues: ["Elbows stay at your sides", "Curl to the chest without swinging", "Lower over 3 seconds"] },
  { id: "kbtri", name: "Overhead kettlebell extension", kind: ["main"], goals: ["hyp", "end"], eq: "kb", load: "light", r: ["arms"], pat: "ext-arm", prim: ["triceps"], sec: [], a: A.kbTri,
    how: "Both hands hold the bell overhead, bend at the elbows",
    cues: ["Elbows point up and stay close", "Lower the bell behind the head", "Ribs down, don't arch the back"] },
  { id: "kbdeadbug", name: "Kettlebell dead bug", kind: ["main"], goals: ["hyp", "end"], eq: "kb", load: "light", r: ["core"], pat: "antiext", prim: ["abs"], sec: ["shoulders", "hipFlexors"], a: A.kbDeadbug,
    how: "Hold the bell above the chest while the legs alternate",
    cues: ["Bell stacked above the shoulders", "Lower back stays on the floor", "Extend one leg slowly, exhale"] },
  { id: "kbmarch", name: "Suitcase march", kind: ["main"], goals: ["hyp", "end"], eq: "kb", load: "heavy", uni: 1, r: ["core", "legs"], pat: "carry", prim: ["obliques", "abs"], sec: ["hipFlexors", "forearms"], a: A.kbMarch,
    how: "Bell in one hand at your side, march on the spot",
    cues: ["Stay perfectly upright, don't lean", "Lift the knee to hip height slowly", "Crush the handle, shoulder down"] },
  { id: "thruster", name: "Goblet thruster", kind: ["main"], goals: ["end"], eq: "kb", load: "light", r: ["full", "legs", "shoulders"], pat: "cardio", prim: ["quads", "shoulders"], sec: ["glutes", "triceps"], a: A.thruster,
    how: "Goblet squat flowing straight into an overhead press",
    cues: ["Squat with the bell at the chest", "Use the drive from the legs to press", "Lower to the chest before the next squat"] },

  // ---------- Mobility (recovery main) ----------
  { id: "hipflexrock", name: "Half-kneeling hip rock", kind: ["mob"], eq: "bw", uni: 1, r: ["legs", "core"], prim: ["hipFlexors", "quads"], sec: ["glutes"], a: A.hipFlexRock,
    how: "Rock the hips gently forward and back in a half-kneeling position",
    cues: ["Tuck the pelvis, squeeze the back glute", "Move slowly into the stretch and out", "Torso stays upright"] },
  { id: "deepsquat", name: "Deep squat with reach", kind: ["mob"], eq: "bw", r: ["legs", "back", "full"], prim: ["adductors", "glutes"], sec: ["calves", "upperBack"], a: A.deepSquat,
    how: "Sink into a deep squat and reach overhead",
    cues: ["Heels down, elevate them on a book if needed", "Use the elbows to push the knees out", "Reach tall, breathe into the hips"] },
  { id: "ringsquat", name: "Ring-assisted deep squat", kind: ["mob"], eq: "rings", r: ["legs", "full"], prim: ["adductors", "glutes", "quads"], sec: ["calves"], a: A.ringSquat,
    how: "Hold the rings for balance and sink deeper than usual",
    cues: ["Let the rings take some weight", "Sit as deep as is comfortable", "Breathe slowly in the bottom position"] },
  { id: "thread", name: "Thread the needle", kind: ["mob"], eq: "bw", uni: 1, r: ["back", "shoulders"], prim: ["upperBack"], sec: ["shoulders", "obliques"], a: A.thread,
    how: "On hands and knees, open one arm to the ceiling, then thread it under the body",
    cues: ["Hips stay over the knees", "Follow the hand with your eyes", "Exhale as you thread under"] },
  { id: "childcobra", name: "Child's pose to cobra", kind: ["mob"], eq: "bw", r: ["back", "core", "full"], prim: ["lowerBack", "lats", "abs"], sec: ["hipFlexors", "shoulders"], a: A.childCobra,
    how: "Flow slowly between a rounded and an extended spine",
    cues: ["Hands stay in place", "Move slowly with the breath", "Shoulders away from the ears in cobra"] },
  { id: "rolldown", name: "Standing roll-down", kind: ["mob"], eq: "bw", r: ["back", "legs"], prim: ["hamstrings", "lowerBack"], sec: ["upperBack"], a: A.rollDown,
    how: "Roll down vertebra by vertebra, then roll back up",
    cues: ["Chin to chest first, then roll down", "Soft knees, let the arms hang", "Roll up slowly, head comes up last"] },
  { id: "gobletpry", name: "Goblet squat hold", kind: ["mob"], eq: "kb", load: "light", r: ["legs"], prim: ["adductors", "glutes"], sec: ["quads", "upperBack"], a: A.gobletPry,
    how: "Use a light bell as a counterweight and rest in the bottom of a squat",
    cues: ["Use the lightest bell", "Gently shift side to side", "Breathe slowly, relax into the depth"] },
  { id: "bandfloss", name: "Band hamstring floss", kind: ["mob"], eq: "band", uni: 1, r: ["legs"], prim: ["hamstrings", "calves"], sec: [], a: A.bandFloss,
    how: "Band around the foot, slowly raise and lower the straight leg",
    cues: ["Keep the knee nearly straight", "Pull gently with the band", "Move in and out of the stretch, don't force"] },

  // ---------- Stretches (cool-down) ----------
  { id: "squad", name: "Standing quad stretch", kind: ["str"], eq: "bw", uni: 1, r: ["legs", "full"], prim: ["quads", "hipFlexors"], sec: [], a: A.sQuad,
    how: "Hold a wall for balance", cues: ["Knees stay close together", "Tuck the pelvis to deepen the stretch", "Stand tall, don't lean forward"] },
  { id: "ship", name: "Kneeling hip flexor stretch", kind: ["str"], eq: "bw", uni: 1, r: ["legs", "core", "full"], prim: ["hipFlexors", "quads"], sec: ["abs"], a: A.sHipFlex,
    how: "Back knee on a soft surface", cues: ["Squeeze the back glute", "Shift the hips forward slightly", "Reach the same-side arm up and over"] },
  { id: "sham", name: "Standing hamstring stretch", kind: ["str"], eq: "bw", uni: 1, r: ["legs", "back", "full"], prim: ["hamstrings"], sec: ["calves"], a: A.sHam,
    how: "Front heel down, toes up", cues: ["Hinge from the hips with a flat back", "Bend the back knee, not the front", "Toes of the front foot pulled up"] },
  { id: "sfold", name: "Seated forward fold", kind: ["str"], eq: "bw", r: ["legs", "back"], prim: ["hamstrings", "lowerBack"], sec: ["calves"], a: A.sFold,
    how: "Sit with straight legs and fold forward", cues: ["Lead with the chest, not the head", "Reach as far as is comfortable", "Breathe out to relax deeper"] },
  { id: "sfig4", name: "Figure-4 glute stretch", kind: ["str"], eq: "bw", uni: 1, r: ["legs", "back", "full"], prim: ["glutes"], sec: ["lowerBack"], a: A.sFig4,
    how: "On your back, ankle over the opposite knee", cues: ["Flex the crossed foot", "Pull the bottom thigh toward you", "Head and shoulders stay relaxed on the floor"] },
  { id: "schild", name: "Child's pose", kind: ["str"], eq: "bw", r: ["back", "shoulders", "full"], prim: ["lats", "lowerBack"], sec: ["shoulders"], a: A.sChild,
    how: "Sit back onto the heels and reach the arms forward", cues: ["Sit the hips back onto the heels", "Walk the hands forward", "Breathe into the back of the ribs"] },
  { id: "scobra", name: "Cobra stretch", kind: ["str"], eq: "bw", r: ["core", "chest"], prim: ["abs", "hipFlexors"], sec: ["chest"], a: A.sCobra,
    how: "Lying face down, press the chest up", cues: ["Hips stay on the floor", "Press up only as far as is comfortable", "Shoulders down, long neck"] },
  { id: "schest", name: "Standing chest opener", kind: ["str"], eq: "bw", r: ["chest", "shoulders", "arms"], prim: ["chest", "shoulders"], sec: ["biceps"], a: A.sChest,
    how: "Clasp the hands behind the back and lift them", cues: ["Squeeze the shoulder blades together", "Lift the chest, not the chin", "Keep the arms long"] },
  { id: "scross", name: "Cross-body shoulder stretch", kind: ["str"], eq: "bw", uni: 1, r: ["shoulders", "back"], prim: ["rearDelts", "upperBack"], sec: [], a: A.sCross,
    how: "Pull one arm across the chest", cues: ["Pull at the upper arm, not the elbow joint", "Shoulder stays down", "Turn the head slightly away"] },
  { id: "stri", name: "Overhead triceps stretch", kind: ["str"], eq: "bw", uni: 1, r: ["arms", "shoulders"], prim: ["triceps", "lats"], sec: [], a: A.sTri,
    how: "Reach the hand down the back, pull the elbow gently", cues: ["Elbow points to the ceiling", "Gently pull with the other hand", "Ribs down, don't arch"] },
  { id: "scalf", name: "Calf stretch", kind: ["str"], eq: "bw", uni: 1, r: ["legs"], prim: ["calves"], sec: [], a: A.sCalf,
    how: "Staggered stance, back heel pressed down", cues: ["Back heel stays on the floor", "Back leg straight, toes forward", "Lean forward from the ankle"] },
  { id: "sside", name: "Standing side bend", kind: ["str"], eq: "bw", uni: 1, r: ["core", "back"], prim: ["obliques", "lats"], sec: [], a: A.sSide,
    how: "Reach one arm overhead and lean to the side", cues: ["Bend sideways, not forward", "Reach long through the fingertips", "Breathe into the stretched side"] },
  { id: "sbutterfly", name: "Butterfly stretch", kind: ["str"], eq: "bw", r: ["legs"], prim: ["adductors"], sec: ["hipFlexors"], a: A.sButterfly,
    how: "Seated, soles of the feet together", cues: ["Sit tall on the sit bones", "Let the knees fall open, don't push", "Lean forward with a straight back for more"] },
  { id: "sdog", name: "Downward dog", kind: ["str"], eq: "bw", r: ["full", "legs", "shoulders", "back"], prim: ["hamstrings", "calves"], sec: ["lats", "shoulders"], a: A.sDog,
    how: "Hips high, push the floor away", cues: ["Push the hips up and back", "Bend the knees if the back rounds", "Press the heels toward the floor"] },
  { id: "sbandham", name: "Band hamstring stretch", kind: ["str"], eq: "band", uni: 1, r: ["legs"], prim: ["hamstrings"], sec: ["calves"], a: A.sBandHam,
    how: "Lying down, band around the foot", cues: ["Opposite leg stays long on the floor", "Pull the leg up until mild tension", "Relax the shoulders and neck"] }
];
const EXM = Object.fromEntries(EX.map(e => [e.id, e]));

/* Additional exercise files register themselves here */
function addEx(list) { for (const e of list) { EX.push(e); EXM[e.id] = e; } }
