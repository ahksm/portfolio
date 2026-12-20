// How the creatures stand, walk, sit and sleep: the game's own animation code, part by part.
//
// Units are those of the game's code: sixteenths of a block, y points down, the origin is 24
// above the ground, turns are in radians and every creature looks towards -z. A pose starts
// from the rest position of every part (p.head, p.body, ...) and changes it. `e` is the
// creature: e.walk { at, speed }, e.look { yaw, pitch }, e.age in ticks, e.is = what it does, 0..1.
//
// A kind: model (name in models/entities.json, the same as the kind by default), skin, size,
// shadow (radius), eyes (height where the light is read), reach (radius around it),
// rig { loose: parents whose children move on their own (except those in `keep`), parts: { name: { pivot, at, turn } } },
// pose(p, e, time), box [width, height] for pointing at it, pace (blocks per second when it walks).
const { PI, sin, cos, max, min } = Math;
const HALF = PI / 2;

const swing = (e, width = 1.4, phase = 0) => cos(e.walk.at * 0.6662 + phase) * width * e.walk.speed;
const mix = (a, b, k) => a + (b - a) * k;

// Runs a pose and takes only a share of it, so that a cat sits down instead of snapping.
const before = new Map();
function partly(p, k, pose) {
  if (!(k > 0.001)) return;
  if (k >= 0.999) { pose(); return; }
  for (const name in p) { const kept = before.get(name) ?? new Float32Array(7); kept.set(p[name].v); before.set(name, kept); }
  pose();
  for (const name in p) { const { v } = p[name], kept = before.get(name); for (let i = 0; i < 7; i += 1) v[i] = mix(kept[i], v[i], k); }
}
const lookAround = (head, e, share = 1) => { head.rx += e.look.pitch * share; head.ry += e.look.yaw * share; };

// ---------- Cats ----------

// The second half of the tail hangs on the end of the first one, 8 long.
function tail(p, a, b, side = 0, side2 = side) {
  p.tail1.turn(a, side);
  p.tail2.at(p.tail1.x + 8 * sin(a) * sin(side), p.tail1.y + 8 * cos(a), p.tail1.z + 8 * sin(a) * cos(side)).turn(b, side2);
}

const CAT_RIG = {
  loose: ["body", "tail1"],
  parts: {
    body: { pivot: [0, 18, 6], at: [0, 12, -10], turn: [HALF, 0, 0] },
    tail1: { turn: [0.9, 0, 0] }, tail2: { at: [0, 20, 14], turn: [1.7278761, 0, 0] },
    backLegL: { pivot: [1.1, 6, 5] }, backLegR: { pivot: [-1.1, 6, 5] },
    frontLegL: { pivot: [1.2, 10.2, -5], at: [1.2, 14.1, -5] }, frontLegR: { pivot: [-1.2, 10.2, -5], at: [-1.2, 14.1, -5] }
  }
};

function catPose(p, e, time) {
  const { is } = e, flick = e.age * 0.08 + (e.seed ?? 0);
  // Walking, sneaking up on something, running.
  if ((is.run ?? 0) > 0.5) {
    p.tail2.y = p.tail1.y; p.tail2.z += 2; p.tail1.rx = HALF;
    p.backLegL.rx = swing(e, 1); p.backLegR.rx = swing(e, 1, 0.3); p.frontLegL.rx = swing(e, 1, PI + 0.3); p.frontLegR.rx = swing(e, 1, PI);
    p.tail2.rx = 1.7278761 + PI / 10 * cos(e.walk.at) * e.walk.speed;
  } else {
    p.backLegL.rx = swing(e, 1); p.backLegR.rx = swing(e, 1, PI); p.frontLegL.rx = swing(e, 1, PI); p.frontLegR.rx = swing(e, 1);
    if ((is.stalk ?? 0) > 0.5) {
      p.body.y += 1; p.head.y += 2; p.tail1.y += 1; p.tail2.y -= 4; p.tail2.z += 2; p.tail1.rx = HALF;
      p.tail2.rx = HALF + sin(flick * 3) * 0.25;
    } else p.tail2.rx = 1.7278761 + (PI / 4) * cos(e.walk.at) * e.walk.speed + sin(flick) * 0.12 * (1 - e.walk.speed);
  }
  partly(p, is.happy, () => tail(p, 2.5, 2.9 + sin(flick * 2) * 0.15)); // the tail goes straight up
  partly(p, is.sit, () => {
    p.all.y = -2; // the game lets it sink into the floor
    p.body.turn(PI / 4); p.body.y -= 4; p.body.z += 5;
    p.head.y -= 3.3; p.head.z += 1;
    p.tail1.at(0, 23, 6).turn(1.7278761); p.tail2.at(0, 22, 13.2).turn(2.670354 + sin(flick) * 0.12, sin(flick * 0.7) * 0.2);
    for (const leg of [p.frontLegL, p.frontLegR]) { leg.rx = -0.15707964; leg.y = 16.1; leg.z = -7; }
    for (const leg of [p.backLegL, p.backLegR]) { leg.rx = -HALF; leg.y = 21; leg.z = 1; }
  });
  partly(p, is.groom, () => { // a paw goes to the mouth, the head goes to the paw
    const lick = sin(e.age * 0.55);
    p.frontLegR.turn(-1.95 + lick * 0.14, 0.3); p.frontLegR.at(-1.4, 17.6, -3.6);
    p.head.turn(0.6 + lick * 0.18, 0.3, 0.2); p.head.y += 0.8;
  });
  partly(p, is.loaf, () => {
    const breath = sin(e.age * 0.09) * 0.12;
    p.body.y += 4 - breath; p.head.y += 3.4 - breath;
    for (const leg of [p.backLegL, p.backLegR]) { leg.y += 1.7; leg.z -= 1; leg.rx = -1.35; }
    for (const leg of [p.frontLegL, p.frontLegR]) { leg.y = 23.2; leg.z = -4; leg.rx = HALF; }
    p.tail1.at(0.6, 22.9, 4);
    tail(p, HALF, HALF, 0.5, 2.95); // wrapped around the side
  });
  partly(p, is.curl, () => { // asleep in a ball: head on the paws, the tail around it
    const breath = sin(e.age * 0.07) * 0.2;
    p.body.y += 4 - breath;
    for (const leg of [p.backLegL, p.backLegR]) { leg.y += 1.7; leg.z -= 1; leg.rx = -1.35; }
    for (const leg of [p.frontLegL, p.frontLegR]) { leg.y = 23.2; leg.z = -4; leg.rx = HALF; }
    p.head.at(3.4, 21.2, -6.6).turn(0.12, -2.3, 0.1);
    p.tail1.at(0.6, 23, 4);
    tail(p, HALF, HALF, 0.42, 2.98);
  });
  partly(p, is.lie, () => { // on its side, as on the player's bed
    p.all.at(-8, -3, 2).turn(0, 0, HALF);
    p.frontLegL.turn(-1.2707963); p.frontLegR.turn(-0.47079635, 0, -0.2); p.frontLegR.x = -0.2;
    p.backLegL.turn(-0.4); p.backLegR.turn(0.5, 0, -0.5); p.backLegR.x = -0.3; p.backLegR.y = 20;
    p.head.turn(p.head.rx, 1.2707963, -1.2707963);
    p.tail1.rx = 0.8; p.tail2.rx = -0.4 + sin(flick) * 0.15;
  });
  partly(p, is.stretch, () => {
    p.body.turn(HALF + 0.42); p.body.y += 5.6; p.body.z += 0.6;
    p.head.y += 4.6; p.head.z -= 1.2; p.head.rx = -0.5;
    for (const leg of [p.frontLegL, p.frontLegR]) { leg.turn(-1.22); leg.y = 20.6; leg.z = -7.2; }
    tail(p, 2.3, 2.8 + sin(flick * 3) * 0.2);
  });
  const free = 1 - max(is.curl ?? 0, is.lie ?? 0, is.groom ?? 0, (is.stretch ?? 0) * 0.7);
  lookAround(p.head, e, free);
  if (is.purr) { p.head.x += sin(time * 70) * 0.07 * is.purr; p.head.rz += sin(time * 2.6) * 0.16 * is.purr * free; p.head.rx += 0.1 * is.purr; }
  if (is.eat) p.head.rx += is.eat * (0.9 + sin(e.age * 0.9) * 0.14);
}

