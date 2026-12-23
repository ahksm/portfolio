// akasymov himself in the middle of the stage: his bones, how he hangs in the air, what moves in him, what he is made of.
// figure.frame(dt, state) once a frame; figure.change(look) dissolves him into another look in rows of pixels.
import * as THREE from "three";
import { drawSkin } from "../skin.js";
import { festiveNow } from "../season.js";
import { BONES, makeShape } from "./shape.js";
import { FRAGMENT, SHADOW, VERTEX } from "./figure-shader.js";

const TALL = 4.9; // from the tip of his hat to his toes, with a little air: what the line of pixels runs over
const RAD = Math.PI / 180;

// ---------- What a section can make of him ----------
// skin(context): paints a skin 64 by 64, his own if there is none. tint: multiplies it. clear: 0 solid, 1 clear as ice.
// gloss: 0 cloth, 1 polished. glow: light of its own. rim, rimLight: colour and strength of the light on his outline.
// two: null or two stuffs in one body, { one: [dark, middle, light], other: [..], share, light } with a skin from twoSkin
// (src/stage/looks.js); figure.tune() turns share and other while he stands there.
const LOOK = { skin: null, tint: "#ffffff", clear: 0, gloss: 0, glow: 0, rim: "#ffffff", rimLight: 0, two: null };

// ---------- How he hangs in the air. Degrees: [outwards, forwards, turned about itself] for a limb, a number for a joint ----------
const POSES = {
  // Free fall: one arm out to the side, the other stretched up past his hat, one knee drawn up, the other leg trailing.
  fall: { body: [13, -5, -10], chest: 12, head: [-11, 9, 12], armR: [-102, -8, -84], handR: -34, armL: [132, -4, 88], handL: -4, legR: [-20, 6, 32], footR: 42, legL: [70, -38, 44], footL: 86 },
  // No weight at all: everything half bent, as one floats asleep in water.
  float: { body: [0, 8, 0], chest: 22, head: [8, 0, 0], armR: [-62, -34, -30], handR: -46, armL: [74, -24, 34], handL: -58, legR: [-16, -34, -12], footR: 58, legL: [20, -14, 14], footL: 40 }
};

const PIVOT = { head: [0, 24, 0], armR: [-5.6, 22, 0], armL: [5.6, 22, 0], legR: [-2, 12.2, 0], legL: [2, 12.2, 0] };
const FOLD = { handR: ["elbowR", "armR", -6, 18], handL: ["elbowL", "armL", 6, 18], footR: ["kneeR", "legR", -2, 6], footL: ["kneeL", "legL", 2, 6] };
// For the soft shade in the corners: every part as a capsule [from, to, radius].
const CAPS = [["chest", [0, 17, 0], [0, 22, 0], 3.3], ["hips", [0, 13, 0], [0, 15, 0], 3.1], ["head", [0, 27, 0], [0, 29.6, 0], 4.5],
  ["armR", [-6, 22.5, 0], [-6, 18, 0], 2.2], ["handR", [-6, 18, 0], [-6, 13.6, 0], 2.2], ["armL", [6, 22.5, 0], [6, 18, 0], 2.2], ["handL", [6, 18, 0], [6, 13.6, 0], 2.2],
  ["legR", [-2, 11, 0], [-2, 6, 0], 2.3], ["footR", [-2, 6, 0], [-2, 1.6, 0], 2.3], ["legL", [2, 11, 0], [2, 6, 0], 2.3], ["footL", [2, 6, 0], [2, 1.6, 0], 2.3]];

const X = new THREE.Matrix4(), Y = new THREE.Matrix4(), Z = new THREE.Matrix4(), T = new THREE.Matrix4();
const about = (out, [x, y, z], turn) => out.makeTranslation(x, y, z).multiply(turn).multiply(T.makeTranslation(-x, -y, -z));
const turned = (out, [z, x, y]) => out.identity().multiply(Z.makeRotationZ(z * RAD)).multiply(X.makeRotationX(x * RAD)).multiply(Y.makeRotationY(y * RAD));

