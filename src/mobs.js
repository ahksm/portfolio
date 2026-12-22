// Legs and heads for the creatures of entities.js: where one can stand, how to get there,
// walking, hopping, turning and looking. What a creature wants is decided in src/features/.
import * as THREE from "three";
import { facing } from "./entities.js";

export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const approach = (from = 0, to, step) => (from < to ? Math.min(to, from + step) : Math.max(to, from - step));
export const between = (a, b) => a + Math.random() * (b - a);
export const oneOf = (list) => list[Math.floor(Math.random() * list.length)];

// Never stood in or on; a lucky block is for the visitor to break, not a seat, and a red bench is a seat for the visitor.
const AVOID = /^(water|lava|fire|soul_fire|campfire|soul_campfire|magma_block|cactus|cobweb|sweet_berry_bush|powder_snow|bubble_column.*|lucky_block|ny_bench_(left|mid|right))$/;
// Things that stand around: nobody walks through a present or a flower pot.
const CLUTTER = /^(gift|cup|fish|bowl|screen|board|potted_|flower_pot|decorated_pot|icicle|end_rod|.*(candle|lantern|_head|_skull|torch|_banner|_cake|^cake|_chain|coral|amethyst_cluster|dripstone)$)/;
const FLAT = /(_carpet$|^cushion)/; // what one stands on although it is not solid
const DROP = 3; // blocks a creature jumps down, as in the game
// Where nobody lies down: one walks, climbs or opens there.
const BUSY = /(_stairs|^ladder|_door|_gate|_trapdoor|rail|^scaffolding|_pressure_plate)$/;
const DOOR = /(_door|_gate|^wa_shoji.*|^shoji_.*|noren.*|^onsen_noren_.*)$/;
const ICE = /^(ice|packed_ice|blue_ice)$/; // a rink is for skating, not for lying on
const SPACE = 1.4; // blocks a creature keeps between its body and another's when it chooses where to go