// Kittens have a model of their own, with one piece of tail.
const KITTEN_RIG = { loose: ["body"] };
function kittenPose(p, e, time) {
  const { is } = e, flick = e.age * 0.1 + (e.seed ?? 0);
  p.backLegL.rx = swing(e, 1); p.backLegR.rx = swing(e, 1, PI); p.frontLegL.rx = swing(e, 1, PI); p.frontLegR.rx = swing(e, 1);
  p.tail1.rx += sin(flick) * 0.12 + (is.run ? -0.2 : 0);
  partly(p, is.happy, () => { p.tail1.rx += 0.9; });
  const sitting = () => {
    p.belly.turn(-0.62); p.belly.y += 0.2; p.belly.z += 0.4;
    p.head.y += -1.1; p.head.z += 1.2;
    for (const leg of [p.frontLegL, p.frontLegR]) { leg.z -= 0.1; leg.turn(-0.1); leg.y -= 0.1; }
    for (const leg of [p.backLegL, p.backLegR]) { leg.turn(-HALF); leg.y += 1.2; leg.z += 0.2; }
    p.tail1.y += 2.9; p.tail1.z += 0.6; p.tail1.turn(-0.05 + sin(flick) * 0.1, sin(flick * 0.7) * 0.3);
  };
  partly(p, is.sit, sitting);
  partly(p, is.groom, () => { const lick = sin(e.age * 0.6); p.frontLegR.turn(-1.7 + lick * 0.15); p.head.turn(0.5 + lick * 0.18, 0.2, 0.15); });
  const tucked = (breath) => {
    p.belly.y += 1.9 - breath; p.head.y += 1.6 - breath;
    for (const leg of [p.backLegL, p.backLegR, p.frontLegL, p.frontLegR]) leg.y -= 0.6;
    p.tail1.y += 2; p.tail1.turn(0, 0.9);
  };
  partly(p, is.loaf, () => tucked(sin(e.age * 0.1) * 0.1));
  partly(p, is.curl, () => { tucked(sin(e.age * 0.08) * 0.14); p.head.at(1.8, 21.6, -3.6).turn(0.1, -1.7, 0.1); p.tail1.at(1, 22.4, 3.6).turn(0, 2.2); });
  partly(p, is.lie, () => { p.all.at(-6, -2, 0).turn(0, 0, HALF); p.head.turn(0, 0.5, -1); p.frontLegL.rx = -1; p.backLegR.rx = 0.5; });
  partly(p, is.stretch, () => {
    p.belly.turn(0.3); p.belly.y += 0.4; p.head.y += 1.2; p.head.z -= 0.6; p.head.rx = -0.35; p.tail1.rx += 0.9;
    for (const leg of [p.frontLegL, p.frontLegR]) { leg.turn(-1.1); leg.y += 1; leg.z -= 0.6; }
  });
  lookAround(p.head, e, 1 - max(is.curl ?? 0, is.lie ?? 0, is.groom ?? 0));
  if (is.purr) { p.head.x += sin(time * 70) * 0.05 * is.purr; p.head.rz += sin(time * 3) * 0.16 * is.purr; }
  if (is.eat) p.head.rx += is.eat * (0.7 + sin(e.age * 0.9) * 0.14);
}

// ---------- Foxes ----------

