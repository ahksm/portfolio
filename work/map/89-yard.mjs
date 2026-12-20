// A small garden of snow on the plaza behind the bridge of the spawn, where until 20.12 a flight went down to the mine
// (88-descent.mjs): a low bamboo fence, a dwarf pine, a stone lantern and two stones under the snow. It takes the place the
// opening took, so the street beside it, its bench and lamps keep their width. It is laid after the ways (89-ways.mjs): a way
// that comes by stops at its fence and does not pave its lawn.
import { chance } from "../map-lib.mjs";

const G = { x: [4, 11], z: [-11, -7], y: 49 };

export default function yard(map) {
  const each = ([x0, x1], [y0, y1], [z0, z1], fn) => { for (let x = x0; x <= x1; x += 1) for (let y = y0; y <= y1; y += 1) for (let z = z0; z <= z1; z += 1) fn(x, y, z); };
  // What a way leaves on its ground, a bank of snow or a kerb, is lifted; anything else here would be in the garden.
  each(G.x, [G.y + 1, G.y + 4], G.z, (x, y, z) => {
    const n = map.name(x, y, z);
    if (!n) return;
    if (y === G.y + 1 && /^snow$|_slab$/.test(n)) { map.set(x, y, z, null); return; }
    throw new Error(`the garden behind the bridge is not free at ${x}, ${y}, ${z}: ${n}`);
  });
  each(G.x, [G.y, G.y], G.z, (x, y, z) => {
    const ew = x === G.x[0] || x === G.x[1], ns = z === G.z[0] || z === G.z[1];
    if (ew || ns) { // the fence on a curb of old stone, where the paving round it stops
      map.set(x, y, z, chance(x, y, z, 12) < 0.3 ? "mossy_stone_bricks" : "stone_bricks");
      map.set(x, y + 1, z, ew && ns ? "ny_fence_post" : `ny_fence[facing=${ns ? "south" : "east"}]`); return;
    }
    // The plaza round it is swept (10-plaza.mjs, the ways), and with it a part of the lawn: its snow is laid here, the same all over.
    map.set(x, y, z, "grass_block"); map.set(x, y + 1, z, `snow[layers=${1 + Math.floor(chance(x, y, z, 11) * 2)}]`);
  });
  map.fill([9, 50, -9], [9, 51, -9], "spruce_log");
  for (const [x, y, z] of [[8, 51, -9], [10, 51, -9], [9, 51, -10], [9, 51, -8], [8, 51, -10], [10, 51, -8], [9, 52, -9], [8, 52, -9], [10, 52, -9], [9, 52, -10], [9, 52, -8], [9, 53, -9]]) map.set(x, y, z, "spruce_leaves[persistent=true]");
  // The lantern stands at the back, towards the pavilion: the street in front has its own lights.
  map.set(6, 50, -8, "andesite_wall"); map.set(6, 51, -8, "toro_head");
  map.set(6, 50, -10, "mossy_cobblestone"); map.set(6, 51, -10, "snow[layers=1]"); map.set(7, 50, -10, "andesite_slab");
}
