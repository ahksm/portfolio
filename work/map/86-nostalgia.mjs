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
  // The farm every village has, under glass, because it is December.
  function field() {
    const { from: [x0, y, z0], to: [x1, , z1] } = M.field, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    ground([x0 - 1, y - 2, z0 - 1], [x1 + 1, y - 2, z1 + 1], "dirt");
    map.fill([x0, y, z0], [x1 + 1, y + 3, z1 + 1], null);
    map.fill([x0, y - 1, z0], [x1, y - 1, z1], (x, _, z) => (x === mx && z === mz ? "water" : "farmland[moisture=7]"));
    map.fill([x0, y, z0], [x1, y, z1], (x, _, z) => (x === mx && z === mz ? null : "wheat[age=7]"));
    for (let z = z0; z <= z1 + 1; z += 1) map.set(x1 + 1, y - 1, z, "stripped_dark_oak_log[axis=z]");
    for (let x = x0 - 1; x <= x1; x += 1) map.set(x, y - 1, z1 + 1, "stripped_dark_oak_log[axis=x]");
    // Four posts and a roof of glass.
    for (const [x, z] of [[x0 - 1, z1 + 1], [x1 + 1, z1 + 1], [x1 + 1, z0 - 1], [x0 - 1, z0 - 1]]) for (let h = y; h < y + 3; h += 1) if (!map.name(x, h, z) || SOFT.test(map.name(x, h, z))) map.set(x, h, z, h === y ? "roof_post_foot" : "roof_post");
    map.fill([x0 - 1, y + 3, z0 - 1], [x1 + 1, y + 3, z1 + 1], (x, h, z) => (map.name(x, h, z) ? undefined : "glass"));
    map.need(...[0, 2, 4, 6, 7].map((stage) => `wheat[age=${stage}]`));
  }
  // At the end of a dark room behind the wall of commits. You monster.
  function cake() {
    const [x, y, z] = M.cake.at;
    map.set(x, y - 1, z, "polished_andesite"); map.set(x, y, z, "cake");
    map.set(x, y + 2, z, "wall_torch[facing=south]");
    sign(M.cake.sign);
  }
  // One by one, two high, a door: occupied.
  function booth() {
    const [x, y, z] = M.booth.door;
    ground([x - 1, y - 2, z - 2], [x + 2, y - 1, z + 2], "dirt");
    map.fill([x, y - 1, z - 1], [x + 2, y - 1, z + 1], "spruce_planks");
    map.fill([x, y, z - 1], [x + 2, y + 2, z + 1], (a, b, c) => (c === z && a < x + 2 && b < y + 2 ? null : a !== x + 1 && c !== z ? "spruce_log" : "spruce_planks"));
    map.fill([x - 1, y + 3, z - 1], [x + 2, y + 3, z + 1], "spruce_slab");
    map.fill([x - 1, y, z - 1], [x - 1, y + 2, z + 1], (a, b, c) => (SOFT.test(map.name(a, b, c) ?? "") ? null : undefined));
    for (const half of ["lower", "upper"]) map.set(x, y + (half === "upper" ? 1 : 0), z, `spruce_door[facing=east,half=${half},hinge=left,open=false]`);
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
