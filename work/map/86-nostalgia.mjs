// What everybody who played as a child remembers: small scenes all over the island, each with something that
// answers to a click (src/features/memories.js), and the shrine of a story told at school.
import { MEMORIES as M, SHRINE } from "../../src/places.js";
import { blend, chance } from "../map-lib.mjs";

const SOFT = /^(snow|short_grass|tall_grass|fern|.*_bush|poppy|dandelion|azure_bluet|oxeye_daisy)$/;
const rock = blend({ stone: 5, andesite: 2, cobblestone: 1, tuff: 1 });

export default function nostalgia(map) {
  // Inside, the hills are hollow: whoever digs needs a ground to dig in.
  const ground = (from, to, state = rock) => map.fill(from, to, (x, y, z) => (map.name(x, y, z) ? undefined : typeof state === "function" ? state(x, y, z) : state));
  const clear = (from, to) => map.fill(from, to, (x, y, z) => (map.name(x, y, z) ? null : undefined));
  const sign = ([x, y, z, facing]) => map.set(x, y, z, `notice_sign[facing=${facing}]`);

  hole(); generator(); field(); cake(); booth(); tnt(); tree(); firstNight(); shrine();

  // A chest in the dirt hut, as it should be; what is in it is no surprise.
  map.set(...M.chest.at, null);
  // The diamond one sees, and the lava one sees a second later.
  const [dx, dy, dz] = M.diamond;
  map.set(dx, dy - 1, dz, "obsidian"); map.set(dx, dy, dz, "diamond_block");
  // Somebody was here.
  const [nx, ny, nz] = M.notch;
  map.set(nx, ny, nz, "mossy_cobblestone");
  // A disc nobody wants to hear twice.
  map.set(...M.jukebox, "jukebox");
  // Up on one's own dirt, and no way down but the hard one.
  const { from: [px, py, pz], to: [, top] } = M.pillar;
  ground([px, py - 2, pz], [px, py - 1, pz], "dirt");
  map.fill([px, py, pz], [px, top, pz], "dirt"); map.set(px, top + 1, pz, "torch");

  // Straight down, five blocks, with a ladder for the regret.
  function hole() {
    const [x, y, z] = M.hole.top, [, low] = M.hole.bottom;
    ground([x - 1, low - 1, z - 1], [x + 1, y - 1, z + 1]);
    map.fill([x, low, z], [x, y + 2, z], null);
    map.set(x, y + 1, z + 1, null); map.set(x, y, z + 1, "grass_block"); // a step in front of it hid the hole
    map.set(x, low - 1, z, "magma_block"); map.set(x, low - 2, z, "stone");
    for (let h = low; h <= y; h += 1) map.set(x, h, z, "ladder[facing=west]");
    sign(M.hole.sign);
  }
  // Water, a gap, lava: an endless supply of houses.
  function generator() {
    const { water: [wx, y, z], cobble, lava } = M.generator;
    ground([wx - 1, y - 1, z - 1], [lava[0] + 1, y - 1, z + 1]);
    map.set(wx, y - 1, z, "light_blue_concrete"); map.set(wx, y, z, "water"); // dark rock under it would swallow the blue
    map.set(...cobble, "cobblestone"); map.set(...lava, "lava");
    clear([wx, y + 1, z - 1], [lava[0], y + 2, z]);
    if (!map.name(wx, y, z - 1)) map.set(wx, y, z - 1, "stone");
    map.need("cobblestone");
  }
  // The farm every village has. Somebody keeps the snow off it.
  function field() {
    const { from: [x0, y, z0], to: [x1, , z1] } = M.field, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    ground([x0 - 1, y - 2, z0 - 1], [x1 + 1, y - 2, z1 + 1], "dirt");
    map.fill([x0, y, z0], [x1 + 1, y + 3, z1 + 1], null);
    map.fill([x0, y - 1, z0], [x1, y - 1, z1], (x, _, z) => (x === mx && z === mz ? "water" : "farmland[moisture=7]"));
    map.fill([x0, y, z0], [x1, y, z1], (x, _, z) => (x === mx && z === mz ? null : "wheat[age=7]"));
    for (let z = z0; z <= z1 + 1; z += 1) map.set(x1 + 1, y - 1, z, "stripped_dark_oak_log[axis=z]");
    for (let x = x0 - 1; x <= x1; x += 1) map.set(x, y - 1, z1 + 1, "stripped_dark_oak_log[axis=x]");
    for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) map.sweep(x, z);
    map.need(...[0, 2, 4, 6, 7].map((stage) => `wheat[age=${stage}]`));
  }
  // At the end of a dark room behind the wall of commits. You monster.
  function cake() {
    const [x, y, z] = M.cake.at;
    map.set(x, y - 1, z, "polished_andesite"); map.set(x, y, z, "cake");
    map.set(x, y + 2, z, "wall_torch[facing=south]");
    sign(M.cake.sign);
  }
  // A little outhouse of the village, one by one inside, a door: occupied. Boards below, plaster above, posts of dark timber,
  // a roof of tiles with wide eaves that holds the snow, a round window to the south, a lantern by the door, a stone basin
  // with a ladle to wash the hands, a stepping stone, bamboo. The words over the door are written by src/features/memories.js.
  function booth() {
    const [x, y, z] = M.booth.door, [w, e, n, s] = [x, x + 2, z - 1, z + 1], top = y + 3;
    const side = (a, c) => (a === w || a === e) && (c === n || c === s);
    const SIDES = ["down", "up", "north", "south", "west", "east"];
    const box = (from, to, texture, sides = SIDES) => ({ from, to, faces: Object.fromEntries(sides.map((f) => [f, { texture: `#${texture}` }])) });
    // The round window: a disc of paper behind a bamboo lattice in a ring of dark wood, set in a block of the plaster.
    const moon = [];
    for (let v = 0; v < 16; v += 2) {
      const d = v + 1 - 8, r = 6.5, half = Math.abs(d) < r ? Math.round(Math.sqrt(r * r - d * d) * 2) / 2 : 0;
      if (!half) { moon.push(box([0, v, 0], [16, v + 2, 16], "wall")); continue; }
      moon.push(box([0, v, 0], [8 - half - 1, v + 2, 16], "wall"), box([8 + half + 1, v, 0], [16, v + 2, 16], "wall"));
      moon.push(box([8 - half - 1, v, 3], [8 - half, v + 2, 13], "wood"), box([8 + half, v, 3], [8 + half + 1, v + 2, 13], "wood"));
      moon.push(box([8 - half, v, 7.6], [8 + half, v + 2, 8.4], "paper", ["north", "south"]));
    }
    moon.push(box([1, 2, 3], [15, 3, 13], "wood", ["up", "north", "south"]), box([1.5, 13, 3], [14.5, 14, 13], "wood", ["down", "north", "south"]));
    for (const at of [5.2, 10]) moon.push(box([at, 2.6, 8.4], [at + 0.8, 13.4, 9.2], "bamboo"), box([at, 2.6, 6.8], [at + 0.8, 13.4, 7.6], "bamboo"));
    moon.push(box([2, 7.6, 8.4], [14, 8.4, 9.2], "bamboo"), box([2, 7.6, 6.8], [14, 8.4, 7.6], "bamboo"));
    map.define("wa_window_moon", { textures: { wall: "block/sandstone_top", wood: "block/stripped_dark_oak_log", paper: "block/bone_block_side", bamboo: "block/stripped_bamboo_block" }, elements: moon });

    ground([w - 1, y - 3, n - 1], [e + 1, y - 1, s + 1], "dirt");
    map.fill([w, y - 1, n], [e, y - 1, s], (a, _, c) => (side(a, c) ? "cobblestone" : a === w || a === e || c === n || c === s ? "andesite" : "spruce_planks"));
    map.fill([w, y, n], [e, top, s], (a, b, c) => {
      if (a === x + 1 && c === z) return null; // inside
      if (side(a, c)) return "stripped_dark_oak_log";
      if (b === top) return `stripped_dark_oak_log[axis=${c === n || c === s ? "x" : "z"}]`;
      if (a === x && c === z) return b === y + 2 ? "stripped_dark_oak_log[axis=z]" : undefined; // the door, the lintel over it
      return b === y ? "spruce_planks" : "smooth_sandstone";
    });
    map.set(x + 1, y + 1, s, "wa_window_moon[facing=south]");
    for (const half of ["lower", "upper"]) map.set(x, y + (half === "upper" ? 1 : 0), z, `spruce_door[facing=east,half=${half},hinge=left,open=false]`);
    // A hipped roof of dark tiles: eaves a block out all round, a second ring, a ridge cap.
    const corner = { "-1,-1": ["south", "outer_left"], "1,-1": ["south", "outer_right"], "-1,1": ["north", "outer_right"], "1,1": ["north", "outer_left"] };
    for (let k = 0; k <= 1; k += 1) {
      const a0 = w - 1 + k, a1 = e + 1 - k, c0 = n - 1 + k, c1 = s + 1 - k, h = top + 1 + k;
      for (let a = a0; a <= a1; a += 1) for (let c = c0; c <= c1; c += 1) {
        const sx = a === a0 ? -1 : a === a1 ? 1 : 0, sz = c === c0 ? -1 : c === c1 ? 1 : 0;
        if (sx && sz) { const [facing, shape] = corner[`${sx},${sz}`]; map.set(a, h, c, `deepslate_tile_stairs[facing=${facing},shape=${shape}]`); }
        else if (sx || sz) map.set(a, h, c, `deepslate_tile_stairs[facing=${sz < 0 ? "south" : sz > 0 ? "north" : sx < 0 ? "east" : "west"}]`);
        else map.set(a, h, c, "dark_oak_planks");
      }
    }
    map.set(x + 1, top + 3, z, "deepslate_tile_slab");
    // Before the door: the plants of the hill cleared, a stepping stone, the basin with its ladle, a lantern under the eaves,
    // bamboo at the corner.
    map.fill([w - 1, y, n], [w - 1, y + 2, s], (a, b, c) => (SOFT.test(map.name(a, b, c) ?? "") ? null : undefined));
    map.set(w - 1, y, z, "ny_stones_carpet");
    map.set(w - 1, y, n, "wa_tsukubai[facing=east]");
    map.set(w - 1, top, s, "wa_chochin_paper");
    map.set(w - 1, y, s, "potted_bamboo");
  }
  // Please do not press.
  function tnt() {
    const [x, y, z] = M.tnt.at;
    ground([x - 3, y - 3, z - 2], [x + 3, y - 2, z + 3], "dirt");
    map.fill([x - 2, y, z - 1], [x + 3, y, z + 2], (a, b, c) => (SOFT.test(map.name(a, b, c) ?? "") && c < z + 1 ? null : undefined));
    map.set(x, y, z, "tnt"); map.set(...M.tnt.button, "stone_button[face=floor,facing=north,powered=false]");
    for (const [a, b, state] of [[-1, 0, "cobblestone"], [0, 0, "oak_planks"], [1, 0, "cobblestone"], [2, 0, "oak_planks"], [-1, 1, "cobblestone"], [1, 1, "mossy_cobblestone"], [2, 1, "cobblestone"]]) if (!map.name(x + a, y + b, z - 1)) map.set(x + a, y + b, z - 1, state);
    map.set(x + 1, y, z, "barrel[facing=up]");
    sign(M.tnt.sign);
    map.need("stone_button[face=floor,facing=north,powered=true]", "tnt");
  }
  // The trunk went home with somebody; the rest did not fall, as nothing falls here.
  function tree() {
    const [x, y, z] = M.tree;
    map.fill([x, y, z], [x, y + 2, z], "oak_log");
    const put = (a, b, c) => { if (!map.name(a, b, c)) map.set(a, b, c, "oak_leaves"); };
    for (let a = -2; a <= 2; a += 1) for (let c = -2; c <= 2; c += 1) {
      const corner = Math.abs(a) === 2 && Math.abs(c) === 2;
      for (const h of [1, 2]) if (!corner || chance(a, h, c) < 0.4) put(x + a, y + h, z + c);
      if (Math.abs(a) < 2 && Math.abs(c) < 2 && (!(a && c) || chance(a, 3, c) < 0.3)) { put(x + a, y + 3, z + c); if (!(a && c)) put(x + a, y + 4, z + c); }
    }
    for (let h = y - 1; map.name(x, h, z) && SOFT.test(map.name(x, h, z)); h -= 1) map.set(x, h, z, null);
  }
  // Behind the portal: a burrow with a torch, and a bed on netherrack that nobody should lie down in.
  function firstNight() {
    const [x, y, z] = M.night.dirt;
    const nether = blend({ netherrack: 6, magma_block: 1, blackstone: 1 });
    map.fill([24, y - 1, z - 1], [27, y - 1, z + 3], (a, b, c) => (map.name(a, b, c) && a < 25 ? undefined : c < z ? rock(a, b, c) : nether(a, b, c)));
    ground([24, y - 3, z - 1], [27, y - 2, z + 3]);
    clear([25, y, z - 1], [27, y + 1, z + 3]); clear([25, y + 2, z], [26, y + 2, z + 2]);
    // The burrow itself: solid all around, one block wide, two high.
    ground([x, y - 1, z - 1], [x + 2, y + 2, z + 1]);
    map.fill([x, y, z], [x + 1, y + 1, z], null);
    map.set(x, y, z, "dirt"); map.set(...M.night.torch, "wall_torch[facing=west]");
    M.bed.forEach(([a, b, c], i) => map.set(a, b, c, `bed_red_${i ? "head" : "foot"}[facing=east]`));
    map.set(25, y - 1, z + 3, "netherrack"); map.set(25, y, z + 3, "fire");
  }
  // As it was drawn in the corner of every exercise book: gold, a mossy stone, netherrack, and a light on top.
  function shrine() {
    const [x, y, z] = SHRINE.at;
    map.set(x, y, z, "mossy_cobblestone"); map.set(x, y + 1, z, "netherrack");
    map.need("fire");
  }
}