const FOX_RIG = {
  loose: ["root", "body", "head"],
  parts: {
    head: { pivot: [-1, 8, -4], at: [-1, 16.5, -3] }, head_sleeping: { pivot: [-1, 8, -4], at: [-1, 16.5, -3] },
    body: { pivot: [0, 15, 0.5], at: [0, 16, -6], turn: [HALF, 0, 0] },
    leg0: { pivot: [-5.005, 6.5, 6], at: [-5, 17.5, 7] }, leg1: { pivot: [-0.995, 6.5, 6], at: [-1, 17.5, 7] },
    leg2: { pivot: [-5.005, 6.5, -1], at: [-5, 17.5, 0] }, leg3: { pivot: [-0.995, 6.5, -1], at: [-1, 17.5, 0] },
    tail: { pivot: [-4, 7, 5.75], at: [-4, 31, 5], turn: [HALF - 0.05235988, 0, 0] }
  }
};
// The tail is fixed to the body, 15 along and 1 below its pivot.
function foxTail(p, turn) {
  const { rx, rz } = p.body, y = 15 * cos(rx) + sin(rx), z = 15 * sin(rx) - cos(rx);
  p.tail.at(p.body.x - 4 * cos(rz) - y * sin(rz), p.body.y - 4 * sin(rz) + y * cos(rz), p.body.z + z).turn(rx + turn, 0, rz);
}
function foxPose(p, e) {
  const { is } = e, legs = [p.leg0, p.leg1, p.leg2, p.leg3];
  p.head_sleeping.hidden = true;
  p.leg0.rx = swing(e); p.leg1.rx = swing(e, 1.4, PI); p.leg2.rx = swing(e, 1.4, PI); p.leg3.rx = swing(e);
  if ((is.sleep ?? 0) > 0.5) {
    p.body.turn(HALF, 0, -HALF); p.body.at(0, 21, -6);
    foxTail(p, -2.6179938);
    p.head.at(1, 19.49, -3).turn(0, -2.0943952, cos(e.age * 0.027) / 22);
    for (const leg of legs) leg.hidden = true;
    p.head.hidden = true; // the same head with its eyes shut
    p.head_sleeping.hidden = false;
    p.head_sleeping.v.set(p.head.v);
    return;
  }
  foxTail(p, -0.05235988 + swing(e, 0.2));
  partly(p, is.sit, () => {
    p.body.at(0, 9, -3).turn(PI / 6);
    foxTail(p, PI / 4);
    p.head.at(-1, 10, -0.25);
    p.leg0.at(-5, 21.5, 6.75).turn(-1.3089969); p.leg1.at(-1, 21.5, 6.75).turn(-1.3089969);
    p.leg2.turn(-0.2617994); p.leg3.turn(-0.2617994);
  });
  partly(p, is.stalk, () => { // about to pounce
    p.body.turn(1.6755161); p.body.y += 3; p.head.y += 3;
    foxTail(p, -0.05);
    for (const leg of legs) leg.rz = cos(e.age) * 0.02;
  });
  lookAround(p.head, e);
}
function babyFoxPose(p, e) {
  p.leg0.rx = swing(e, 0.9); p.leg1.rx = swing(e, 0.9, PI); p.leg2.rx = swing(e, 0.9, PI); p.leg3.rx = swing(e, 0.9);
  p.tail.ry += swing(e, 0.3);
  partly(p, e.is.sit, () => {
    p.body.turn(-0.87); p.body.y += 1.2; p.body.z -= 1.6;
    p.leg0.turn(-HALF); p.leg0.y += 1; p.leg0.z -= 1.6; p.leg1.turn(-HALF); p.leg1.y += 1; p.leg1.z -= 1.6;
    p.leg2.z -= 1; p.leg3.z -= 1; p.leg2.rx = p.leg3.rx = -0.2;
    p.head.y -= 0.6; p.tail.rx += 0.87;
  });
  lookAround(p.head, e);
}

// ---------- Wolves ----------

const WOLF_RIG = {
  parts: { body: { turn: [HALF, 0, 0] }, upperBody: { at: [-1, 14, -3], turn: [HALF, 0, 0] }, tail: { turn: [PI / 5, 0, 0] } }
};
function wolfPose(p, e) {
  const { is } = e;
  p.leg0.rx = swing(e); p.leg1.rx = swing(e, 1.4, PI); p.leg2.rx = swing(e, 1.4, PI); p.leg3.rx = swing(e);
  p.tail.ry = swing(e);
  partly(p, is.sit, () => {
    p.upperBody.at(-1, 16, -3).turn(1.2566371); p.body.at(0, 18, 0).turn(PI / 4); p.tail.at(-1, 21, 6).turn(max(1.2, p.tail.rx), p.tail.ry);
    p.leg0.at(-2.5, 22.7, 2).turn(-HALF); p.leg1.at(0.5, 22.7, 2).turn(-HALF);
    p.leg2.at(-2.49, 17, -4).turn(-0.4712); p.leg3.at(0.51, 17, -4).turn(-0.4712);
  });
  partly(p, is.sleep, () => { // flat on the ground, the nose on the paws
    for (const part of [p.body, p.upperBody, p.tail]) part.y += 5;
    p.head.y += 6.5;
    for (const leg of [p.leg0, p.leg1]) { leg.y += 6.6; leg.turn(-HALF + 0.1); } for (const leg of [p.leg2, p.leg3]) { leg.y += 6.8; leg.z -= 0.5; leg.turn(-HALF); }
    p.tail.rx = 1.25;
  });
  if (is.happy) { p.tail.rx = mix(p.tail.rx, 0.55 * PI, is.happy); p.tail.ry += sin(e.age * 0.9) * 0.5 * is.happy; }
  p.head.rz += (is.beg ?? 0) * 0.35; // the head on one side
  lookAround(p.head, e, 1 - (is.sleep ?? 0));
}
function puppyPose(p, e) {
  p.leg0.rx = swing(e, 1); p.leg1.rx = swing(e, 1, PI); p.leg2.rx = swing(e, 1, PI); p.leg3.rx = swing(e, 1);
  p.tail.rz += sin(e.age * 0.8) * (0.1 + 0.5 * (e.is.happy ?? 0));
  partly(p, e.is.sit, () => {
    p.body.turn(-PI / 4); p.body.y += 2; p.body.z -= 1;
    p.leg0.turn(-HALF); p.leg1.turn(-HALF); for (const leg of [p.leg0, p.leg1]) { leg.y += 2; leg.z -= 1; }
    for (const leg of [p.leg2, p.leg3]) leg.rx = -0.3;
    p.tail.y += 1.4; p.tail.z -= 0.6;
  });
  p.head.rz += (e.is.beg ?? 0) * 0.35;
  lookAround(p.head, e);
}

// ---------- Rabbits: keyframes of the game ----------

