// What the visitor holds, as the game draws it: with an eye of its own, 70 degrees high whatever the view of the world is,
// so that nothing is stretched. The numbers are the game's: where the arm is, how it swings and dips when the thing in it
// changes, how it sways with the steps and lags behind the look. What a thing looks like and how it is turned in the hand is
// in src/items.js; an empty hand is the right arm of the visitor's skin (drawSkin() in src/features/view.js).
// It comes on top of the finished picture of the world (main.js), so it never goes into a wall.
import * as THREE from "three";
import { displayMatrix } from "./items.js";

const PX = 16, TICK = 0.05, SWING = 0.3; // seconds: a tick of the game, a blow
const NARROW = 1.5; // width to height: what is held needs that much to be seen
const rad = THREE.MathUtils.degToRad, { sin, cos, sqrt, abs, min, max, PI } = Math;

// The right arm of a skin: 4 x 12 x 4 and the sleeve over it, a quarter of a pixel wider. The corners and pictures of the
// faces go as in the game's models, whose y points down.
function armGeometry() {
  const position = [], uv = [], normal = [], index = [];
  for (const [u, v, grow] of [[40, 16, 0], [40, 32, 0.25]]) {
    const [w, h, d] = [4, 12, 4], [x0, y0, z0, x1, y1, z1] = [-3 - grow, -2 - grow, -2 - grow, 1 + grow, 10 + grow, 2 + grow];
    const at = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    const [k, l, m, n, o, q, r] = [u + d, u + d + w, u + d + w + w, u + d + w + d, u + d + w + d + w, v + d, v + d + h];
    for (const [corners, u0, v0, u1, v1, way] of [[[5, 4, 0, 1], k, v, l, q, [0, -1, 0]], [[2, 3, 7, 6], l, q, m, v, [0, 1, 0]], [[0, 4, 7, 3], u, q, k, r, [-1, 0, 0]],
      [[1, 0, 3, 2], k, q, l, r, [0, 0, -1]], [[5, 1, 2, 6], l, q, n, r, [1, 0, 0]], [[4, 5, 6, 7], n, q, o, r, [0, 0, 1]]]) {
      const first = position.length / 3;
      corners.forEach((c, i) => { position.push(...at[c].map((p) => p / PX)); uv.push([u1, u0, u0, u1][i] / 64, 1 - [v0, v0, v1, v1][i] / 64); normal.push(...way); });
      index.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3)); geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
}

// A row of the game's own steps: move(x, y, z), then turns about x, y or z in degrees.
const stepM = new THREE.Matrix4(), axes = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
const move = (m, x, y, z) => m.multiply(stepM.makeTranslation(x, y, z));
const turn = (m, axis, degrees) => m.multiply(stepM.makeRotationAxis(axes[axis], rad(degrees)));

/**
 * camera: the player's eyes. items: src/items.js. drawSkin(context): paints the visitor's skin, 64 x 64. lightAt(x, y, z) ->
 * [sky, lamp] (0..1). light: the colours of sky.js. Returns {
 *   take(what): what is in the hand, see items.of(), or null; swing(used): a blow, used: the thing itself has gone (a block put down),
 *   update(delta, visible, speed): speed: blocks a second over the ground, draw(renderer) }.
 */
