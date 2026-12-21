// The way on foot to a place, for whoever guides the visitor: every cell one can stand, climb or swim in and how
// to get from one to the next, found once by spreading from where the visitor is. From any cell of it the shortest
// way to a place can be asked for.
//
//   const way = createWay(world);
//   way.grow(from, ms)      spreads for so many milliseconds; true when there is nothing left to find
//   way.to([x, y, z])       a map of the ways there: { from(pos) -> [{ x, y, z }, ...] or null }, or null if nothing leads there
const CLIMB = /^(ladder|vine|scaffolding)$/;
const WET = /^(water|bubble_column_up|bubble_column_down)$/;
const BURNS = /^(lava|fire|soul_fire|campfire|soul_campfire|magma_block|cactus|sweet_berry_bush|powder_snow)$/;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const FALL = 4; // blocks the visitor steps down without thinking about it

export function createWay(world) {
  const nodes = new Map(); // "x,y,z" -> { x, y, z, feet, out: [[node, cost], ...], in: [...], cost, next }
  const queue = [];
  const key = (x, y, z) => `${x},${y},${z}`;
  const medium = (x, y, z) => { const name = world.nameAt(x, y, z) ?? ""; return WET.test(name) || CLIMB.test(name) ? name : null; };
  const falls = (x, y, z) => world.propsAt?.(x, y, z)?.level === "8";
  const FULL = [[-0.5, -0.5, -0.5, 0.5, 0.5, 0.5]];
  // The boxes of a block that are in the way at a point of its cell: an open door only at its side.
  const boxes = (x, y, z, px = 0, pz = 0, wide = 0.28) => (world.solidAt(x, y, z) ? (world.boxesAt(x, y, z) ?? FULL).filter((b) => b[0] < px + wide && b[3] > px - wide && b[2] < pz + wide && b[5] > pz - wide) : []);
  const solid = (x, y, z) => boxes(x, y, z).length > 0;
  const shut = (x, y, z, dx, dz) => boxes(x, y, z, dx * 0.42, dz * 0.42, 0.05).some((b) => b[4] > 0.1 && b[4] - b[1] > 0.3) && !solid(x, y, z); // a thin wall on that side
  const top = (list) => { let t = -Infinity; for (const b of list) t = Math.max(t, b[4]); return t; };
  // The height of the feet in a cell, or null.
  function standAt(x, y, z) {
    if (BURNS.test(world.nameAt(x, y, z) ?? "")) return null;
    let feet;
    const here = boxes(x, y, z);
    if (here.length) { if (top(here) > 0.05) return null; feet = y + top(here); } // slabs are low enough, the rest belongs to the cell above
    else {
      const below = boxes(x, y - 1, z), t = top(below);
      if (!below.length || t > 0.55 || t <= 0.05 || BURNS.test(world.nameAt(x, y - 1, z) ?? "")) return null; // a fence, or a slab whose feet cell is the one below
      feet = y - 1 + t;
    }
    return solid(x, y + 1, z) ? null : feet;
  }

  // The place in a cell, or null: on its floor, on a ladder or in the water.
  function node(x, y, z) {
    const id = key(x, y, z);
    if (nodes.has(id)) return nodes.get(id);
    const name = medium(x, y, z), room = !solid(x, y + 1, z);
    let feet = name ? null : standAt(x, y, z);
    if (feet === null && name && room) feet = y - 0.5;
    const found = feet === null ? null : { x, y, z, feet, name, out: [], in: [], cost: Infinity, next: null };
    nodes.set(id, found);
    if (found) queue.push(found);
    return found;
  }
  const link = (a, b, cost) => { a.out.push([b, cost]); b.in.push([a, cost]); };

  function spread(a) {
    const { x, y, z, name } = a;
    if (name) {
      const bubbles = name.startsWith("bubble"), ladder = CLIMB.test(name);
      if (name !== "bubble_column_down" && !falls(x, y, z)) { const up = node(x, y + 1, z); if (up) link(a, up, bubbles ? 0.4 : 2); }
      if (name !== "bubble_column_up") { const down = node(x, y - 1, z); if (down) link(a, down, bubbles ? 0.4 : ladder ? 1.5 : 16); } // a visitor floats: nobody is led down to the bottom if there is another way
    }
    for (const [dx, dz] of SIDES) {
      const tx = x + dx, tz = z + dz;
      if (dx && dz && (name || solid(tx, y + 1, z) || solid(x, y + 1, tz) || !node(tx, y, z) || !node(x, y, tz))) continue; // no cutting corners
      if (!dx !== !dz && [0, 1].some((h) => shut(x, y + h, z, dx, dz) || shut(tx, y + h, tz, -dx, -dz))) continue; // a door in between
      for (const dy of dx && dz ? [0] : [0, 1, -1, -2, -3, -4]) {
        if (dy > 0 && (solid(x, y + 2, z) || falls(x, y, z))) continue; // no room to jump, or a fall that takes one down
        if (dy < 0 && (solid(tx, y + dy + 1, tz) || solid(tx, y + 1, tz) || (solid(tx, y, tz) && standAt(tx, y, tz) === null))) break; // a wall
        const b = node(tx, y + dy, tz);
        if (!b) continue;
        const jump = b.feet - a.feet > 0.6 && !/_stairs$/.test(world.nameAt(tx, y + dy - 1, tz) ?? "") ? 2.5 : 0; // rather round by the steps than over a wall
        if (b.feet - a.feet < 1.15 && a.feet - b.feet < FALL + 0.1) link(a, b, Math.hypot(dx, dz) * (name || b.name ? 1.8 : 1) + Math.abs(b.feet - a.feet) * 0.8 + jump);
        break;
      }
    }
  }

  // The node nearest to a point.
  function at({ x, y, z }, reach = 2) {
    let best = null, least = Infinity;
    const cx = Math.round(x), cy = Math.round(y + 0.3), cz = Math.round(z);
    for (let a = -reach; a <= reach; a += 1) for (let b = -reach; b <= reach; b += 1) for (let h = -3; h <= 2; h += 1) {
      const n = nodes.get(key(cx + a, cy + h, cz + b));
      if (!n) continue;
      const far = Math.hypot(n.x - x, (n.feet - y) * 1.3, n.z - z);
      if (far < least) { least = far; best = n; }
    }
    return best;
  }

  return {
    nodes,
    grow(from, ms = Infinity) {
      if (from && !at(from, 1)) for (let h = 1; h >= -3; h -= 1) if (node(Math.round(from.x), Math.round(from.y + 0.3) + h, Math.round(from.z))) break;
      const until = performance.now() + ms;
      while (queue.length) { spread(queue.pop()); if (performance.now() > until) return !queue.length; }
      return true;
    },
    to([x, y, z], reach = 3) {
      const goal = at({ x, y, z }, reach);
      if (!goal) return null;
      const cost = new Map([[goal, 0]]), next = new Map(), done = new Set(), heap = [[0, goal]];
      const push = (item) => { let i = heap.push(item) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
      const pop = () => {
        const top = heap[0], last = heap.pop();
        if (heap.length) { heap[0] = last; for (let i = 0; ;) { let k = 2 * i + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k += 1; if (heap[i][0] <= heap[k][0]) break; [heap[k], heap[i]] = [heap[i], heap[k]]; i = k; } }
        return top[1];
      };
      while (heap.length) {
        const n = pop();
        if (done.has(n)) continue;
        done.add(n);
        for (const [m, c] of n.in) { const sum = cost.get(n) + c; if (sum < (cost.get(m) ?? Infinity)) { cost.set(m, sum); next.set(m, n); push([sum, m]); } }
      }
      return {
        // The cells from a point to the place, at most so many; null if it does not lead there from here.
        from(pos, most = Infinity) {
          const start = at(pos);
          if (!start || !cost.has(start)) return null;
          const path = [];
          for (let n = start; n && path.length < most; n = next.get(n)) path.push({ x: n.x, y: n.feet, z: n.z, climb: Boolean(n.name) });
          return path;
        },
        length(pos) { const start = at(pos); return start ? cost.get(start) ?? Infinity : Infinity; }
      };
    }
  };
}