let frames = {};
export const setKeyframes = (animations) => { frames = animations; };
function play(p, animation, time, weight = 1) {
  const { bones, length } = animation, at = min(length, max(0, time));
  for (const bone in bones) {
    const joint = p[bone];
    if (!joint) continue;
    for (const kind of ["rotation", "position"]) {
      const track = bones[bone][kind];
      if (!track) continue;
      let i = 0;
      while (i < track.length - 2 && track[i + 1][0] <= at) i += 1;
      const a = track[i], b = track[i + 1] ?? a, k = b[0] > a[0] ? min(1, max(0, (at - a[0]) / (b[0] - a[0]))) : 0;
      const v = [1, 2, 3].map((n) => mix(a[n], b[n], k) * weight);
      if (kind === "rotation") { joint.rx += v[0] * PI / 180; joint.ry += v[1] * PI / 180; joint.rz += v[2] * PI / 180; } else { joint.x += v[0]; joint.y -= v[1]; joint.z += v[2]; }
    }
  }
}
function rabbitPose(young) {
  return (p, e) => {
    const { is } = e;
    // e.hop runs from 0 to 1 during a jump; the first moments of the animation are the take-off.
    if (e.hop > 0 && e.hop < 1) play(p, frames[young ? "rabbit_baby" : "rabbit"], 0.125 + e.hop * 0.56);
    if (is.alert && !young) play(p, frames.rabbit_idle, (e.alertAt ?? 0)); // up on the hind legs, looking around
    else lookAround(p.head, e, 0.8);
    partly(p, is.sleep, () => { p.body.y += 0.6; p.head.y += 2; p.head.rx = 0.2; p.left_ear.rx = p.right_ear.rx = -1.2; });
  };
}

// ---------- Parrots ----------

const PARROT_RIG = {
  loose: ["body"],
  parts: {
    body: { turn: [0.4937, 0, 0] }, tail: { at: [0, 21.07, 1.16], turn: [1.015, 0, 0] }, head: { at: [0, 15.69, -2.76] },
    wing0: { at: [1.5, 16.94, -2.76], turn: [-0.6981, -PI, 0] }, wing1: { at: [-1.5, 16.94, -2.76], turn: [-0.6981, -PI, 0] },
    feather: { pivot: [0, 10.1, -2.9], at: [0, -2.15, 0.15], turn: [-0.2214, 0, 0] },
    leg0: { pivot: [1, 1.5, -1], at: [1, 22, -1.05], turn: [-0.0299, 0, 0] }, leg1: { pivot: [-1, 1.5, -1], at: [-1, 22, -1.05], turn: [-0.0299, 0, 0] }
  }
};
function parrotPose(p, e) {
  const { is } = e, flying = is.fly ?? 0;
  const flap = flying ? (sin(e.age * 1.9) + 1) * flying : 0;
  const bob = flap * 0.3, legs = [p.leg0, p.leg1];
  if (is.dance) { // a music block plays nearby
    const a = e.age * 0.35 * 2, x = cos(a), y = sin(a);
    p.head.at(x, 15.69 + y, -2.76).turn(0, 0, y * 0.4);
    p.body.x = x; p.body.y += y; p.tail.x = x; p.tail.y += y;
    p.wing0.x += x; p.wing1.x += x; p.wing0.y += y; p.wing1.y += y;
    p.wing0.rz = -0.0873; p.wing1.rz = 0.0873;
    p.leg0.rz = -0.3491; p.leg1.rz = 0.3491;
    return;
  }
  legs[0].rx += swing(e); legs[1].rx += swing(e, 1.4, PI);
  for (const leg of legs) leg.rx += 0.6981 * flying;
  for (const part of [p.head, p.body, p.tail, p.wing0, p.wing1, ...legs]) part.y += bob;
  p.tail.rx += swing(e, 0.3);
  p.wing0.rz = -0.0873 - flap; p.wing1.rz = 0.0873 + flap;
  partly(p, is.sit, () => {
    for (const part of [p.head, p.body, p.tail, p.wing0, p.wing1, ...legs]) part.y += 1.9;
    p.tail.rx = 1.5388988;
    for (const leg of legs) leg.rx += HALF;
  });
  lookAround(p.head, e);
}

// ---------- Polar bears ----------

const BEAR_RIG = { loose: ["body"], parts: { body: { turn: [HALF, 0, 0] } } };
function bearPose(p, e) {
  p.leg0.rx = swing(e); p.leg1.rx = swing(e, 1.4, PI); p.leg2.rx = swing(e, 1.4, PI); p.leg3.rx = swing(e);
  partly(p, e.is.sleep, () => { p.body.y += 8 - sin(e.age * 0.05) * 0.3; p.head.y += 8.2; for (const leg of [p.leg0, p.leg1, p.leg2, p.leg3]) { leg.y = 18; leg.turn(-HALF); } });
  lookAround(p.head, e, 1 - (e.is.sleep ?? 0));
}
function cubPose(p, e) {
  p.leg0.rx = swing(e, 1); p.leg1.rx = swing(e, 1, PI); p.leg2.rx = swing(e, 1, PI); p.leg3.rx = swing(e, 1);
  lookAround(p.head, e);
}

// ---------- Snow golems ----------

const GOLEM_RIG = {
  loose: ["piece1", "piece2"],
  parts: { arm1: { pivot: [2, 22, 0], at: [5, 6, 1], turn: [0, 0, 1] }, arm2: { pivot: [2, 22, 0], at: [-5, 6, -1], turn: [0, PI, -1] } }
};
function golemPose(p, e) {
  lookAround(p.head, e);
  const turn = e.look.yaw * 0.25;
  p.piece1.ry = turn;
  p.arm1.at(cos(turn) * 5, 6, -sin(turn) * 5).turn(0, turn, 1); p.arm2.at(-cos(turn) * 5, 6, sin(turn) * 5).turn(0, turn + PI, -1);
  if (e.is.wave) p.arm1.rz += -0.9 * e.is.wave + sin(e.age * 0.5) * 0.35 * e.is.wave;
}

// ---------- Allays ----------