export function createHand({ camera, items, drawSkin, lightAt, light }) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(70, 1, 0.02, 10), lit = items.lit(), root = new THREE.Group();
  root.matrixAutoUpdate = false; scene.add(root);
  const meshes = new Map(); // thing -> its mesh
  let arm = null;
  const armMesh = () => {
    if (arm) return arm;
    const canvas = Object.assign(document.createElement("canvas"), { width: 64, height: 64 });
    drawSkin(canvas.getContext("2d"));
    const texture = Object.assign(new THREE.CanvasTexture(canvas), { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, generateMipmaps: false, colorSpace: THREE.SRGBColorSpace });
    arm = items.mesh({ parts: [{ geometry: armGeometry(), texture }] }, lit);
    return arm;
  };

  let wanted = null, coming = undefined, held = null; // the key of what is wanted; what comes up next (undefined: nothing changes); { thing } now, or null
  let height = 1, blow = -1, steps = 0, sway = 0, lagX = null, lagY = 0, visible = false, moment = 0;
  const glow = new THREE.Color(), sky = new THREE.Color(), tint = new THREE.Color(), look = new THREE.Euler(0, 0, 0, "YXZ"), pose = new THREE.Matrix4(), turned = new THREE.Matrix4();

  function take(what) {
    const key = what ? what.icon ?? `${what.block}|${what.state ?? ""}` : null;
    if (key === wanted) return;
    wanted = key;
    if (!what) { coming = null; return; }
    items.of(what).then((thing) => { if (wanted === key) coming = thing; });
  }
  function hold(next) {
    held = next; root.clear();
    if (!held) { root.add(armMesh()); return; }
    if (!meshes.has(held)) { if (meshes.size > 40) meshes.clear(); meshes.set(held, items.mesh(held, lit)); }
    root.add(meshes.get(held));
  }

  function update(delta, shown, speed) {
    visible = shown;
    if (coming !== undefined && (height <= 0.1 || !shown)) { hold(coming); coming = undefined; if (!shown) height = 1; } // out of sight nothing has to dip
    if (!visible) { lagX = null; return; }
    if (!root.children.length) hold(null);
    moment += delta;
    height = coming !== undefined ? max(0, height - (delta / TICK) * 0.4) : min(1, height + (delta / TICK) * 0.4);
    if (blow >= 0) { blow += delta / SWING; if (blow >= 1) blow = -1; }
    steps += speed * TICK * 0.6 * (delta / TICK);
    sway += (min(0.1, speed * TICK) - sway) * (1 - 0.6 ** (delta / TICK));
    look.setFromQuaternion(camera.quaternion, "YXZ");
    if (lagX === null || abs(look.y - lagY) > 2) { lagX = look.x; lagY = look.y; }
    const follow = 1 - 0.5 ** (delta / TICK);
    lagX += (look.x - lagX) * follow; lagY += (look.y - lagY) * follow;

    const m = pose.identity();
    move(m, sin(steps * PI) * sway * -0.5, -abs(cos(steps * PI) * sway), 0);
    turn(m, "z", sin(steps * PI) * sway * -3); turn(m, "x", abs(cos(steps * PI + 0.2) * sway) * 5);
    turn(m, "x", THREE.MathUtils.radToDeg(look.x - lagX) * -0.1); turn(m, "y", THREE.MathUtils.radToDeg(look.y - lagY) * -0.1);
    const a = max(0, blow), dip = 1 - height, wide = sin(sqrt(a) * PI), late = sin(a * a * PI);
    if (held) {
      move(m, -0.4 * wide, 0.2 * sin(sqrt(a) * PI * 2), -0.2 * sin(a * PI));
      move(m, 0.56, -0.52 - dip * 0.6, -0.72);
      turn(m, "y", 45 - 20 * late); turn(m, "z", -20 * wide); turn(m, "x", -80 * wide); turn(m, "y", -45);
      m.multiply(displayMatrix(held.display.first, 1, turned));
    } else {
      move(m, -0.3 * wide + 0.64, 0.4 * sin(sqrt(a) * PI * 2) - 0.6 - dip * 0.6, -0.4 * sin(a * PI) - 0.72);
      turn(m, "y", 45); turn(m, "y", 70 * wide); turn(m, "z", -20 * late);
      move(m, -1, 3.6, 3.5); turn(m, "z", 120); turn(m, "x", 200); turn(m, "y", -135); move(m, 5.6, 0, 0);
      move(m, -5 / PX, 2 / PX, 0); m.multiply(stepM.makeRotationZ(0.1)); // the arm on its shoulder
    }
    root.matrix.copy(m); root.matrixWorldNeedsUpdate = true;

    // The light of the place: the sky's by day, lamps nearby, never quite black; a lamp in the hand is bright by itself. The
    // two lamps of the game stand still while one looks round.
    const { x, y, z } = camera.position, [skyLevel, lamp] = lightAt(x, y, z);
    sky.copy(light.uSkyLight.value).multiplyScalar(0.75).add(tint.copy(light.uSunColor.value).multiplyScalar(0.3)).multiplyScalar(skyLevel);
    glow.copy(light.uLampColor.value).multiplyScalar(lamp * 0.85).add(sky).addScalar(0.08);
    const own = held?.glow ? 0.45 + 0.55 * held.glow : 0;
    lit.uGlow.value.setRGB(min(1, max(own, glow.r)), min(1, max(own, glow.g)), min(1, max(own, glow.b)));
    lit.uLamps.value = items.lampsIn(camera.matrixWorldInverse);
    lit.uTime.value = moment;
  }

  // Of an upright screen the hand has the lower part, as wide as the screen: with the full height it would be out at the side.
  let aspect = 0;
  function frame(wide) {
    if (wide >= NARROW) { eye.aspect = wide; eye.updateProjectionMatrix(); return; }
    const side = eye.near * Math.tan(rad(eye.fov / 2)) * NARROW, less = side * (1 - wide / NARROW), low = side / NARROW + 0.3 * less; // over the hotbar, which is as wide as the screen there
    eye.projectionMatrix.makePerspective(0.35 * less - side, 0.35 * less + side, (2 * side) / wide - low, -low, eye.near, eye.far, eye.coordinateSystem); // a little to the left: a door or a sign is far out
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
  }
  function draw(renderer) {
    if (!visible) return;
    if (aspect !== camera.aspect) frame(aspect = camera.aspect);
    renderer.clearDepth();
    renderer.render(scene, eye);
  }

  return { take, swing(used = false) { if (blow < 0 || blow >= 0.5) blow = 0; if (used && held) height = 0; }, update, draw, get held() { return held; } };
}