export function makeFigure({ phone }) {
  const festive = festiveNow();
  // How many units of the stage a pixel of his skin is, and the point he turns round. Without the hat he is a fifth shorter:
  // he comes nearer then, so that he fills the window as well in summer; on a phone his hands are at its edges before that.
  const SCALE = festive ? 0.1 : phone ? 0.115 : 0.12, MIDDLE = festive ? 18.2 : 15.8;
  const paint = (draw) => {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const context = c.getContext("2d", { willReadFrequently: true });
    drawSkin(context, festive);
    draw?.(context);
    const { data } = context.getImageData(0, 0, 64, 64);
    const map = new THREE.DataTexture(new Uint8Array(data.buffer), 64, 64);
    map.colorSpace = draw?.raw ? THREE.NoColorSpace : THREE.SRGBColorSpace; map.needsUpdate = true;
    return { map, data };
  };
  const own = paint(), skins = new Map([[null, own.map]]);
  const { geometry, points } = makeShape(own.data, festive);
  const skinOf = (look) => { if (!skins.has(look.skin)) skins.set(look.skin, paint(look.skin).map); return skins.get(look.skin); };

  const bones = BONES.map(() => new THREE.Matrix4()), at = Object.fromEntries(BONES.map((name, i) => [name, bones[i]]));
  const look = () => ({ tint: new THREE.Vector4(1, 1, 1, 1), body: new THREE.Vector4(), rim: new THREE.Vector4(), two: new THREE.Vector4(), ...Object.fromEntries(["one0", "one1", "one2", "other0", "other1", "other2"].map((key) => [key, new THREE.Color()])) });
  const uniforms = {
    uBones: { value: bones }, uSkinA: { value: own.map }, uSkinB: { value: own.map }, uA: { value: look() }, uB: { value: look() },
    uThere: { value: new THREE.Vector2(0, 0) }, uSweep: { value: 0 }, uBand: { value: 0.24 }, uTall: { value: TALL }, uSlip: { value: 0 }, uCell: { value: 4 }, uBlink: { value: 0 }, uTime: { value: 0 },
    uKey: { value: new THREE.Color(1.9, 1.86, 1.8) }, uKeyWay: { value: new THREE.Vector3(-0.42, 0.72, 0.62).normalize() }, uSky: { value: new THREE.Color("#cfe2f5") }, uGround: { value: new THREE.Color("#b9c8d8") },
    uBack: { value: new THREE.Color("#a9d2ff") }, uEdge: { value: new THREE.Color("#19c37d") }, uCaps: { value: Array.from({ length: CAPS.length * 2 }, () => new THREE.Vector4()) },
    uGlow: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uGlowColour: { value: [0, 1, 2].map(() => new THREE.Color(0, 0, 0)) }, uShade: { value: null }, uShadeAt: { value: new THREE.Matrix4() },
    uBehind: { value: null }, uScreen: { value: new THREE.Vector2(1, 1) }, uCrack: { value: 0 }
  };
  const spare = look();
  const defines = { BONES: BONES.length, CAPS: CAPS.length };
  const material = new THREE.ShaderMaterial({ name: "figure", vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, defines, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false; mesh.renderOrder = 5;

  // ---------- His own shadow ----------
  const SIZE = phone ? 512 : 1024;
  const shade = new THREE.WebGLRenderTarget(SIZE, SIZE, { depthTexture: new THREE.DepthTexture(SIZE, SIZE, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const dark = new THREE.Scene(), sun = new THREE.OrthographicCamera(-3.1, 3.1, 3.1, -3.1, 1, 13);
  const cast = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ name: "figure-shadow", vertexShader: SHADOW, fragmentShader: "void main() { gl_FragColor = vec4(1.0); }", uniforms: { uBones: uniforms.uBones }, defines, side: THREE.DoubleSide, colorWrite: false }));
  cast.frustumCulled = false; dark.add(cast);
  uniforms.uShade.value = shade.depthTexture;
  const HALF = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  function castShadow(renderer) {
    sun.position.copy(uniforms.uKeyWay.value).multiplyScalar(7); sun.lookAt(0, 0, 0); sun.updateMatrixWorld();
    uniforms.uShadeAt.value.copy(HALF).multiply(sun.projectionMatrix).multiply(sun.matrixWorldInverse);
    renderer.setRenderTarget(shade); renderer.clear(false, true, false); renderer.render(dark, sun);
  }

  // ---------- The pose ----------
  const now = structuredClone(POSES.fall), root = new THREE.Matrix4(), chain = new THREE.Matrix4();
  const place = new THREE.Vector3(), spin = new THREE.Quaternion(), tumble = new THREE.Quaternion(), euler = new THREE.Euler(), wide = new THREE.Vector3(SCALE, SCALE, SCALE);
  const mix = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k);
  const limb = (name, angles) => at[name].copy(at.chest).multiply(about(chain, PIVOT[name], turned(Z2, angles)));
  const Z2 = new THREE.Matrix4(), bend = new THREE.Matrix4();
  function fold(name, angle) {
    const [joint, upper, x, y] = FOLD[name], rad = Math.min(88, Math.abs(angle)) * Math.sign(angle) * RAD;
    at[name].copy(at[upper]).multiply(about(chain, [x, y, 0], bend.makeRotationX(rad)));
    bend.makeRotationX(rad / 2).multiply(Y.makeScale(1, 1, 1 / Math.cos(rad / 2)));
    at[joint].copy(at[upper]).multiply(about(chain, [x, y, 0], bend));
  }
  function pose(p) {
    // The chest leads; the hips hang from it by the fold of the waist.
    at.chest.copy(root);
    const waist = p.chest * RAD;
    at.hips.copy(at.chest).multiply(about(chain, [0, 15, 0], bend.makeRotationX(waist)));
    bend.makeRotationX(waist / 2).multiply(Y.makeScale(1, 1, 1 / Math.cos(waist / 2)));
    at.waist.copy(at.chest).multiply(about(chain, [0, 15, 0], bend));
    at.head.copy(at.chest).multiply(about(chain, PIVOT.head, turned(Z2, p.head)));
    limb("armR", p.armR); limb("armL", p.armL);
    for (const name of ["legR", "legL"]) at[name].copy(at.hips).multiply(about(chain, PIVOT[name], turned(Z2, p[name])));
    for (const name of Object.keys(FOLD)) fold(name, p[name]);
    at.hat.copy(at.head).multiply(about(chain, [0, 32.4, 0], turned(Z2, [cloth.hat.z * 0.4, cloth.hat.x * 0.4, 0])));
    at.tip.copy(at.hat).multiply(about(chain, [0.3, 35.6, -0.1], turned(Z2, [-30 + cloth.hat.z, cloth.hat.x, 0])));
    at.stringR.copy(at.chest).multiply(about(chain, [-2.5, 21, 2.4], turned(Z2, [-cloth.string.z, -cloth.string.x, 0])));
    at.stringL.copy(at.chest).multiply(about(chain, [2.5, 21, 2.4], turned(Z2, [cloth.string.z, -cloth.string.x * 0.86, 0])));
    CAPS.forEach(([name, from, to, radius], i) => {
      const a = uniforms.uCaps.value[i * 2], b = uniforms.uCaps.value[i * 2 + 1];
      a.set(...from, 1).applyMatrix4(at[name]); b.set(...to, 1).applyMatrix4(at[name]);
      a.w = radius * SCALE; b.w = BONES.indexOf(name);
    });
  }

  // ---------- What moves in him ----------
  // Cloth on a spring: the air that streams past him lifts it.
  const cloth = { hat: { x: 0, z: 0, dx: 0, dz: 0 }, string: { x: 14, z: 0, dx: 0, dz: 0 } };
  const spring = (one, x, z, stiff, damp, dt) => { one.dx += ((x - one.x) * stiff - one.dx * damp) * dt; one.dz += ((z - one.z) * stiff - one.dz * damp) * dt; one.x += one.dx * dt; one.z += one.dz * dt; };
  const gaze = { x: 0, y: 0 }, lean = { x: 0, y: 0 }, limit = (v, low, high) => Math.max(low, Math.min(high, v)), jolt = { x: 0, dx: 0 }; // jolt: a blow from the side, on a spring
  const knock = (force) => { jolt.dx += force * 9; };
  let greeting = 0; // seconds for which he looks at the visitor and not after the pointer
  const greet = (seconds) => { greeting = seconds; };
  let raise = 0; // 1: without weight his arms stay up as in falling, for words that stand still at the height of his hands
  let time = 0, float = 0, blink = 3, tumbled = 0, wasYaw = 0, rush = 0, wound = 0, rock = 0; // rock: with words at his sides he only rocks without weight, so far to each side; 0: he turns right over
  const rocking = () => Math.sin(time * 0.31) * rock;
  // Puts him into the pose of this moment. free: 0 he falls, 1 he floats without weight; round: how far he has tumbled.
  function hang(free, round) {
    for (const key of Object.keys(now)) now[key] = mix(POSES.fall[key], POSES.float[key], /^(arm|hand)/.test(key) ? free * (1 - raise) : free);
    // He sways, and every limb on its own time.
    const wave = (rate, late = 0) => Math.sin(time * rate + late), k = 1 + free * 0.8;
    now.armR[0] += wave(0.9) * 4 * k - rush * 9; now.armL[0] += wave(0.8, 1.7) * 4 * k + rush * 9; now.armR[1] += wave(0.7, 0.6) * 5 * k; now.armL[1] += wave(0.76, 2.1) * 5 * k;
    now.handR += wave(1.1, 0.4) * 6 * k + rush * 8; now.handL += wave(1.0, 2.4) * 6 * k + rush * 8;
    now.legR[1] += wave(0.8, 3.1) * 5 * k - rush * 6; now.legL[1] += wave(0.72, 1.2) * 5 * k + rush * 6; now.footR += wave(0.9, 0.9) * 6 * k + rush * 10; now.footL += wave(0.85, 2.8) * 4 * k - rush * 8;
    now.armR[0] -= jolt.x * 16; now.armL[0] -= jolt.x * 16; now.legR[0] -= jolt.x * 9; now.legL[0] -= jolt.x * 9;
    now.chest += wave(0.6, 0.5) * 2;
    const yaw = lean.x * 12 + wave(0.31) * 8 + Math.sin(wound * 0.5) * 6 - jolt.x * 22, nod = now.body[1] + wave(0.42, 0.7) * 2.4 - lean.y * 3;
    // His head goes after the pointer, but only as far as his face can be seen: the eye is a little below it, so he never
    // looks up by more than a hair, or there would be nothing but the underside of his chin.
    now.head[0] += -gaze.x * 4 + wave(0.43) * 1.6;
    now.head[1] = Math.max(-nod - 1, now.head[1] - gaze.y * (gaze.y > 0 ? 6 : 15) + wave(0.5, 1) * 2);
    now.head[2] = limit(now.head[2] * (1 - Math.min(1, greeting) * 0.7) + gaze.x * 26, -34 - now.body[2] - yaw, 34 - now.body[2] - yaw);
    euler.set(nod * RAD, (now.body[2] + yaw) * RAD, (now.body[0] + wave(0.37) * 2.2 - lean.x * 2 + jolt.x * 9) * RAD);
    spin.setFromEuler(euler);
    if (free > 0.002) spin.premultiply(tumble.setFromEuler(euler.set(Math.sin(time * 0.13) * 0.35 * free, Math.sin(time * 0.1) * 0.5 * free, round)));
    place.set(0, wave(0.7) * 0.05 + 0.08, 0);
    root.compose(place, spin, wide).multiply(T.makeTranslation(0, -MIDDLE, 0));
    pose(now);
    return yaw;
  }
  // state: { pointer: { x, y } (-1..1), speed: of the wheel, turn: where the wheel is, zero: 0..1 weightless, calm }
  function frame(dt, { pointer, speed, turn, zero, calm, rocks = 0, raised = false }) {
    rock = rocks; raise += ((raised ? 1 : 0) - raise) * (1 - Math.exp(-dt * 2.4));
    if (!calm) time += dt;
    uniforms.uTime.value = time;
    const soft = 1 - Math.exp(-dt * 5), slow = 1 - Math.exp(-dt * 2.2);
    rush = Math.max(-1, Math.min(1, speed * 0.22)); wound = turn;
    float += (zero - float) * (1 - Math.exp(-dt * 2.4));
    greeting = Math.max(0, greeting - dt); const away = greeting > 0 ? 0.12 : 1;
    gaze.x += (pointer.x * away - gaze.x) * soft; gaze.y += (pointer.y * away - gaze.y) * soft;
    lean.x += (pointer.x - lean.x) * slow; lean.y += (pointer.y - lean.y) * slow;
    // Without weight he slowly goes head over heels; with it he rights himself the shorter way.
    const full = Math.PI * 2;
    if (zero > 0.5 && rock) { if (tumbled > Math.PI) tumbled -= full; tumbled += (rocking() - tumbled) * (1 - Math.exp(-dt * 1.6)); }
    else if (zero > 0.5) tumbled = (tumbled + full + (calm ? 0 : dt * 0.16 * float)) % full; else { if (tumbled > Math.PI) tumbled -= full; tumbled *= Math.exp(-dt * 3); }
    const yaw = hang(float, tumbled), whip = Math.max(-40, Math.min(40, (yaw - wasYaw) / Math.max(dt, 0.008) * 0.05)); wasYaw = yaw;
    const swing = (rate, late) => Math.sin(time * rate + late), short = Math.min(dt, 0.03);
    jolt.dx += (-jolt.x * 130 - jolt.dx * 9) * short; jolt.x += jolt.dx * short;
    spring(cloth.hat, -rush * 46 + swing(1.3, 0) * 4, rush * 60 - whip + swing(1.1, 1) * 4 + float * 26, 60, 7, short);
    spring(cloth.string, 16 + rush * 110 + swing(1.7, 0) * 7 + float * 60, swing(1.4, 2) * 6 + whip, 80, 8, short);
    blink -= dt; if (blink < 0) blink = 2.6 + Math.random() * 3.5;
    uniforms.uBlink.value = calm ? 0 : Math.max(0, 1 - Math.abs(blink - 0.09) / 0.09);
    if (sweep) runSweep(dt);
  }
  // As he is in the other world, for the little window: other() is called with him in that pose and that look, then he is back.
  function asIf(free, other, draw) {
    const kept = { sweep: uniforms.uSweep.value, there: uniforms.uThere.value.clone(), skin: uniforms.uSkinB.value, slip: uniforms.uSlip.value, b: uniforms.uB.value, shown: mesh.visible };
    uniforms.uB.value = spare; fill(spare, { ...LOOK, ...other }); uniforms.uSkinB.value = skinOf({ ...LOOK, ...other });
    uniforms.uThere.value.set(1, 1); uniforms.uSweep.value = 9; uniforms.uSlip.value = 0; mesh.visible = true;
    hang(free, free > 0.5 && float < 0.5 ? (rock ? rocking() : (time * 0.16) % (Math.PI * 2)) : 0);
    draw();
    Object.assign(uniforms.uB, { value: kept.b }); uniforms.uSkinB.value = kept.skin; uniforms.uSweep.value = kept.sweep; uniforms.uThere.value.copy(kept.there); uniforms.uSlip.value = kept.slip; mesh.visible = kept.shown;
    hang(float, tumbled);
  }

  // ---------- From one look into another ----------
  let sweep = null, current = null;
  const fill = (target, one) => {
    const tint = new THREE.Color(one.tint), rim = new THREE.Color(one.rim);
    target.tint.set(tint.r, tint.g, tint.b, 1); target.body.set(one.clear, one.gloss, one.glow, 0); target.rim.set(rim.r, rim.g, rim.b, one.rimLight);
    target.two.set(one.two ? 1 : 0, one.two?.share ?? 0, one.two?.light ?? 0, 0);
    if (one.two) for (const k of [0, 1, 2]) { target[`one${k}`].set(one.two.one[k]); target[`other${k}`].set(one.two.other[k]); }
  };
  // Another share of the second stuff, or another second stuff (three colours), of the look he has or is getting;
  // shade: how much of its light the ice keeps.
  function tune({ share, other, light, shade: dim }) {
    for (const target of sweep ? [uniforms.uB.value] : [uniforms.uA.value, uniforms.uB.value]) {
      if (share !== undefined) target.two.y = share;
      if (light !== undefined) target.two.z = light;
      if (dim !== undefined) target.tint.w = dim;
      if (other) other.forEach((colour, k) => target[`other${k}`].copy(colour));
    }
  }
  // Resolves once he is the new one. time: seconds. to = null: he falls apart and is gone.
  function change(to, { seconds = 1.15 } = {}) {
    sweep?.done();
    const next = to ? { ...LOOK, ...to } : null, was = current;
    uniforms.uThere.value.set(next ? 1 : 0, was ? 1 : 0);
    if (next) { fill(uniforms.uB.value, next); uniforms.uSkinB.value = skinOf(next); }
    current = next;
    return new Promise((resolve) => {
      const finish = () => { sweep = null; if (next) { fill(uniforms.uA.value, next); uniforms.uSkinA.value = uniforms.uSkinB.value; } uniforms.uThere.value.set(next ? 1 : 0, next ? 1 : 0); uniforms.uSweep.value = -1; uniforms.uSlip.value = 0; mesh.visible = Boolean(next); resolve(); };
      mesh.visible = true;
      sweep = { at: 0, seconds, done: finish };
      if (seconds <= 0) finish(); else runSweep(0);
    });
  }
  function runSweep(dt) {
    sweep.at += dt / sweep.seconds;
    const band = uniforms.uBand.value, k = Math.min(1, sweep.at), eased = k * k * (3 - 2 * k) * 0.6 + k * 0.4;
    uniforms.uSweep.value = -band + eased * (1 + band * 2); uniforms.uSlip.value = 0.9;
    if (k >= 1) sweep.done();
  }
  // Is any of him ice now? Then the stage draws the picture without him first.
  const clear = () => mesh.visible && Math.max(uniforms.uA.value.body.x * uniforms.uThere.value.y, uniforms.uB.value.body.x * uniforms.uThere.value.x) > 0;

  // ---------- Where he is in the window ----------
  // Does this ray hit him? His parts are the capsules of the soft shade. Gives how far away, or null.
  const from2 = new THREE.Vector3(), to2 = new THREE.Vector3(), near = new THREE.Vector3(), on = new THREE.Vector3();
  function hit(ray) {
    if (!mesh.visible) return null;
    let best = null;
    for (let i = 0; i < CAPS.length; i += 1) {
      const a = uniforms.uCaps.value[i * 2], b = uniforms.uCaps.value[i * 2 + 1];
      const off = Math.sqrt(ray.distanceSqToSegment(from2.set(a.x, a.y, a.z), to2.set(b.x, b.y, b.z), on, near));
      if (off < a.w * 1.12) { const far = on.distanceTo(ray.origin); if (best === null || far < best) best = far; }
    }
    return best;
  }
  // His outline: out[row] = [leftmost, rightmost] x for rows of the window, in units of the plane he stands in; null: nothing
  // of him in that row. far: how far the eye is; rows from the top of `tall` units to their foot.
  function outline(out, { far, tall }) {
    for (let row = 0; row < out.length; row += 1) out[row] = null;
    const step = tall / out.length;
    for (let i = 0; i < CAPS.length; i += 1) {
      const a = uniforms.uCaps.value[i * 2], b = uniforms.uCaps.value[i * 2 + 1];
      for (let k = 0; k <= 5; k += 1) {
        const t = k / 5, z = a.z + (b.z - a.z) * t, big = far / (far - z), x = (a.x + (b.x - a.x) * t) * big, y = (a.y + (b.y - a.y) * t) * big, r = a.w * big;
        for (let row = Math.max(0, Math.floor((tall / 2 - y - r) / step)); row <= Math.min(out.length - 1, Math.floor((tall / 2 - y + r) / step)); row += 1) { const one = out[row] ??= [1e9, -1e9]; one[0] = Math.min(one[0], x - r); one[1] = Math.max(one[1], x + r); }
      }
    }
    return out;
  }
  mesh.visible = false;

  // Where his pixels are now and what colour they have: the pieces of the loader's block come to these places.
  const spot = new THREE.Vector3();
  function places(count) {
    const from = new Float32Array(count * 3), colour = new Float32Array(count * 3), { data } = own, c = new THREE.Color();
    for (let i = 0; i < count; i += 1) {
      const { part, at: [x, y, z], pixel: [sx, sy] } = points[Math.floor((i + 0.5) / count * points.length)];
      const which = part.joint === undefined || y >= part.fold ? part.upper : part.lower, k = (sy * 64 + sx) * 4;
      spot.set(x, y, z).applyMatrix4(bones[which]).toArray(from, i * 3);
      c.setRGB(data[k] / 255, data[k + 1] / 255, data[k + 2] / 255, THREE.SRGBColorSpace).toArray(colour, i * 3);
    }
    return { from, colour };
  }
  function dispose() { geometry.dispose(); material.dispose(); cast.material.dispose(); shade.dispose(); for (const map of skins.values()) map.dispose(); }
  // reach: how far his hands go to the side, in units of the stage.
  return { mesh, uniforms, reach: SCALE * 17, frame, asIf, change, tune, knock, greet, clear, hit, outline, castShadow, places, dispose, face: own.data };
}