const ALLAY_RIG = { parts: { left_wing: { pivot: [0.5, 5, 1], at: [0.5, 0, 0.6] }, right_wing: { pivot: [-0.5, 5, 1], at: [-0.5, 0, 0.6] } } };
function allayPose(p, e) {
  const { is } = e;
  const speed = e.walk.speed, going = min(speed / 0.3, 1), still = 1 - going, holding = is.hold ?? 0;
  const beat = cos(e.age * 20 * PI / 180 + e.walk.at) * PI * 0.15 + speed, float = e.age * 9 * PI / 180;
  if (is.dance) {
    const a = e.age * 8 * PI / 180 + speed, way = cos(a) * 16 * PI / 180, spin = (e.age % 55) / 55 < 0.3 ? (e.age % 55) / 55 / 0.3 * PI * 4 : 0;
    p.root.ry = spin; p.root.rz = way * (spin ? 0 : 1); p.head.ry = sin(a) * 14 * PI / 180; p.head.rz = cos(a) * 30 * PI / 180;
  } else lookAround(p.head, e);
  p.right_wing.turn(0.43633232 * still, -0.7853982 + beat); p.left_wing.turn(0.43633232 * still, 0.7853982 - beat);
  p.body.rx = going * 0.7853982;
  p.root.y += cos(float) * 0.25 * still;
  const arms = holding * mix(-1.0471976, -1.134464, going), idle = still * (1 - holding), spread = 0.43633232 - cos(float + PI * 1.5) * PI * 0.075 * idle;
  p.right_arm.turn(arms, 0.27925268 * holding, spread); p.left_arm.turn(arms, -0.27925268 * holding, -spread);
}

// ---------- People ----------

const VILLAGER_RIG = { loose: ["body"], parts: { brim: { turn: [-HALF, 0, 0] }, arms: { at: [0, 3, -1], turn: [-0.75, 0, 0] } } };
function villagerPose(p, e) {
  const { is } = e;
  p.leg0.rx = swing(e, 0.7); p.leg1.rx = swing(e, 0.7, PI);
  lookAround(p.head, e);
  if (is.no) { p.head.ry = 0; p.head.rx = 0.4 * is.no; p.head.rz = 0.3 * sin(0.45 * e.age) * is.no; } // the game's way to refuse
  if (is.yes) p.head.rx += sin(e.age * 0.7) * 0.22 * is.yes;
  if (is.talk) { p.head.rx += sin(e.age * 0.9) * 0.05 * is.talk; p.arms.rx += sin(e.age * 0.35) * 0.05 * is.talk; }
  partly(p, is.sleep, () => { p.head.turn(0.62 + sin(e.age * 0.06) * 0.05, 0, 0.12); p.arms.rx = -0.68 + sin(e.age * 0.06) * 0.03; p.arms.y += 0.3; });
}

const PLAYER_RIG = { loose: ["root", "waist", "body"], keep: ["jacket"], parts: {
  leftArm: { at: [5, 2, 0] }, rightArm: { at: [-5, 2, 0] }, leftLeg: { at: [1.9, 12, 0] }, rightLeg: { at: [-1.9, 12, 0] }
} };
function playerPose(p, e) {
  const { is } = e;
  lookAround(p.head, e);
  p.rightArm.rx = swing(e, 1, PI); p.leftArm.rx = swing(e, 1); p.rightLeg.rx = swing(e); p.leftLeg.rx = swing(e, 1.4, PI);
  if (is.hold) p.rightArm.rx = p.rightArm.rx * 0.5 - PI / 10 * is.hold;
  const strike = is.swing ?? 0; // 0..1, one blow
  if (strike > 0) {
    p.body.ry = sin(Math.sqrt(strike) * PI * 2) * 0.2;
    p.rightArm.z = sin(p.body.ry) * 5; p.rightArm.x = -cos(p.body.ry) * 5; p.leftArm.z = -sin(p.body.ry) * 5; p.leftArm.x = cos(p.body.ry) * 5;
    p.rightArm.ry += p.body.ry; p.leftArm.ry += p.body.ry; p.leftArm.rx += p.body.ry;
    const push = sin((1 - (1 - strike) ** 4) * PI), down = sin(strike * PI) * -(p.head.rx - 0.7) * 0.75;
    p.rightArm.rx -= push * 1.2 + down; p.rightArm.ry += p.body.ry * 2; p.rightArm.rz += sin(strike * PI) * -0.4;
  }
  partly(p, is.sneak, () => {
    p.body.rx = 0.5; p.rightArm.rx += 0.4; p.leftArm.rx += 0.4;
    p.rightLeg.z = p.leftLeg.z = 4; p.rightLeg.y = p.leftLeg.y = 12.2; p.head.y = 4.2; p.body.y = 3.2; p.leftArm.y = p.rightArm.y = 5.2;
  });
  p.rightArm.rz += cos(e.age * 0.09) * 0.05 + 0.05; p.leftArm.rz -= cos(e.age * 0.09) * 0.05 + 0.05;
  p.rightArm.rx += sin(e.age * 0.067) * 0.05; p.leftArm.rx -= sin(e.age * 0.067) * 0.05;
  partly(p, is.wave, () => { p.leftArm.turn(0.1, 0, -2.75 + sin(e.age * 0.55) * 0.32); p.leftArm.y -= 0.6; }); // the free hand up
  // In a seat or a cart, as the game sits its riders: the legs forward and a little apart, the arms forward.
  partly(p, is.sit, () => {
    p.rightArm.rx -= PI / 5; p.leftArm.rx -= PI / 5;
    p.rightLeg.turn(-1.4137167, PI / 10, 0.0785398); p.leftLeg.turn(-1.4137167, -PI / 10, -0.0785398);
  });
  // On wings the whole body lies along the way it flies (e.tilt from upright), turned about the chest.
  partly(p, is.glide, () => {
    const a = e.tilt ?? HALF, h = 18;
    p.all.turn(a, 0, 0).at(0, -(h - h * cos(a)), h * sin(a));
    p.head.rx = -0.6; p.rightArm.rz = 0.25; p.leftArm.rz = -0.25; p.rightLeg.rx = p.leftLeg.rx = 0;
  });
}

const CREEPER_RIG = { loose: ["body"] };
function creeperPose(p, e) {
  lookAround(p.head, e);
  p.leg0.rx = swing(e); p.leg1.rx = swing(e, 1.4, PI); p.leg2.rx = swing(e, 1.4, PI); p.leg3.rx = swing(e);
}

// ---------- In the caves ----------

