// What the visitor points at: creatures and things, blocks that can be used, and the thin
// black outline the game draws around the block under the crosshair.
import * as THREE from "three";

const REACH = 5; // blocks, as in creative mode
const TOUCH_REACH = 12; // a finger points from further away

// sight(): the camera the picture is drawn from, which is not the eyes when the player is seen from behind or in front.
export function createInteraction({ camera, world, touch, sight = () => camera }) {
  const ray = new THREE.Raycaster();
  const targets = new Set(); // { object, size, offset, reach, label, use }
  const usable = new Map(); // "x,y,z" -> { label, use, reach }
  const kinds = []; // (block) -> a target for every block of a kind, asked when no single block answers
  const box = new THREE.Box3(), at = new THREE.Vector3(), point = new THREE.Vector3(), eye = new THREE.Vector3();
  const MIDDLE = new THREE.Vector2();
  const key = (x, y, z) => `${x},${y},${z}`;

  const outline = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false }));
  outline.visible = false;
  let outlined = "";
  let farthest = 8; // how far anything can be used from

  /**
   * A creature or a thing with a box around it that moves with `object`.
   * size: [width, height, depth]; offset: [x, y, z] from the object to the middle of the box.
   * use() is called on a click or tap, label() is shown above the hotbar. Returns a function that removes it.
   */
  function addTarget(target) {
    const full = { size: [1, 1, 1], offset: [0, 0, 0], reach: REACH, ...target };
    targets.add(full);
    farthest = Math.max(farthest, full.reach);
    return () => targets.delete(full);
  }
  // A block that can be used: { label(), use(hit), reach, point() }. Returns a function that removes it.
  // point() is called when the crosshair reaches it, for what should be said in another place than label().
  function addBlock(x, y, z, options) {
    farthest = Math.max(farthest, options.reach ?? 0);
    usable.set(key(x, y, z), { reach: REACH, ...options });
    return () => usable.delete(key(x, y, z));
  }
  // Blocks of a kind that can be used wherever they are, also those that come later: kind(block) gets
  // { x, y, z, name } and returns the same target for the same block, or null. Returns a function that removes it.
  function addKind(kind) {
    kinds.push(kind);
    return () => { const i = kinds.indexOf(kind); if (i >= 0) kinds.splice(i, 1); };
  }
  const usableAt = (block) => {
    const one = usable.get(key(block.x, block.y, block.z));
    if (one) return one;
    for (const kind of kinds) { const found = kind(block); if (found) return found; }
    return null;
  };

  // The first block along a ray: { x, y, z, name, distance, point, normal, boxes }.
  function blockAlong(origin, direction, reach) {
    const o = [origin.x, origin.y, origin.z], d = [direction.x, direction.y, direction.z];
    const cell = o.map(Math.round), step = d.map(Math.sign);
    const next = o.map((v, i) => (d[i] ? (cell[i] + step[i] * 0.5 - v) / d[i] : Infinity)), delta = d.map((v) => (v ? Math.abs(1 / v) : Infinity));
    for (let distance = 0; distance <= reach;) {
      const boxes = world.outlineAt(...cell);
      if (boxes) {
        let best = null;
        for (const [x0, y0, z0, x1, y1, z1] of boxes) {
          box.min.set(cell[0] + x0, cell[1] + y0, cell[2] + z0); box.max.set(cell[0] + x1, cell[1] + y1, cell[2] + z1);
          if (!ray.ray.intersectBox(box, point)) continue;
          const far = point.distanceTo(origin);
          if (far <= reach && (!best || far < best.distance)) best = { distance: far, point: point.clone(), box: box.clone() };
        }
        if (best) {
          const inside = [best.point.x, best.point.y, best.point.z], normal = [0, 0, 0];
          const sides = [0, 1, 2].flatMap((i) => [[i, -1, Math.abs(inside[i] - best.box.min.getComponent(i))], [i, 1, Math.abs(inside[i] - best.box.max.getComponent(i))]]);
          const [axis, sign] = sides.reduce((a, b) => (b[2] < a[2] ? b : a));
          normal[axis] = sign;
          return { x: cell[0], y: cell[1], z: cell[2], name: world.nameAt(...cell), distance: best.distance, point: best.point, normal, boxes };
        }
      }
      const axis = next[0] < next[1] ? (next[0] < next[2] ? 0 : 2) : next[1] < next[2] ? 1 : 2;
      distance = next[axis];
      next[axis] += delta[axis];
      cell[axis] += step[axis];
    }
    return null;
  }

  // What is under a place on the screen (-1..1, the crosshair by default): { block } and, if it can be used, { target }.
  function hit(screen) {
    aim(screen);
    const far = touch ? TOUCH_REACH : REACH;
    const block = blockAlong(ray.ray.origin, ray.ray.direction, Math.max(far, farthest));
    // A creature can be touched through a flower or a tuft of grass in front of it, not through what has a use of its own.
    const use = block && usableAt(block);
    const thin = block && !world.solidAt(block.x, block.y, block.z) && !use;
    const wall = block ? block.distance + (thin ? 1.2 : 0.05) : Infinity;
    let best = null;
    for (const target of targets) {
      if (target.object && !visible(target.object)) continue;
      if (target.object) target.object.getWorldPosition(at); else at.set(...target.at);
      const [w, h, d] = target.size, [ox, oy, oz] = target.offset;
      box.min.set(at.x + ox - w / 2, at.y + oy - h / 2, at.z + oz - d / 2); box.max.set(at.x + ox + w / 2, at.y + oy + h / 2, at.z + oz + d / 2);
      if (!ray.ray.intersectBox(box, point)) continue;
      const distance = point.distanceTo(ray.ray.origin);
      if (distance <= Math.max(target.reach, touch ? TOUCH_REACH : 0) && distance <= wall && (!best || distance < best.distance)) best = { target, distance, point: point.clone() };
    }
    if (best) return { ...best, block: null };
    return { block, target: use && block.distance <= Math.max(use.reach, touch ? TOUCH_REACH : 0) ? use : null, distance: block?.distance, point: block?.point };
  }
  // The ray of a place on the screen. The crosshair is where the eyes look; a place that is tapped or clicked is seen in
  // the picture, which may be drawn from behind the player: then the ray starts where it passes the eyes, so that reach
  // counts from them and nothing behind the player is in the way.
  function aim(screen) {
    const lens = screen ? sight() : camera;
    ray.setFromCamera(screen ?? MIDDLE, lens);
    if (lens !== camera) ray.ray.origin.addScaledVector(ray.ray.direction, Math.max(0, eye.copy(camera.position).sub(ray.ray.origin).dot(ray.ray.direction)));
    return ray.ray;
  }
  // A point far along that ray, or on the first block it meets: what a thing thrown from the eyes should fly to.
  function toward(screen, out = new THREE.Vector3()) {
    const { origin, direction } = aim(screen), block = blockAlong(origin, direction, 40);
    return block ? out.copy(block.point) : out.copy(origin).addScaledVector(direction, 40);
  }
  function visible(object) { for (let o = object; o; o = o.parent) if (!o.visible) return false; return true; }

  // Draws the outline around a block that `hit` has found, or hides it.
  function showOutline(block, reach = REACH) {
    if (!block || block.distance > Math.max(reach, REACH)) { outline.visible = false; return; }
    const name = `${key(block.x, block.y, block.z)} ${block.name}`;
    if (name !== outlined) {
      outlined = name;
      const points = [];
      for (const [x0, y0, z0, x1, y1, z1] of block.boxes) {
        const e = 0.002, c = [[x0 - e, x1 + e], [y0 - e, y1 + e], [z0 - e, z1 + e]];
        for (let axis = 0; axis < 3; axis += 1) {
          for (let k = 0; k < 4; k += 1) {
            for (const end of [0, 1]) {
              const pick = [0, 0, 0]; pick[axis] = end; pick[(axis + 1) % 3] = k & 1; pick[(axis + 2) % 3] = k >> 1;
              points.push(c[0][pick[0]], c[1][pick[1]], c[2][pick[2]]);
            }
          }
        }
      }
      outline.geometry.dispose();
      outline.geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
      outline.position.set(block.x, block.y, block.z);
    }
    outline.visible = true;
  }

  return { addTarget, addBlock, addKind, aim, toward, blockAlong(origin, direction, reach) { ray.set(origin, direction); return blockAlong(origin, direction, reach); }, hit, showOutline, outline };
}