export function createMobs(game) {
  const { world, player, entities } = game;

  // ---------- Where one can stand ----------

  const topOf = (boxes) => { let top = -Infinity; for (const b of boxes) top = Math.max(top, b[4]); return top; };
  // Height of the feet in a cell, or null if nobody can stand there. tall: blocks of room above the feet cell.
  function standAt(x, y, z, tall = 1) {
    const name = world.nameAt(x, y, z);
    if (name && (AVOID.test(name) || CLUTTER.test(name))) return null;
    const seat = game.sit?.at; // the visitor sits there (src/features/sit.js): nobody walks or sits through them
    if (seat && x === seat[0] && z === seat[2] && y >= seat[1] && y <= seat[1] + 1) return null;
    let feet;
    if (world.solidAt(x, y, z)) {
      const boxes = world.boxesAt(x, y, z), top = boxes ? topOf(boxes) : 0.5;
      if (top > 0.05) return null; // slabs are low enough, the rest belongs to the cell above
      feet = y + top + (top < 0.05 && /^cushion.*_low$/.test(world.nameAt(x, y + 1, z) ?? "") ? 0.14 : 0); // on a raised floor the cushion is in the next cell
    } else {
      if (!world.solidAt(x, y - 1, z) || AVOID.test(world.nameAt(x, y - 1, z))) return null;
      const boxes = world.boxesAt(x, y - 1, z), top = boxes ? topOf(boxes) : 0.5;
      if (top > 0.55 || top <= 0.05) return null; // a fence, or a slab whose feet cell is the one below
      feet = y - 1 + top;
      if (name === "snow") feet = Math.max(feet, y + topOf(world.outlineAt(x, y, z)) - 0.125); // the first layer of snow gives way
      else if (name && FLAT.test(name)) feet = Math.max(feet, y + topOf(world.outlineAt(x, y, z)) - (/^cushion/.test(name) ? 0.06 : 0));
    }
    for (let h = 1; h <= tall; h += 1) if (world.solidAt(x, y + h, z)) return null;
    return feet;
  }
  // The floor nearest to a height in one column, at most `reach` blocks away.
  function floorNear(x, y, z, reach = 2, tall = 1) {
    const cx = Math.round(x), cz = Math.round(z), cy = Math.round(y + 0.3);
    for (let d = 0; d <= reach; d += 1) for (const s of d ? [-d, d] : [0]) {
      const feet = standAt(cx, cy + s, cz, tall);
      if (feet !== null) return [cx, feet, cz];
    }
    return null;
  }
  // The free place nearest to a point, for creatures whose place has moved.
  function nearest([x, y, z], reach = 4) {
    for (let r = 0; r <= reach; r += 1) {
      let best = null;
      for (let dx = -r; dx <= r; dx += 1) for (let dz = -r; dz <= r; dz += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const found = floorNear(x + dx, y, z + dz);
        if (found && (!best || Math.hypot(found[0] - x, found[1] - y, found[2] - z) < Math.hypot(best[0] - x, best[1] - y, best[2] - z))) best = found;
      }
      if (best) return best;
    }
    return null;
  }

  // ---------- Keeping out of the way ----------

  const living = new Set(); // every creature on its feet: animals, cats, villagers
  const girth = (mob) => mob.body.type.box[0] * mob.body.size;
  let arrivals = 0; // who came to a place last
  // The creature at a place or walking there, if any is within `room` blocks of the edge of a body as wide as self.
  function taken(x, y, z, self = null, room = SPACE) {
    let found = null, best = Infinity;
    for (const mob of living) {
      if (mob === self) continue;
      const reach = (girth(mob) + (self ? girth(self) : 0.6)) / 2 + room;
      for (const p of mob.goal ? [mob.pos, mob.goal] : [mob.pos]) {
        const d = Math.hypot(p.x - x, p.z - z);
        if (Math.abs(p.y - y) < 2 && d < reach && d < best) { best = d; found = mob; }
      }
    }
    return found;
  }
  // Someone who stands in one place and is not a creature of this file (the owner, src/features/owner.js): the others keep
  // off them as off a creature that never moves, rather than sit inside them.
  const stand = (body) => living.add({ body, pos: body.pos, goal: null, path: null, roam: 0, stays: true, since: 0 });
  // Blocks from a place to the nearest other creature, where it is or where it is going (a height counts half as much
  // again), at most 9: of two free places a creature prefers the one with more room around it.
  function space(x, y, z, self = null) {
    let best = 9;
    for (const mob of living) {
      if (mob === self) continue;
      for (const p of mob.goal ? [mob.pos, mob.goal] : [mob.pos]) if (Math.abs(p.y - y) < 4) best = Math.min(best, Math.hypot(p.x - x, (p.y - y) * 1.5, p.z - z));
    }
    return best;
  }
  // How good a place is to stay a while: 0 on stairs, a ladder, rails or ice, in a doorway or beside a door, in a gap one has to
  // pass through; little in a narrow street; best with room around and a wall or a bush at the back. The ways people take
  // keep to the middle of streets and squares (work/check-props.mjs), so a creature by the edge is out of their way.
  function restful(x, feet, z, tall = 1) {
    const y = Math.ceil(feet - 0.02);
    if (BUSY.test(world.nameAt(x, y, z) ?? "") || BUSY.test(world.nameAt(x, y - 1, z) ?? "") || ICE.test(world.nameAt(x, y - 1, z) ?? "")) return 0;
    const open = (dx, dz) => floorNear(x + dx, feet, z + dz, 1, tall) !== null;
    if ((!open(1, 0) && !open(-1, 0)) || (!open(0, 1) && !open(0, -1))) return 0;
    for (const [dx, dz] of SIDES) if (DOOR.test(world.nameAt(x + dx, y, z + dz) ?? "") || DOOR.test(world.nameAt(x + dx, y + 1, z + dz) ?? "")) return 0;
    let room = 0, back = 0;
    for (let dx = -2; dx <= 2; dx += 1) for (let dz = -2; dz <= 2; dz += 1) {
      if (!dx && !dz) continue;
      if (open(dx, dz)) room += 1; else if (Math.abs(dx) < 2 && Math.abs(dz) < 2) back += 1;
    }
    return room < 10 ? 0.3 : back ? 1 + Math.min(back, 3) * 0.5 : 0.6; // nothing at its back: the open middle, where people cross
  }

  // ---------- The way there: A* over the cells ----------

  const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  // Cells from one place to another, or null. near: how close is close enough; inside(x, z): where it may go;
  // busy: cells ("x,z") where somebody sits, gone round when there is room.
  function findPath(from, to, { tall = 1, near = 0.5, limit = 420, inside = null, busy = null } = {}) {
    const start = floorNear(from.x, from.y, from.z, 2, tall);
    if (!start) return null;
    const id = (x, y, z) => `${x},${y},${z}`;
    const far = (x, y, z) => Math.hypot(x - to.x, (y - to.y) * 1.5, z - to.z);
    const cell = (feet) => Math.ceil(feet - 0.02); // the cell the feet are in
    const first = { x: start[0], y: cell(start[1]), z: start[2], feet: start[1], cost: 0, back: null, closed: false };
    first.guess = far(first.x, first.feet, first.z);
    const nodes = new Map([[id(first.x, first.y, first.z), first]]), open = [first];
    let best = first;
    for (let steps = 0; open.length && steps < limit; steps += 1) {
      let k = 0;
      for (let i = 1; i < open.length; i += 1) if (open[i].cost + open[i].guess < open[k].cost + open[k].guess) k = i;
      const node = open.splice(k, 1)[0];
      node.closed = true;
      if (node.guess < best.guess) best = node;
      if (node.guess <= near) { best = node; break; }
      for (const [dx, dz] of SIDES) {
        const x = node.x + dx, z = node.z + dz;
        if (inside && !inside(x, z)) continue;
        let found = null;
        const bump = !world.solidAt(node.x, node.y + tall + 1, node.z); // room to jump
        for (const dy of dx && dz ? [0] : [0, 1, -1, -2, -3]) {
          if (dy > 0 && !bump) continue;
          if (dy < 0 && world.solidAt(x, node.y, z) && topOf(world.boxesAt(x, node.y, z) ?? [[0, 0, 0, 0, 0.5]]) > 0.05) break; // a wall
          if (dy < 0 && world.solidAt(x, node.y + dy + 1, z)) break;
          const feet = standAt(x, node.y + dy, z, tall + (dy < 0 ? -dy : 0));
          if (feet !== null) { if (feet - node.feet < 1.1 && node.feet - feet < DROP + 0.1) found = [node.y + dy, feet]; break; }
        }
        if (!found) continue;
        if (dx && dz && (standAt(x, node.y, node.z, tall) === null || standAt(node.x, node.y, z, tall) === null)) continue; // no cutting corners
        const key = id(x, found[0], z), cost = node.cost + Math.hypot(dx, dz) + Math.abs(found[1] - node.feet) * 0.8 + (busy?.has(`${x},${z}`) ? 4 : 0), known = nodes.get(key);
        if (known && (known.closed || known.cost <= cost)) continue;
        const next = known ?? { x, y: found[0], z, feet: found[1], closed: false, guess: far(x, found[1], z) };
        next.cost = cost; next.back = node;
        if (!known) { nodes.set(key, next); open.push(next); }
      }
    }
    if (best === first) return best.guess <= near ? [] : null;
    const path = [];
    for (let n = best; n.back; n = n.back) path.unshift({ x: n.x, y: n.feet, z: n.z });
    return path;
  }

  const sound = (name, { x, y, z }, options) => game.audio.play?.(name, { at: [x, y, z], ...options });

  // ---------- A creature on its feet ----------

  const eye = new THREE.Vector3(), ahead = new THREE.Vector3();
  // Whether the visitor looks at a place, give or take.
  function looking({ x, y, z }, up) {
    eye.set(x, y + up, z).sub(game.camera.position);
    const far = eye.length();
    return far < 8 && Math.acos(clamp(eye.dot(game.camera.getWorldDirection(ahead)) / far, -1, 1)) < 0.08 + 0.45 / far;
  }
  class Mob {
    // options: those of entities.add, plus roam (radius around feet).
    constructor(kind, options = {}) {
      const free = options.fixed ? null : nearest(options.feet);
      this.body = entities.add(kind, { ...options, feet: free ?? options.feet });
      this.lost = !options.fixed && !free; // nothing to stand on
      this.home = this.body.pos.clone();
      this.roam = options.roam ?? 3;
      this.kind = kind;
      this.pace = this.body.type.pace;
      this.base = this.body.pos.y; // of the feet without the jump of the moment
      this.lift = 0;
      this.path = null;
      this.leg = null; // the step it is making: { from, to, way, length }
      this.speed = 0; // blocks per second, what it really does
      this.wantYaw = this.body.yaw;
      this.gaze = null; // a Vector3 it looks at
      this.hopping = options.hopping ?? /^rabbit/.test(kind);
      this.hopRest = 0;
      this.tall = this.body.type.box[1] > 1 ? 1 : 0;
      this.want = {}; // what it wants to be doing, see pose()
      this.goal = null; // where its way ends
      this.since = 0; // when it came to where it stands, see crowded()
      this.stays = Boolean(options.fixed) || !this.roam; // never makes room for others
      living.add(this);
    }
    // What it does from now on, e.g. pose({ sit: 1 }); the body gets there softly.
    pose(want) { this.want = want; }
    say(name, options) { sound(name, this.pos, options); }
    /**
     * Makes it answer to clicks. label(), use(hit) as in interact.js; tag: a name over it, { en, ru }.
     * shy: the name shows only while one looks at the creature, as with the named animals of the game.
     */
    touchable({ label, use, tag, range = 6, reach = 5, size, shy = false }) {
      const [w, h] = size ?? this.body.type.box, k = this.body.size;
      this.untouch = game.interact.addTarget({ object: this.body.object, size: [w * k + 0.15, h * k + 0.1, w * k + 0.15], offset: [0, h * k / 2, 0], reach, label, use });
      if (!tag) return;
      this.sign = new THREE.Object3D();
      this.body.object.add(this.sign);
      this.shy = shy;
      this.tag = game.reader.addTag(this.sign, h * k + 0.45, tag, { range });
    }
    get pos() { return this.body.pos; }
    get is() { return this.body.is; }
    get moving() { return Boolean(this.path); }
    distanceTo({ x, y, z }) { return Math.hypot(this.pos.x - x, this.pos.y - y, this.pos.z - z); }

    // Sets off; false if there is no way. options: run (factor of the pace), near, free: leaves its circle,
    // whole: only a way that gets there (otherwise it goes as near as it can).
    go(to, { run = 1, near = 0.6, free = false, limit, whole = false } = {}) {
      const inside = this.within(free);
      // Round those that sit or lie on the way, rather than through them.
      const busy = new Set();
      for (const mob of living) if (mob !== this && !mob.path && Math.abs(mob.pos.x - this.pos.x) < 24 && Math.abs(mob.pos.z - this.pos.z) < 24) busy.add(`${Math.round(mob.pos.x)},${Math.round(mob.pos.z)}`);
      const path = findPath({ x: this.pos.x, y: this.base, z: this.pos.z }, to, { tall: this.tall, near, inside, limit, busy });
      if (!path?.length) return false;
      const end = path.at(-1);
      if (whole && (Math.hypot(end.x - to.x, end.z - to.z) > near + 0.75 || Math.abs(end.y - to.y) > 1.2)) return false;
      this.path = path;
      this.goal = end;
      this.leg = null;
      this.run = run;
      return true;
    }
    stop() { this.path = null; this.leg = null; this.goal = null; }
    // The cells it may walk on, as (x, z) => true: its circle, or anywhere when free. A bear is wider than its cell: no
    // walls beside it.
    within(free = false) {
      const { x, z } = this.home, y = Math.round(this.base) + 1;
      const room = (a, b) => this.body.type.box[0] < 1.2 || [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([i, j]) => !world.solidAt(a + i, y, b + j));
      return (a, b) => (free || Math.hypot(a - x, b - z) <= this.roam + 0.5) && room(a, b);
    }
    // Whether it can walk from a place ({ x, y, z } of the feet) to the very cell of its home, inside its circle unless free.
    homeFrom(from, free = false) {
      const { home } = this, back = findPath(from, home, { tall: this.tall, near: 0.8, limit: 420, inside: this.within(free) });
      const end = back?.at(-1);
      return Boolean(back) && (!end || Math.hypot(end.x - home.x, (end.y - home.y) * 1.5, end.z - home.z) <= 0.8);
    }
    // To a place in its circle that nobody else has taken, by preference one to stay at (restful); with the chance `outing`
    // farther, and straight home when it is outside its circle. Only a way that gets there whole: a creature that cannot
    // reach a place does not walk up to the nearest wall and stand there.
    stroll({ outing = 0, ...options } = {}) {
      const { home, roam, pos, away } = this, far = !away && Math.random() < outing;
      const found = [];
      for (let i = 0; i < 12 && found.length < 5; i += 1) {
        const a = Math.random() * Math.PI * 2, r = away ? Math.random() * roam * 0.6 : far ? between(roam + 2, roam * 2 + 5) : Math.sqrt(Math.random()) * roam;
        const place = floorNear(home.x + Math.cos(a) * r, home.y, home.z + Math.sin(a) * r, far ? 3 : 2, this.tall);
        if (!place || Math.hypot(place[0] - pos.x, place[2] - pos.z) < 1 || taken(...place, this)) continue;
        if (far && [...living].some((mob) => mob !== this && mob.roam && Math.hypot(mob.home.x - place[0], mob.home.z - place[2]) < mob.roam + 2)) continue; // not into another one's circle
        found.push({ place, score: restful(...place, this.tall) * 2 + Math.min(space(...place, this), 5) * 0.4 + Math.random() });
      }
      found.sort((a, b) => b.score - a.score);
      for (const { place: [x, y, z] } of found.slice(0, 3)) {
        if (!this.go({ x, y, z }, { ...options, free: away || far || options.free, whole: true })) continue;
        if (away || this.wayBack(far)) return true;
        this.stop();
      }
      return false;
    }
    // Whether it can come home from where its way ends: one jumps down three blocks, but up only one. The way home has to
    // keep to its circle, as every walk of its own does, unless the walk is a longer one (free): a hollow in the circle
    // whose only way out lies outside it would keep the creature for good (stroll goes only inside).
    wayBack(free = false) {
      let y = this.base;
      if (this.path.every((p) => { const ok = y - p.y < 1.1; y = p.y; return ok; })) return true;
      return this.homeFrom(this.goal, free);
    }
    // Whether it is shut in where it stands: off its home cell with no way back inside its circle, after it stepped aside,
    // fled or pounced into a hollow. Asked now and then from what it decides next; a creature shut in counts as away, so
    // homeward() takes it out the long way round, or puts it home while nobody looks.
    cornered() {
      const now = this.body.age / 20, { home, pos } = this;
      if (now - (this.checked ?? -Infinity) < (this.stranded ? 1 : 8)) return this.stranded;
      this.checked = now;
      this.stranded = Math.hypot(pos.x - home.x, (this.base - home.y) * 1.5, pos.z - home.z) > 0.8 && !this.homeFrom({ x: pos.x, y: this.base, z: pos.z });
      return this.stranded;
    }
    // Out of its circle (after a longer walk, a flight, a fall) or shut in, where it does not settle.
    get away() { return Boolean(this.stranded) || Math.hypot(this.pos.x - this.home.x, this.pos.z - this.home.z) > this.roam + 1 || Math.abs(this.base - this.home.y) > 2.6; }
    // Back into its circle. With no way back it is put home while nobody looks, rather than left at a wall for ever.
    // true if it set off.
    homeward(options) {
      if (this.stroll(options)) { this.strayed = 0; return true; }
      this.strayed = (this.strayed ?? 0) + 1;
      const back = this.strayed > 3 && !this.body.seen && nearest([this.home.x, this.home.y, this.home.z], 2);
      if (back) { this.place(...back); this.strayed = 0; }
      return false;
    }
    // Another creature it stands on, if any; of two, the one that came last makes room.
    crowded() {
      for (const mob of living) {
        if (mob === this || mob.path) continue;
        const first = mob.stays || mob.since < this.since || (mob.since === this.since && mob.body.age > this.body.age);
        if (first && Math.abs(mob.pos.y - this.pos.y) < 1.5 && Math.hypot(mob.pos.x - this.pos.x, mob.pos.z - this.pos.z) < (girth(mob) + girth(this)) / 2 + 0.4) return mob;
      }
      return null;
    }
    // A step or two away from a point (a creature, the visitor) to a free place, one to stay at if there is one.
    // straight: keeps close to the direction away from it, as off the line the visitor walks along.
    stepAside(from, { straight = false, ...options } = {}) {
      const a = Math.atan2(this.pos.z - from.z, this.pos.x - from.x), found = [];
      for (const turn of straight ? [0, 0.4, -0.4, 0.8, -0.8] : [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2]) for (const r of [2, 3]) {
        const place = floorNear(this.pos.x + Math.cos(a + turn) * r, this.base, this.pos.z + Math.sin(a + turn) * r, 1, this.tall);
        if (place && !taken(...place, this, 0.5)) found.push({ place, score: restful(...place, this.tall) - Math.abs(turn) * (straight ? 2 : 0.3) });
      }
      found.sort((a, b) => b.score - a.score);
      for (const { place: [x, y, z] } of found.slice(0, 4)) {
        if (!this.go({ x, y, z }, { near: 0.3, free: true, whole: true, limit: 80, ...options })) continue;
        if (this.wayBack(this.away)) return true; // not down into a hollow
        this.stop();
      }
      return false;
    }
    // Looked at every second or so: steps aside from a creature that stands on it, from the visitor who walks into it, or
    // from the line the visitor comes along. true if it goes.
    makeRoom(delta) {
      this.roomIn = (this.roomIn ?? Math.random()) - delta;
      if (this.path || this.stays || this.roomIn > 0) return false;
      const v = visitor.pos, { pos } = this, half = girth(this) / 2, dx = pos.x - v.x, dz = pos.z - v.z, near = Math.hypot(dx, dz);
      this.roomIn = near < 8 ? between(0.15, 0.3) : between(0.4, 0.8);
      if (!visitor.away && !player.sneaking && !player.flying && !player.vehicle && Math.abs(v.y - this.base) < 1.2) {
        const [hx, hz] = visitor.heading, ahead = dx * hx + dz * hz, side = dx * hz - dz * hx;
        if (near < half + 0.6) return this.stepAside(v, { run: 1.5 });
        // Off to its own side of the line the visitor walks along, unless the visitor is coming to it (looks at it).
        if (visitor.speed > 1.5 && ahead > 0 && ahead < 4.5 && Math.abs(side) < half + 0.6 && !looking(pos, this.body.type.box[1] * 0.5)) {
          return this.stepAside(side >= 0 ? { x: pos.x - hz, z: pos.z + hx } : { x: pos.x + hz, z: pos.z - hx }, { straight: true, run: 1.5 });
        }
      }
      const other = this.crowded();
      return Boolean(other) && this.stepAside(other.pos);
    }
    // Runs from something: to a place it can get to, and only when there is none as far as it can (into a corner).
    flee(from, options = {}) {
      const a = Math.atan2(this.pos.z - from.z, this.pos.x - from.x), places = [];
      for (const turn of [0, 0.6, -0.6, 1.2, -1.2, 2]) for (const r of [5, 3]) {
        const place = floorNear(this.pos.x + Math.cos(a + turn) * r, this.base, this.pos.z + Math.sin(a + turn) * r, 2, this.tall);
        if (place) places.push(place);
      }
      for (const whole of [true, false]) for (const [x, y, z] of places) if (this.go({ x, y, z }, { run: 2, near: 1, whole, limit: 200, ...options })) return true;
      return false;
    }
    place(x, y, z) {
      this.stop();
      this.since = ++arrivals;
      this.pos.set(x, y, z);
      this.base = y;
      this.lift = 0;
      this.body.lit = false;
    }
    faceTo({ x, z }) { if (Math.hypot(x - this.pos.x, z - this.pos.z) > 0.05) this.wantYaw = Math.atan2(this.pos.x - x, this.pos.z - z); }

    // Moves by the time that has passed. Call it once per frame from think().
    step(delta) {
      const { body } = this, { pos } = body;
      let moved = 0;
      if (this.hopping) this.hop(delta);
      let budget = this.path ? this.pace * this.run * delta * (this.hopping ? (body.hop > 0 ? 2.1 : 0) : 1) : 0;
      while (budget > 0 && this.path) {
        if (!this.leg) {
          const to = this.path.shift();
          if (!to) { this.path = null; break; }
          const from = { x: pos.x, y: this.base, z: pos.z };
          this.leg = { from, to, way: 0, length: Math.hypot(to.x - from.x, to.z - from.z) };
        }
        const { from, to, length } = this.leg;
        const step = Math.min(budget, length - this.leg.way);
        this.leg.way += step; budget -= step; moved += step;
        const k = length ? this.leg.way / length : 1, up = to.y - from.y;
        pos.x = from.x + (to.x - from.x) * k; pos.z = from.z + (to.z - from.z) * k;
        // Up in a small jump that is over the edge before the body is; down only past the edge.
        if (up > 0.3) this.base = from.y + up * Math.min(1, 1 - (1 - Math.min(1, k / 0.38)) ** 2) + Math.max(0, Math.sin(Math.min(1, k) * Math.PI)) * 0.18;
        else if (up < -0.3) this.base = k < 0.55 ? from.y : from.y + up * ((k - 0.55) / 0.45) ** 2;
        else this.base = from.y + up * k;
        if (length > 0.05) this.wantYaw = Math.atan2(from.x - to.x, from.z - to.z);
        if (this.leg.way >= length - 1e-4) { this.leg = null; this.base = to.y; if (!this.path.length) { this.path = null; this.goal = null; this.since = ++arrivals; } }
      }
      pos.y = this.base + this.lift;
      if (this.shy) this.sign.visible = looking(pos, this.body.type.box[1] * 0.5);
      for (const key in this.want) if (!(key in this.is)) this.is[key] = 0;
      for (const key in this.is) this.is[key] = approach(this.is[key], this.want[key] ?? 0, delta * (key === "swing" ? 99 : 4.5));
      this.speed = delta ? moved / delta : 0;
      // The game's swing of the legs: wider with the speed, along with the way.
      const ticks = delta * 20, want = Math.min(1, (delta ? moved / ticks : 0) * 4);
      body.walk.speed += (want - body.walk.speed) * (1 - 0.6 ** ticks);
      body.walk.at += body.walk.speed * ticks * (body.type.size && body.type.size < 0.7 ? 1.6 : 1);
      const off = wrap(this.wantYaw - body.yaw);
      body.yaw += off * Math.min(1, delta * (this.path ? 10 : 5));
      this.watch(delta);
    }
    // Rabbits do not walk: every step is a jump with a short rest.
    hop(delta) {
      const { body } = this;
      if (body.hop > 0) {
        body.hop += delta / 0.36;
        this.lift = Math.max(0, Math.sin(Math.min(1, body.hop) * Math.PI)) * 0.3;
        if (body.hop >= 1) { body.hop = 0; this.lift = 0; this.hopRest = (this.run ?? 1) > 1.3 ? 0.03 : 0.16; }
      } else { this.hopRest -= delta; if (this.path && this.hopRest <= 0) body.hop = 0.001; }
    }
    // The head turns towards this.gaze, as far as a neck can; without it, straight ahead.
    watch(delta) {
      const { body } = this, { look } = body;
      let yaw = 0, pitch = 0;
      if (this.gaze) {
        eye.copy(this.gaze).sub(body.pos);
        yaw = -wrap(Math.atan2(-eye.x, -eye.z) - body.yaw);
        pitch = -Math.atan2(eye.y - (body.type.eyes ?? 0.4) * body.size, Math.max(0.3, Math.hypot(eye.x, eye.z)));
        if (Math.abs(yaw) > 1.9) yaw = pitch = 0; // behind its back
      } else { yaw = this.glance?.yaw ?? 0; pitch = this.glance?.pitch ?? 0; }
      const k = Math.min(1, delta * 8);
      look.yaw += (clamp(yaw, -1.3, 1.3) - look.yaw) * k;
      look.pitch += (clamp(pitch, -0.7, 0.7) - look.pitch) * k;
    }
    // Looks around on its own, as idle creatures do.
    idle(delta) {
      this.glanceLeft = (this.glanceLeft ?? 0) - delta;
      if (this.glanceLeft > 0) return;
      this.glanceLeft = between(1, 4);
      this.glance = Math.random() < 0.4 ? { yaw: 0, pitch: 0 } : { yaw: between(-0.9, 0.9), pitch: between(-0.25, 0.3) };
    }
    remove() { living.delete(this); this.untouch?.(); this.tag?.remove(); this.body.remove(); }
  }

  // ---------- The visitor, as the creatures see them ----------

  const visitor = { pos: player.pos, eyes: new THREE.Vector3(), speed: 0, heading: [0, 1], calm: true, away: true };
  const last = new THREE.Vector3().copy(player.pos);
  let fast = 0;
  game.onFrame((delta) => {
    const moved = last.distanceTo(player.pos), dx = player.pos.x - last.x, dz = player.pos.z - last.z, flat = Math.hypot(dx, dz);
    if (flat > 0.002 && moved < 3) visitor.heading = [dx / flat, dz / flat];
    last.copy(player.pos);
    visitor.away = game.gui.atTitle;
    const speed = moved > 3 || !delta ? 0 : moved / delta; // farther than that was a teleport
    visitor.speed += (speed - visitor.speed) * Math.min(1, delta * 6);
    visitor.eyes.copy(player.pos).y += player.sneaking ? 1.5 : 1.62;
    fast = visitor.speed > 5 ? 1.2 : fast - delta;
    visitor.calm = player.sneaking || fast <= 0; // nobody trusts someone who comes running
  });

  return { Mob, standAt, floorNear, nearest, findPath, taken, space, restful, stand, visitor, facing, sound };
}