// is.swim: 1 = on its way, 0 = hovers in the water.
function axolotlPose(p, e) {
  const { is } = e, go = is.swim ?? 0, still = 1 - go, fast = e.age * 0.33, slow = e.age * 0.075;
  p.body.rx = mix(-0.15 + 0.075 * cos(slow), 0.13 * sin(fast) - (e.look.pitch ?? 0), go);
  p.body.y -= 0.45 * cos(fast) * go + 0.6 * sin(slow) * still;
  p.head.rx = -p.body.rx * mix(1, 1.8, go);
  p.top_gills.rx = 0.8 * go + mix(0.2 * cos(slow), -0.5 * sin(fast), go);
  const gills = mix(0.3 * cos(slow) + 0.19, 0.3 * sin(fast) + 0.9, go);
  p.left_gills.ry = -gills; p.right_gills.ry = gills;
  p.tail.ry = mix(0.5 * sin(slow), 0.35 * cos(fast * 0.9), go);
  const paddle = mix(0.11 * sin(slow * 2), 0.35 * sin(fast), go), back = 0.9 * go;
  for (const [leg, side] of [[p.left_arm, 1], [p.left_leg, 1], [p.right_arm, -1], [p.right_leg, -1]]) { leg.rz += side * (paddle - back); }
}
// is.hang: upside down under a ceiling, wrapped in its wings.
function batPose(p, e) {
  const hang = e.is.hang ?? 0, beat = cos(e.age * 0.63 * 2);
  p.body.rx = 0.61 * (1 - hang); p.Head.rx = 0.35 * (1 - hang) + e.look.pitch * 0.5; p.feet.rx = (0.45 + beat * 0.3) * (1 - hang);
  p.rightWing.ry = mix(0.35 + beat * 1.15, -0.17, hang); p.leftWing.ry = -p.rightWing.ry;
  p.rightWingTip.ry = mix(0.45 + cos(e.age * 1.26 - 0.9) * 0.5, -2.1, hang); p.leftWingTip.ry = -p.rightWingTip.ry;
  if (hang) { e.joints.all.at(0, -8.5 * hang, 0).turn(0, 0, PI * hang); p.Head.ry = e.look.yaw * hang; }
}

// The shape of the game's minecart (it keeps it in its code), 20 long, 16 wide; here it rolls along z.
const MINECART = [
  { name: "cart", pivot: [0, 0, 0], rotation: [0, 90, 0] },
  { name: "bottom", parent: "cart", pivot: [0, 2, 0], rotation: [90, 0, 0], cubes: [{ origin: [-10, -6, -1], size: [20, 16, 2], uv: [0, 10] }] },
  { name: "front", parent: "cart", pivot: [-9, 2, 0], rotation: [0, 270, 0], cubes: [{ origin: [-17, 3, -1], size: [16, 8, 2], uv: [0, 0] }] },
  { name: "back", parent: "cart", pivot: [9, 2, 0], rotation: [0, 90, 0], cubes: [{ origin: [1, 3, -1], size: [16, 8, 2], uv: [0, 0] }] },
  { name: "left", parent: "cart", pivot: [0, 2, -7], rotation: [0, 180, 0], cubes: [{ origin: [-8, 3, -8], size: [16, 8, 2], uv: [0, 0] }] },
  { name: "right", parent: "cart", pivot: [0, 2, 7], cubes: [{ origin: [-8, 3, 6], size: [16, 8, 2], uv: [0, 0] }] }
];

// And of its chest. The lid turns about its back edge.
const CHEST = [
  { name: "base", pivot: [0, 0, 0], cubes: [{ origin: [-7, 0, -7], size: [14, 10, 14], uv: [0, 19] }] },
  { name: "lid", pivot: [0, 9, 7], cubes: [{ origin: [-7, 9, -7], size: [14, 5, 14], uv: [0, 0] }, { origin: [-1, 7, -8], size: [2, 4, 1], uv: [0, 0] }] }
];
const chestPose = (p, e) => { const k = 1 - (1 - (e.open ?? 0)) ** 3; p.lid.rx = -k * HALF; if (e.scale) p.all.v[6] = e.scale; };

// ---------- The farm (src/features/nostalgia.js) ----------

const trot = (p, e) => { p.leg0.rx = p.leg3.rx = swing(e); p.leg1.rx = p.leg2.rx = swing(e, 1.4, PI); };
function sheepPose(p, e) {
  trot(p, e); lookAround(p.head, e);
  partly(p, e.is.graze, () => { p.head.y += 9; p.head.rx = 0.63 + 0.22 * sin(e.age * 1.43); }); // the grass tastes good
}
function pigPose(p, e) { trot(p, e); lookAround(p.head, e); }
function chickenPose(p, e) {
  p.leg0.rx = swing(e); p.leg1.rx = swing(e, 1.4, PI); lookAround(p.head, e);
  const flap = (e.is.flap ?? 0) * (sin(e.age * 1.7) + 1);
  p.wing0.rz = flap; p.wing1.rz = -flap;
  if (e.upsideDown) { p.all.turn(0, 0, PI); p.all.y = -15.5; } // anybody called Dinnerbone
}

// ---------- Under the dome of Genesis (src/features/genesis.js): people a third of a block high, and what grazes there ----------

const limb = (name, parent, pivot, origin, size, uv, extra = {}) => ({ name, parent, pivot, cubes: [{ origin, size, uv, ...extra }] });
const FOLK = [
  limb("body", undefined, [0, 5, 0], [-2.5, 5, -1.5], [5, 6, 3], [0, 10]),
  { name: "head", parent: "body", pivot: [0, 11, 0], cubes: [{ origin: [-2.5, 11, -2.5], size: [5, 5, 5], uv: [0, 0] }, { origin: [-2.5, 11, -2.5], size: [5, 5, 5], uv: [20, 0], inflate: 0.4 }] },
  limb("armR", "body", [-3.4, 10.4, 0], [-4.4, 6.4, -1], [2, 5, 2], [16, 10]), limb("armL", "body", [3.4, 10.4, 0], [2.4, 6.4, -1], [2, 5, 2], [16, 10], { mirror: true }),
  limb("legR", undefined, [-1.25, 5, 0], [-2.25, 0, -1], [2, 5, 2], [24, 10]), limb("legL", undefined, [1.25, 5, 0], [0.25, 0, -1], [2, 5, 2], [24, 10], { mirror: true })
];
function folkPose(p, e) {
  const { is } = e, beat = e.age * 0.12 + (e.seed ?? 0);
  lookAround(p.head, e);
  p.armR.rx = swing(e, 0.9, PI); p.armL.rx = swing(e, 0.9); p.legR.rx = swing(e, 1.1); p.legL.rx = swing(e, 1.1, PI);
  p.armR.rz = 0.08 + sin(beat) * 0.03; p.armL.rz = -0.08 - sin(beat) * 0.03;
  partly(p, is.carry, () => { p.armR.rx = -1.3; p.armL.rx = -1.3; p.armR.ry = -0.25; p.armL.ry = 0.25; });
  partly(p, is.point, () => { p.armR.turn(-1.5, 0.15); });
  partly(p, is.bend, () => { // down to the water, or to something on the ground
    const reach = sin(e.age * 0.35) * 0.35;
    p.body.rx = 0.95; p.body.z += 1.4; p.head.rx = -0.25; p.armR.rx = -1.35 + reach; p.armL.rx = -1.35 - reach; p.legR.rx = 0.25; p.legL.rx = -0.35;
  });
  partly(p, is.pick, () => { const reach = sin(e.age * 0.4) * 0.4; p.body.rx = 0.2; p.armR.rx = -1.7 + reach; p.armL.rx = -1.7 - reach; });
  partly(p, is.sit, () => {
    p.all.y = 4; p.legR.turn(-1.42, 0.25); p.legL.turn(-1.42, -0.25); p.armR.rx = p.armL.rx = -0.75; p.armR.rz = p.armL.rz = 0; p.body.rx = 0.12 + sin(beat) * 0.02;
  });
  partly(p, is.ill, () => { p.all.y = 4; p.body.rx = 0.5 + sin(beat * 1.6) * 0.06; p.head.turn(0.55, sin(beat) * 0.2); p.legR.turn(-1.42, 0.3); p.legL.turn(-1.42, -0.3); p.armR.turn(-1.1, -0.5); p.armL.turn(-1.1, 0.5); });
  partly(p, is.afraid, () => { p.armR.turn(-2.6, 0, 0.35 + sin(e.age * 0.8) * 0.1); p.armL.turn(-2.6, 0, -0.35 - sin(e.age * 0.8) * 0.1); p.body.rx = -0.1; });
  partly(p, is.lie, () => { // on the side, knees pulled up
    const breath = sin(e.age * 0.07 + (e.seed ?? 0)) * 0.04;
    p.all.at(0, -3.2, 0).turn(0, 0, HALF); p.body.rx = 0.25 + breath; p.head.turn(0.35, 0, 0.1); p.legR.rx = -1; p.legL.rx = -0.7; p.armR.rx = -1.2; p.armL.rx = -1;
  });
}

const GAZELLE = [
  limb("body", undefined, [0, 8, 0], [-2, 6, -4.5], [4, 4, 9], [0, 0]),
  limb("neck", "body", [0, 9, -3.6], [-1, 8, -4.6], [2, 5, 2], [26, 0]),
  { name: "head", parent: "neck", pivot: [0, 13, -3.6], cubes: [{ origin: [-1, 12, -7], size: [2, 2, 4], uv: [0, 13] }, ...[-0.9, 0.3].map((x) => ({ origin: [x, 14, -4], size: [0.6, 4, 0.6], uv: [34, 8], pivot: [x, 14, -4], rotation: [22, 0, x < 0 ? -8 : 8] }))] },
  ...[["frontR", -1.9, -4], ["frontL", 0.9, -4], ["backR", -1.9, 3], ["backL", 0.9, 3]].map(([name, x, z]) => limb(name, undefined, [x + 0.5, 6, z + 0.5], [x, 0, z], [1, 6, 1], [34, 0]))
];
const GIRAFFE = [
  { name: "body", pivot: [0, 14, 0], cubes: [{ origin: [-2.5, 13, -5], size: [5, 7, 11], uv: [0, 0], pivot: [0, 13, 5], rotation: [-10, 0, 0] }] },
  limb("neck", "body", [0, 20, -4], [-1.5, 19, -5.5], [3, 14, 3], [32, 0]),
  { name: "head", parent: "neck", pivot: [0, 32, -4], cubes: [{ origin: [-1.5, 31, -9], size: [3, 3, 7], uv: [0, 18] }, ...[-1.3, 0.3].map((x) => ({ origin: [x, 34, -4], size: [1, 2, 1], uv: [20, 18] }))] },
  ...[["frontR", -2.4, -4.6], ["frontL", 0.4, -4.6], ["backR", -2.4, 3], ["backL", 0.4, 3]].map(([name, x, z]) => limb(name, undefined, [x + 1, 14, z + 1], [x, 0, z], [2, 14, 2], [44, 0]))
];
// is.graze: the head goes down to the grass; is.drink: further down, as at the river.
const grazer = (lean, low, width) => (p, e) => {
  const { is } = e, beat = e.age * 0.1 + (e.seed ?? 0);
  p.frontR.rx = swing(e, width); p.backL.rx = swing(e, width); p.frontL.rx = swing(e, width, PI); p.backR.rx = swing(e, width, PI);
  p.neck.rx = lean + sin(e.walk.at * 0.6662) * 0.05 * e.walk.speed; p.head.rx = -lean + sin(beat * 0.4) * 0.05;
  partly(p, is.graze, () => { p.neck.rx = low; p.head.rx = -low * 0.45 + sin(e.age * 0.5) * 0.08; });
  partly(p, is.lie, () => { const drop = p.frontR.y; p.all.y = 24 - drop - 1.4; for (const leg of [p.frontR, p.frontL]) leg.turn(-HALF); for (const leg of [p.backR, p.backL]) leg.turn(HALF); p.neck.rx = lean + 0.2; });
  p.neck.ry += e.look.yaw * 0.6; p.head.ry += e.look.yaw * 0.4;
};

export const KINDS = {
  sheep: { skin: "sheep", shadow: 0.7, eyes: 1.1, reach: 1.5, rig: {}, pose: sheepPose, box: [1, 1.3], pace: 1.2 },
  pig: { skin: "pig", shadow: 0.7, eyes: 0.7, reach: 1.4, rig: {}, pose: pigPose, box: [1, 0.95], pace: 1.4 },
  chicken: { skin: "chicken", shadow: 0.3, eyes: 0.6, reach: 1, pose: chickenPose, box: [0.6, 0.8], pace: 1.3 },
  cat: { skin: "cat/tabby", size: 0.8, shadow: 0.5, eyes: 0.35, reach: 1.1, rig: CAT_RIG, pose: catPose, box: [0.75, 0.7], pace: 1.5 },
  kitten: { skin: "cat/tabby_baby", shadow: 0.25, eyes: 0.25, reach: 0.8, rig: KITTEN_RIG, pose: kittenPose, box: [0.55, 0.55], pace: 1.6 },
  fox: { skin: "fox/snow", shadow: 0.4, eyes: 0.4, reach: 1.3, rig: FOX_RIG, pose: foxPose, box: [0.9, 0.8], pace: 1.8 },
  fox_baby: { skin: "fox/snow_baby", shadow: 0.25, eyes: 0.3, reach: 0.8, rig: { loose: ["root"] }, pose: babyFoxPose, box: [0.6, 0.6], pace: 1.8 },
  wolf: { skin: "wolf/wolf_snowy", shadow: 0.5, eyes: 0.6, reach: 1.3, rig: WOLF_RIG, pose: wolfPose, box: [0.9, 0.95], pace: 2 },
  wolf_baby: { skin: "wolf/wolf_baby", shadow: 0.3, eyes: 0.3, reach: 0.8, pose: puppyPose, box: [0.6, 0.65], pace: 2 },
  rabbit: { skin: "rabbit/white", shadow: 0.3, eyes: 0.3, reach: 0.9, pose: rabbitPose(false), box: [0.65, 0.75], pace: 2.2 },
  rabbit_baby: { skin: "rabbit/white_baby", shadow: 0.2, eyes: 0.2, reach: 0.7, pose: rabbitPose(true), box: [0.5, 0.6], pace: 2 },
  parrot: { skin: "parrot/red_blue", shadow: 0.3, eyes: 0.6, reach: 0.8, rig: PARROT_RIG, pose: parrotPose, box: [0.6, 0.95], pace: 1.2 },
  polar_bear: { skin: "polar_bear/polar_bear", size: 1.2, shadow: 0.9, eyes: 0.9, reach: 2, rig: BEAR_RIG, pose: bearPose, box: [1.6, 1.5], pace: 1.2 },
  polar_bear_baby: { skin: "polar_bear/polar_bear_baby", shadow: 0.4, eyes: 0.4, reach: 1.1, rig: { loose: ["root"] }, pose: cubPose, box: [0.8, 0.8], pace: 1.4 },
  snow_golem: { skin: "snow_golem/snow_golem", shadow: 0.5, eyes: 1.6, reach: 1.6, rig: GOLEM_RIG, pose: golemPose, box: [0.85, 1.9], pace: 1.2 },
  allay: { skin: "allay/allay", shadow: 0.4, eyes: 0.4, reach: 0.9, glow: 0.8, blend: true, rig: ALLAY_RIG, pose: allayPose, box: [0.5, 0.7], pace: 4 },
  villager: { skin: "villager/none", size: 0.9375, shadow: 0.5, eyes: 1.62, reach: 1.6, rig: VILLAGER_RIG, pose: villagerPose, box: [0.75, 1.95], pace: 1.4 },
  player: { skin: "player", size: 0.9375, shadow: 0.5, eyes: 1.62, reach: 1.7, rig: PLAYER_RIG, pose: playerPose, box: [0.8, 1.85], pace: 4.3 },
  visitor: { model: "player", skin: "visitor", size: 0.9375, shadow: 0.5, eyes: 1.62, reach: 1.7, rig: PLAYER_RIG, pose: playerPose, box: [0.8, 1.85], pace: 4.3 }, // the one who plays, seen with F5 (src/features/view.js)
  ghost: { model: "player", skin: "steve", size: 0.9375, shadow: 0, eyes: 1.62, reach: 1.7, blend: true, rig: PLAYER_RIG, pose: playerPose, box: [0.8, 1.85], pace: 4.3 }, // the best run of the parkour, see through
  creeper: { skin: "creeper/creeper", shadow: 0.5, eyes: 1.4, reach: 1.5, rig: CREEPER_RIG, pose: creeperPose, box: [0.7, 1.7], pace: 1.6 },
  axolotl: { skin: "axolotl/lucy", size: 0.9, shadow: 0, eyes: 0.2, reach: 1, pose: axolotlPose, box: [0.9, 0.5], pace: 1 },
  bat: { skin: "bat/bat", shadow: 0.2, eyes: 0.4, reach: 0.9, rig: { loose: [] }, pose: batPose, box: [0.6, 0.7], pace: 3 },
  minecart: { skin: "entity/minecart", shadow: 0.7, eyes: 0.6, reach: 1.5, bones: MINECART, pose: (p, e) => p.all.turn(-(e.tilt ?? 0), 0, e.sway ?? 0), box: [1.2, 0.8], pace: 0 }, // src/features/minecart.js
  chest: { skin: "entity/chest/normal", shadow: 0, eyes: 0.7, reach: 1.2, bones: CHEST, pose: chestPose, box: [0.9, 0.9], pace: 0 }, // src/features/presents.js
  folk: { skin: "folk 0", size: 0.45, shadow: 0.36, eyes: 0.9, reach: 1.6, bones: FOLK, pose: folkPose, box: [0.8, 1], pace: 0.7 }, // src/features/genesis.js, like the next two
  gazelle: { skin: "gazelle", size: 0.42, shadow: 0.4, eyes: 0.8, reach: 1.7, bones: GAZELLE, pose: grazer(0.5, 2.3, 0.9), box: [0.9, 1], pace: 0.5 },
  giraffe: { skin: "giraffe", size: 0.6, shadow: 0.5, eyes: 1.6, reach: 2.8, bones: GIRAFFE, pose: grazer(0.35, 2.2, 0.5), box: [0.9, 2.2], pace: 0.4 },
  prop: { skin: "cat/tabby", shadow: 0.15, eyes: 0.2, reach: 0.6, box: [0.5, 0.5], pace: 0 } // nothing but what hold() gives it: an item on the ground
};
