// The cinema of the watchlist: a small picture house of a snowy Japanese village between Montix and Anilay, built where the
// island had a notch over the void, on a body of rock of its own. Its front looks south, onto a yard under the cherry whose trunk
// leans against its west end: under a tiled roof the board of the watchlist with bulbs that blink, red noren in the doorway,
// posters of what is being watched, the ticket window; a bench against the trunk, a stone lantern and a basin behind it.
// Inside, the lobby, one room nine blocks by four (the popcorn and the drinks machines, a snack counter, a bench, bamboo and a
// cherry branch, a red runner, lamps) and, through a curtained door, the hall: the screen on the west wall between drawn
// curtains over a stage, three rows of red seats that rise to the back, the aisle along the lobby wall that ends at the exit to
// the lane, lamps and drapes on the walls, and over the back row the projection booth with its port (a ladder goes up). The
// screen, the board, the posters and the beam of the projector are drawn by src/features/watchlist.js. Coordinates: CINEMA in
// src/places.js.
import { CINEMA } from "../../src/places.js";
import { chance } from "../map-lib.mjs";

const [[X0, FLOOR, Z0], [X1, ROOF, Z1]] = CINEMA.box;
const [[PX0], [PX1, FRONT]] = CINEMA.porch; // the porch: its west and east walls (x), its front wall (z)
const [DOOR0, DOOR1] = CINEMA.door;
const MARQUEE = [DOOR0 - 3, PX1]; // the part of the front under the board: its posts (x), the bulbs between them
const WALL = -40; // between the hall (north of it) and the lobby
const LOBBY = 55; // the ceiling of the lobby and of the porch
const TOP = ROOF - 1; // the last row of the walls
const ROCK = ["stone", "andesite", "stone", "tuff", "cobblestone"];
const rock = (x, y, z) => ROCK[Math.floor(chance(x, y, z, 241) * ROCK.length)];
const TREE = /^spruce_wood$/; // the trunk of the cherry leans over the south-west corner: nothing is built through it
// The hall: the stage, the walk before it, three rows of seats, each with room for the knees before it and half a block higher
// than the one in front, the walk at the back under the booth. x of every row; the aisle runs along the lobby wall.
const STAGE = X0 + 1, ROWS = [-22, -20, -18], SEATS = [Z0 + 1, WALL - 3], AISLE = [WALL - 2, WALL - 1];
const BOOTH = 54; // the floor of the projection booth, over the third row and the walk behind it

export default function cinema(map) {
  models(map);
  ground(map);
  walls(map);
  roofs(map);
  hall(map);
  booth(map);
  lobby(map);
  yard(map);
  console.log("  the cinema of the watchlist");
}

// ---- Things the game has no block for. Models face south; [facing=...] turns them. ----
const SIDES = ["down", "up", "north", "south", "west", "east"];
const box = (from, to, texture, sides = SIDES) => ({ from, to, faces: Object.fromEntries(sides.map((side) => [side, { texture: `#${texture}` }])) });
function models(map) {
  const make = (name, textures, elements) => map.define(name, { textures: Object.fromEntries(Object.entries(textures).map(([k, v]) => [k, `block/${v}`])), elements });
  const lower = (elements) => elements.map((e) => ({ ...e, from: [e.from[0], e.from[1] - 8, e.from[2]], to: [e.to[0], e.to[1] - 8, e.to[2]] }));
  // A reel of film standing on its edge: a disc of steel with three holes, the film wound round the hub.
  const disc = (z0, z1, texture) => [box([2, 5, z0], [14, 13, z1], texture), box([5, 2, z0], [11, 16, z1], texture), box([3, 3, z0], [13, 15, z1], texture)];
  make("wa_reel", { steel: "iron_block", film: "black_concrete", hole: "polished_blackstone", foot: "dark_oak_planks" }, [
    ...disc(7, 9, "steel"), box([4.5, 5.5, 6.8], [11.5, 12.5, 9.2], "film"), box([7, 8, 6.6], [9, 10, 9.4], "steel"),
    ...[[7, 12.4], [4.4, 6], [9.6, 6]].map(([x, y]) => box([x, y, 6.7], [x + 2, y + 1.6, 9.3], "hole")), box([4, 0, 6], [12, 2, 10], "foot")
  ]);
  // Flat round tins for the film, one on another.
  make("cup_film_cans", { tin: "iron_block", rim: "light_gray_concrete", label: "red_concrete" }, [0, 1, 2].flatMap((i) => [
    box([3 + i * 0.6, i * 1.6, 3 - i * 0.4], [13 + i * 0.6, i * 1.6 + 1.4, 13 - i * 0.4], "tin"), box([2.8 + i * 0.6, i * 1.6 + 1.2, 2.8 - i * 0.4], [13.2 + i * 0.6, i * 1.6 + 1.6, 13.2 - i * 0.4], "rim"),
    box([6 + i * 0.6, i * 1.6 + 0.3, 12.9 - i * 0.4], [10 + i * 0.6, i * 1.6 + 1.1, 13.1 - i * 0.4], "label")
  ]));
  // A machine for popcorn, two blocks high, red and white, the corn heaped behind its window. Its upper half shines
  // as the drinks machines do (wa_vending_..._top in src/world.js).
  const coat = { red: "red_concrete", white: "white_concrete", corn: "yellow_wool", puff: "white_wool", butter: "yellow_terracotta", dark: "black_concrete", steel: "iron_block" };
  make("wa_vending_popcorn_low", coat, [
    box([0.5, 0.8, 1], [15.5, 16, 14], "red"), box([1.4, 0, 2], [14.6, 0.8, 13], "dark"), box([2, 2, 14], [14, 7, 14.3], "dark"), box([2.6, 2.6, 14.3], [13.4, 6.4, 14.5], "steel"),
    ...[2.4, 6.4, 10.4].map((x) => box([x, 9, 14], [x + 3.2, 15, 14.3], "white")), box([1, 15, 13.6], [15, 16, 14.6], "white")
  ]);
  make("wa_vending_popcorn_top", coat, [
    box([0.5, 0, 1], [15.5, 15, 13], "red"), box([0.5, 0, 13], [2, 12, 14.4], "white"), box([14, 0, 13], [15.5, 12, 14.4], "white"),
    box([2, 0, 13], [14, 1.2, 14.4], "white"), box([2, 1.2, 13], [14, 6, 13.6], "corn"),
    ...[[3, 5.4], [6.2, 6.2], [9.4, 5.2], [11.6, 6.4], [4.6, 7.4], [8, 7.6], [10.6, 8.2], [6, 9]].map(([x, y]) => box([x, y - 1.6, 12.8], [x + 1.6, y, 13.8], x % 2 > 1 ? "puff" : "butter")),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => box([0.5 + i * 1.875, 12, 12.6], [0.5 + (i + 1) * 1.875, 15.4, 14.6], i % 2 ? "white" : "red")),
    box([0, 15, 0.5], [16, 16.4, 15], "white")
  ]);
  // A seat of the hall: red cloth on a dark frame, armrests on both sides, the back to the north. cushion_ is walked through
  // (PASSABLE in src/world.js), so that nobody gets caught between the rows; _low stands on a slab.
  const seat = [
    box([3.4, 0, 5], [12.6, 4.4, 11], "frame"), box([2, 4.4, 3.6], [14, 7.6, 14.4], "cloth"), box([2.6, 7.6, 4.2], [13.4, 8.2, 13.8], "cloth", ["up"]),
    box([2, 4, 0.6], [14, 18, 3.6], "cloth"), box([1.6, 3.4, 0], [14.4, 18.6, 0.8], "frame"), box([2.4, 18, 0.8], [13.6, 18.6, 3.2], "frame"),
    ...[0, 14].flatMap((x) => [box([x, 0, 1.2], [x + 2, 10, 12.4], "frame"), box([x - 0.2, 10, 1], [x + 2.2, 11, 13.6], "wood")])
  ];
  const cloth = { cloth: "red_wool", frame: "dark_oak_planks", wood: "stripped_dark_oak_log" };
  make("cushion_cinema", cloth, seat); make("cushion_cinema_low", cloth, lower(seat));
  // The projector: a dark body on a foot, the lens to the front, two reels on arms over it.
  const reel = (z, y, r, t) => [box([8 - r, y - r * 0.42, z], [8 + r, y + r * 0.42, z + 1.2], t), box([8 - r * 0.42, y - r, z], [8 + r * 0.42, y + r, z + 1.2], t), box([8 - r * 0.74, y - r * 0.74, z], [8 + r * 0.74, y + r * 0.74, z + 1.2], t)];
  make("wa_projector", { body: "black_terracotta", soot: "polished_deepslate", steel: "iron_block", film: "black_concrete", lens: "sea_lantern", foot: "dark_oak_planks" }, [
    box([3, 0, 2], [13, 2, 14], "foot"), box([6, 2, 6], [10, 4, 10], "soot"), box([4, 4, 2.5], [12, 11, 13], "body"), box([4.6, 11, 3], [11.4, 12, 12.4], "soot"),
    box([6.2, 5.6, 13], [9.8, 9.2, 16.4], "steel"), box([6.8, 6.2, 16.4], [9.2, 8.6, 16.6], "lens"),
    box([7.4, 12, 9.4], [8.6, 15, 10.6], "soot"), box([7.4, 12, 4.4], [8.6, 14, 5.6], "soot"),
    ...reel(9.4, 19, 5, "steel"), ...reel(9.2, 19, 2.2, "film"), ...reel(4.4, 18, 4.4, "steel"), ...reel(4.2, 18, 2, "film")
  ]);
  // A lamp on the wall: a bracket of dark wood and a little lantern of paper. wa_chochin_ glows (src/world.js).
  make("wa_chochin_sconce", { wood: "dark_oak_planks", paper: "sandstone_top", rim: "black_terracotta" }, [
    box([6.4, 5, 0], [9.6, 13, 0.8], "wood"), box([7.4, 10.4, 0.8], [8.6, 11.4, 6.8], "wood"),
    box([5.4, 3.4, 3.4], [10.6, 9.8, 8.6], "paper"), box([4.8, 4.4, 2.8], [11.2, 8.8, 9.2], "paper"),
    box([5.6, 9.8, 3.6], [10.4, 10.4, 8.4], "rim"), box([5.6, 2.8, 3.6], [10.4, 3.4, 8.4], "rim")
  ]);
  // The sign over the exit, green with a white figure that runs out of a door: no words, so it reads in any language. It glows
  // as a lit paper screen does (wa_shoji_lit in src/world.js).
  make("wa_shoji_lit_exit", { green: "lime_concrete", white: "white_concrete", rim: "green_concrete" }, [
    box([1, 4.4, 0], [15, 11.6, 1.6], "rim"), box([1.6, 5, 1.6], [14.4, 11, 1.7], "green", ["south"]),
    ...[[3, 5.6, 0.6, 4.8], [3, 10, 3.4, 0.6], [5.8, 5.6, 0.6, 4.8], // the door
      [9, 9, 1.4, 1.4], [8.4, 7.2, 1.2, 1.8], [7.4, 7.8, 1, 0.6], [9.6, 7.8, 1.2, 0.6], [7.6, 5.6, 0.9, 1.8], [9.4, 6, 0.9, 1.4], [10.2, 5.6, 1, 0.6], // the runner
      [11.6, 8, 2, 0.5], [12.8, 7.4, 0.5, 1.7]].map(([x, y, w, h]) => box([x, y, 1.7], [x + w, y + h, 1.8], "white", ["south"])) // the arrow
  ]);
  // Bulbs of the board over the door, two to a block on little sockets. bulb_ blinks, each block in its own rhythm (src/world.js).
  for (const [name, glass] of [["gold", "yellow_concrete"], ["white", "white_concrete"]]) make(`bulb_marquee_${name}`, { glass, cap: "dark_oak_planks" }, [4, 12].flatMap((x) => [
    box([x - 0.9, 6.2, 0], [x + 0.9, 8, 0.8], "cap"), box([x - 1.3, 5.8, 0.8], [x + 1.3, 8.4, 3.2], "glass"), box([x - 0.9, 5.4, 1.2], [x + 0.9, 8.8, 2.8], "glass")
  ]));
  // The frame of a poster on a wall, with a little hood over it; the picture is drawn by src/features/watchlist.js.
  // board_ is walked through, so a frame never stands in anybody's way.
  make("board_poster", { wood: "dark_oak_planks", back: "black_concrete", brass: "raw_gold_block" }, [
    box([1.2, 1.6, 0], [14.8, 24.4, 0.6], "back"),
    box([0.5, 23.8, 0], [15.5, 25, 1.4], "wood"), box([0.5, 1, 0], [15.5, 2.2, 1.4], "wood"), box([0.5, 2.2, 0], [1.7, 23.8, 1.4], "wood"), box([14.3, 2.2, 0], [15.5, 23.8, 1.4], "wood"),
    box([2, 25, 0], [14, 25.8, 2.6], "wood"), box([5, 24.4, 2], [11, 25, 2.6], "brass")
  ]);
  // The ticket window in the front wall: a frame, paper over a small opening, a shelf outside to put the money on. It glows a
  // little, as the room behind it is lit.
  make("wa_shoji_lit_ticket", { wood: "dark_oak_planks", log: "stripped_dark_oak_log", paper: "bone_block_side", shelf: "stripped_oak_log" }, [
    box([0, 0, 6], [16, 5.4, 16], "wood"), box([0, 5.4, 6], [2.4, 16, 16], "log"), box([13.6, 5.4, 6], [16, 16, 16], "log"), box([2.4, 13.6, 6], [13.6, 16, 16], "log"),
    box([1, 5, 15], [15, 6, 19.4], "shelf"), box([2.4, 9.2, 10], [13.6, 13.6, 10.6], "paper"),
    ...[2.4, 7.4, 12.6].map((x) => box([x, 9.2, 10.6], [x + 1, 13.6, 11.2], "wood")), box([2.4, 11, 10.6], [13.6, 11.6, 11.2], "wood"), box([2.4, 8.6, 10], [13.6, 9.2, 11.2], "wood")
  ]);
}

// ---- A body of rock below, as under the rest of the island: deepest in the middle, a lip of stones round its edge ----
function ground(map) {
  const edge = (x, z) => Math.min(x - X0, X1 - x, z - Z0, Z1 - z); // 0 under the walls
  for (let x = X0; x <= X1; x += 1) for (let z = Z0; z <= Z1; z += 1) {
    const deep = Math.round(2 + edge(x, z) * 1.7 + chance(x >> 1, 7, z >> 1, 242) * 2.5);
    for (let y = FLOOR - 1; y >= FLOOR - 1 - deep; y -= 1) if (!map.name(x, y, z)) map.set(x, y, z, rock(x, y, z));
  }
  // Where the island is not right beside it: a few stones under the edge, so that the room does not stand on a box.
  for (let x = X0 - 1; x <= X1; x += 1) for (let z = Z0 - 1; z <= Z1; z += 1) {
    if (x >= X0 && z >= Z0) continue;
    const lip = chance(x, 9, z, 243);
    if (lip < 0.35) continue;
    for (let y = FLOOR - 1; y >= FLOOR - 1 - Math.round(lip * 2.4); y -= 1) if (!map.name(x, y, z)) map.set(x, y, z, y === FLOOR - 1 && lip > 0.8 ? "grass_block" : rock(x, y, z));
  }
}

// ---- Walls: a footing of stone, dark boards, a beam, plaster above it, posts of dark timber ----
function walls(map) {
  const along = (x, z) => (z === Z0 || z === Z1 || z === FRONT || z === WALL ? "x" : "z");
  const post = (x, z) => ((x === X0 || x === X1) && (z === Z0 || z === Z1 || z === WALL || (z - Z0) % 4 === 0)) || ((z === Z0 || z === Z1) && (x - X0) % 5 === 0) || ((x === PX0 || x === PX1) && (z === FRONT || z === Z1)) || (z === FRONT && MARQUEE.includes(x));
  const course = (x, y, z) => (post(x, z) ? "stripped_dark_oak_log" : y === FLOOR + 1 ? "andesite" : y === FLOOR + 5 || y === TOP ? `stripped_dark_oak_log[axis=${along(x, z)}]` : y <= FLOOR + 4 ? "dark_oak_planks" : "mud_bricks");
  // The box of the hall and the lobby; its south wall is open where the porch is.
  for (let x = X0; x <= X1; x += 1) for (let z = Z0; z <= Z1; z += 1) {
    map.set(x, FLOOR, z, "dark_oak_planks");
    for (let y = FLOOR + 1; y <= TOP; y += 1) {
      const outer = x === X0 || x === X1 || z === Z0 || z === Z1;
      if (!outer || (z === Z1 && x > PX0 && x < PX1 && y < LOBBY)) { map.set(x, y, z, null); continue; }
      if (!TREE.test(map.name(x, y, z) ?? "")) map.set(x, y, z, course(x, y, z));
    }
  }
  // The porch, as wide as the hall: walls up to the ceiling of the lobby, its front on the yard. The trunk of the cherry leans
  // against its west end, and the wall is built round it.
  for (let x = PX0; x <= PX1; x += 1) for (let z = Z1 + 1; z <= FRONT; z += 1) {
    map.set(x, FLOOR, z, "dark_oak_planks");
    for (let y = FLOOR + 1; y < LOBBY; y += 1) if (!TREE.test(map.name(x, y, z) ?? "")) map.set(x, y, z, x === PX0 || x === PX1 || z === FRONT ? course(x, y, z) : null);
    // Under it, where the yard was: rock instead of air and tufts of grass, so that its west end does not stand on nothing.
    for (let y = FLOOR - 1; y >= FLOOR - 3; y -= 1) { const n = map.name(x, y, z); if (!n || /^(short_grass|tall_grass|fern|oxeye_daisy|poppy|dandelion|azure_bluet|pink_petals)/.test(n)) map.set(x, y, z, rock(x, y, z)); }
  }
  // Between the hall and the lobby: boards, a beam, boards again.
  for (let x = X0 + 1; x < X1; x += 1) for (let y = FLOOR + 1; y <= TOP; y += 1) map.set(x, y, WALL, y === FLOOR + 5 || y === TOP ? "stripped_dark_oak_log[axis=x]" : "dark_oak_planks");
  // The front door: two wide and three high, red noren over its top (above the head, so that work/check-ways.mjs, which counts
  // banners as walls, sees the way in), a sill of stone.
  for (let x = DOOR0; x <= DOOR1; x += 1) {
    for (let y = FLOOR + 1; y <= FLOOR + 3; y += 1) map.set(x, y, FRONT, null);
    map.set(x, FLOOR + 3, FRONT, `noren_wa_red${x === DOOR0 ? "_mark" : ""}_banner[facing=south]`);
    map.set(x, FLOOR, FRONT, "polished_andesite");
  }
  // The board of the watchlist over it (its words come from src/features/watchlist.js), bulbs under it and at its ends that
  // blink like the lights of an old picture house (bulb_ in src/world.js), lanterns at the corners of the porch roof.
  const [sx, sy] = CINEMA.sign.at, half = (CINEMA.sign.width - 1) / 2, y = Math.round(sy);
  for (let x = Math.round(sx - half); x <= Math.round(sx + half); x += 1) map.set(x, y, FRONT, "stripped_dark_oak_log[axis=x]");
  for (let x = MARQUEE[0] + 1; x < MARQUEE[1]; x += 1) map.set(x, y - 1, FRONT + 1, `bulb_marquee_${x % 2 ? "gold" : "white"}[facing=south]`);
  for (const x of MARQUEE) map.set(x, y, FRONT + 1, "bulb_marquee_gold[facing=south]");
  for (const x of [MARQUEE[0] - 1, MARQUEE[1] + 1]) map.set(x, y, FRONT + 1, "wa_chochin_red");
  // The ticket window beside the door, and the frames of the posters: on the front, on the wall to the lane, in the lobby.
  map.set(PX1 - 1, FLOOR + 2, FRONT, "wa_shoji_lit_ticket[facing=south]");
  for (const { at: [x, , z], yaw } of CINEMA.posters) map.set(Math.round(x + (yaw === 270 ? 0.5 : 0)), FLOOR + 2, Math.round(z + (yaw === 0 ? 0.5 : 0)), `board_poster[facing=${yaw === 270 ? "east" : "south"}]`);
  // The exit of the hall to the lane, a step down; noren over it too, and the ground before it made level.
  const { x: ex, z: [ez0, ez1] } = CINEMA.exit;
  for (let z = ez0; z <= ez1; z += 1) {
    for (let h = FLOOR + 1; h <= FLOOR + 3; h += 1) map.set(ex, h, z, null);
    map.set(ex, FLOOR + 3, z, "noren_wa_indigo_banner[facing=east]");
    if (!map.name(ex + 1, FLOOR - 1, z)) map.set(ex + 1, FLOOR - 1, z, "dirt");
    map.set(ex + 1, FLOOR, z, "grass_block");
    for (let h = FLOOR + 1; h <= FLOOR + 2; h += 1) map.set(ex + 1, h, z, null);
  }
}

// ---- Roofs of dark tiles: the hall's in three steps under the cherry, the porch's lower, from its eaves up to the hall ----
function roofs(map) {
  const corner = { "-1,-1": ["south", "outer_left"], "1,-1": ["south", "outer_right"], "-1,1": ["north", "outer_right"], "1,1": ["north", "outer_left"] };
  const put = (x, y, z, state) => { if (!TREE.test(map.name(x, y, z) ?? "")) map.set(x, y, z, state); };
  for (let k = 0; k <= 2; k += 1) {
    const a = X0 - 1 + k, b = X1 + 1 - k, c = Z0 - 1 + k, d = Z1 + 1 - k, y = ROOF + k;
    for (let x = a; x <= b; x += 1) for (let z = c; z <= d; z += 1) {
      const sx = x === a ? -1 : x === b ? 1 : 0, sz = z === c ? -1 : z === d ? 1 : 0;
      if (sx && sz) { const [facing, shape] = corner[`${sx},${sz}`]; put(x, y, z, `deepslate_tile_stairs[facing=${facing},shape=${shape}]`); continue; }
      if (sx || sz) { put(x, y, z, `deepslate_tile_stairs[facing=${sz < 0 ? "south" : sz > 0 ? "north" : sx < 0 ? "east" : "west"}]`); continue; }
      put(x, y, z, k === 2 ? "deepslate_tile_slab" : "dark_oak_planks");
    }
  }
  // The porch: three rows of tiles from the eaves over the yard up to the wall of the hall, a block wider than the porch on
  // both sides; under them the beam over the front, the ceiling of the porch and boards in what is left.
  for (let x = PX0 - 1; x <= PX1 + 1; x += 1) for (let i = 0; i < 3; i += 1) put(x, LOBBY + i, FRONT + 1 - i, "deepslate_tile_stairs[facing=north]");
  for (let x = PX0; x <= PX1; x += 1) {
    put(x, LOBBY, FRONT, "stripped_dark_oak_log[axis=x]");
    for (let y = LOBBY; y <= LOBBY + 1; y += 1) put(x, y, FRONT - 1, "dark_oak_planks");
  }
  // Over the part of the lobby inside the walls of the hall: its ceiling, and boards up to the roof.
  for (let x = X0 + 1; x < X1; x += 1) for (let z = WALL + 1; z < Z1; z += 1) for (let y = LOBBY; y <= TOP; y += 1) map.set(x, y, z, "dark_oak_planks");
}

// ---- The hall ----
function hall(map) {
  const put = (x, y, z, state) => map.set(x, y, z, state);
  const [north, south] = [Z0 + 1, WALL - 1];
  // The floor rises by half a block from row to row: slabs under the second, blocks under the third and the walk behind it.
  const rise = (x) => (x <= ROWS[0] ? 0 : x <= ROWS[1] ? 1 : 2);
  for (let x = ROWS[0] + 1; x < X1; x += 1) for (let z = north; z <= south; z += 1) put(x, FLOOR + 1, z, rise(x) === 1 ? "dark_oak_slab" : "dark_oak_planks");
  for (const z of AISLE) put(X1 - 1, FLOOR + 1, z, "dark_oak_stairs[facing=west]"); // the step down to the exit
  // Red cloth on the walk before the stage and along the aisle where it is level.
  for (let x = STAGE + 1; x <= ROWS[0]; x += 1) for (let z = north; z <= south; z += 1) if (x === STAGE + 1 || AISLE.includes(z)) put(x, FLOOR + 1, z, "red_carpet");
  for (let x = ROWS[1] + 1; x < X1 - 1; x += 1) for (const z of AISLE) put(x, FLOOR + 2, z, "red_carpet");
  // Five seats in each row, facing the screen.
  for (const x of ROWS) for (let z = SEATS[0]; z <= SEATS[1]; z += 1) put(x, FLOOR + 1 + (rise(x) ? 1 : 0), z, rise(x) === 1 ? "cushion_cinema_low[facing=west]" : "cushion_cinema[facing=west]");
  // The stage under the screen, a valance over it and the curtain drawn aside at both ends: the curtain covers the outer block
  // of the picture on each side (src/features/watchlist.js keeps its letters between them).
  for (let z = north; z <= south; z += 1) { put(STAGE, FLOOR + 1, z, "stage_edge[facing=east]"); put(STAGE, TOP, z, "cloth_banner_valance_rust[facing=east]"); }
  for (const z of [north, south]) for (let y = FLOOR + 2; y < TOP; y += 1) put(STAGE, y, z, `cloth_banner_curtain_rust${y === FLOOR + 2 ? "_hem" : ""}[facing=east]`);
  // Beams across the ceiling, lamps on both long walls over the walk before the stage and between the first two rows.
  for (const z of [north + 2, south - 2]) for (let x = STAGE + 1; x < ROWS[2]; x += 1) put(x, TOP, z, "stripped_dark_oak_log[axis=x]");
  for (const x of [STAGE + 1, ROWS[1] - 1]) { put(x, FLOOR + 4, north, "wa_chochin_sconce[facing=south]"); put(x, FLOOR + 4, south, "wa_chochin_sconce[facing=north]"); }
  // Drapes on the long walls, as in a theatre: a valance under the ceiling from the stage to the booth, curtains between the
  // lamps. All above the head, also on the aisle and the highest row.
  for (const [z, facing] of [[north, "south"], [south, "north"]]) {
    for (let x = STAGE + 1; x < ROWS[2]; x += 1) put(x, TOP - 1, z, `cloth_banner_valance_rust[facing=${facing}]`);
    for (const x of [STAGE + 2, ROWS[1]]) for (let y = FLOOR + 4; y < TOP - 1; y += 1) put(x, y, z, `cloth_banner_curtain_rust${y === FLOOR + 4 ? "_hem" : ""}[facing=${facing}]`);
  }
  put(X1 - 1, FLOOR + 4, AISLE[1], "wa_shoji_lit_exit[facing=west]"); // over the exit, inside
}

// ---- The projection booth over the back of the hall: a floor on a beam, a front wall with the port, a ladder up ----
function booth(map) {
  const put = (x, y, z, state) => map.set(x, y, z, state);
  const [north, south] = [Z0 + 1, WALL - 1], front = ROWS[2], pz = CINEMA.lens[2];
  for (let x = front; x < X1; x += 1) for (let z = north; z <= south; z += 1) put(x, BOOTH, z, x === front ? "stripped_dark_oak_log[axis=z]" : "dark_oak_planks");
  for (let z = north; z <= south; z += 1) for (let y = BOOTH + 1; y <= TOP; y += 1) {
    if (z === pz && y === BOOTH + 1) { put(front, y, z, null); continue; } // the port the picture is thrown through
    put(front, y, z, (z === pz - 2 || z === pz + 2) && y === BOOTH + 2 ? "wa_koshi[facing=west]" : y === TOP ? "stripped_dark_oak_log[axis=z]" : "dark_oak_planks");
  }
  for (let y = FLOOR + 2; y <= BOOTH + 1; y += 1) put(X1 - 1, y, north, "ladder[facing=south]"); // through a hole in the floor
  // Inside: the projector at the port, reels and tins of film, a stool, a lamp.
  put(front + 1, BOOTH + 1, pz, "wa_projector[facing=west]");
  put(front + 1, BOOTH + 1, pz - 2, "wa_reel[facing=west]"); put(front + 1, BOOTH + 1, pz + 2, "wa_reel[facing=west]");
  put(front + 1, TOP, pz, "lantern[hanging=true]"); // over the projector
  put(X1 - 1, BOOTH + 1, pz - 1, "cup_film_cans"); put(X1 - 1, BOOTH + 1, pz + 1, "wa_stool"); put(X1 - 1, BOOTH + 1, south, "wa_andon");
}

// ---- The lobby: one room under the hall's south wall and the porch, nine blocks wide and four deep ----
function lobby(map) {
  const put = (x, y, z, state) => map.set(x, y, z, state);
  const hallDoor = [ROWS[1] - 1, ROWS[1]];
  // The doorway into the hall, at the aisle, a dark curtain over its top.
  for (const x of hallDoor) { for (let y = FLOOR + 1; y <= FLOOR + 2; y += 1) put(x, y, WALL, null); put(x, FLOOR + 3, WALL, "cloth_banner_curtain_black[facing=south]"); }
  // Oak under the feet; a ceiling of light boards between dark battens, a beam where the wall of the hall stands over it.
  for (let x = X0 + 1; x < X1; x += 1) for (let z = WALL + 1; z < FRONT; z += 1) {
    put(x, FLOOR, z, "oak_planks");
    put(x, LOBBY, z, z === Z1 ? "stripped_dark_oak_log[axis=x]" : (x - X0) % 3 === 0 ? "stripped_dark_oak_log[axis=z]" : "birch_planks");
  }
  // A red runner from the front door to the hall.
  for (let z = WALL + 2; z < FRONT; z += 1) for (let x = DOOR0; x <= DOOR1; x += 1) put(x, FLOOR + 1, z, "red_carpet");
  for (let x = hallDoor[0]; x < DOOR0; x += 1) for (let z = WALL + 1; z <= WALL + 2; z += 1) put(x, FLOOR + 1, z, "red_carpet");
  // In the corner by the hall: the popcorn machine and a drinks machine side by side, room before them, bamboo by the doorway.
  const west = X0 + 1, south = FRONT - 1;
  put(west, FLOOR + 1, WALL + 1, "wa_vending_popcorn_low[facing=south]"); put(west, FLOOR + 2, WALL + 1, "wa_vending_popcorn_top[facing=south]");
  put(west + 1, FLOOR + 1, WALL + 1, "wa_vending_red_low[facing=south]"); put(west + 1, FLOOR + 2, WALL + 1, "wa_vending_red_top[facing=south]");
  put(west + 2, FLOOR + 1, WALL + 1, "potted_bamboo");
  // Along the west wall towards the front the snack counter, shelves over it.
  for (const z of [south - 1, south]) put(west, FLOOR + 1, z, "wa_bar[facing=east]");
  put(west, FLOOR + 2, south - 1, "cup_popcorn"); put(west, FLOOR + 2, south, "cup_wa_mikan");
  put(west, FLOOR + 3, south - 1, "wa_shelf_jars[facing=east]"); put(west, FLOOR + 3, south, "wa_shelf_tins[facing=east]");
  // A bench to wait on, its back to the front wall, a paper lamp beside it, bamboo by the door.
  ["right", "mid", "left"].forEach((part, i) => put(west + 1 + i, FLOOR + 1, south, `ny_bench_${part}[facing=north]`));
  put(west + 4, FLOOR + 1, south, "wa_andon"); put(DOOR0 - 1, FLOOR + 1, south, "potted_bamboo");
  // The cashier's desk behind the ticket window and the cashier's stool; a cherry branch in a vase in the far corner, a clock.
  put(PX1 - 1, FLOOR + 1, south, "wa_bar[facing=south]"); put(PX1 - 1, FLOOR + 2, south, "cup_wa_ledger[facing=north]"); put(PX1 - 1, FLOOR + 1, south - 1, "wa_stool");
  put(X1 - 1, FLOOR + 1, WALL + 1, "wa_vase_cherry");
  put(X1 - 1, FLOOR + 4, WALL + 2, "wa_clock_a[facing=west]");
  // Light: red lanterns under the ceiling, lamps on the walls over the bench and the counter.
  for (const [x, z] of [[west + 2, WALL + 2], [DOOR0, Z1], [DOOR1 + 1, WALL + 1]]) put(x, LOBBY - 1, z, "wa_chochin_red");
  put(west + 2, FLOOR + 4, south, "wa_chochin_sconce[facing=north]"); put(PX1 - 1, FLOOR + 4, Z1, "wa_chochin_sconce[facing=west]");
  // A band of paper panels under the beam of the two long walls, where no door is and nothing else hangs.
  for (let x = west; x < X1; x += 1) {
    if (x < hallDoor[0] || x > hallDoor[1]) put(x, FLOOR + 4, WALL + 1, "wa_panel_light[facing=south]");
    if ((x < DOOR0 || x > DOOR1) && !map.name(x, FLOOR + 4, south)) put(x, FLOOR + 4, south, "wa_panel_light[facing=north]");
  }
}

// ---- The yard: level with the floor, stepping stones to the door, a bench round the trunk of the cherry, a stone lantern ----
function yard(map) {
  const south = FRONT + 2, west = X0 + 1, east = PX1 + 1;
  for (let x = west; x <= east; x += 1) for (let z = FRONT + 1; z <= south; z += 1) {
    if (TREE.test(map.name(x, FLOOR, z) ?? "")) continue; // a root of the cherry
    for (let y = FLOOR - 2; y < FLOOR; y += 1) if (!map.name(x, y, z)) map.set(x, y, z, "dirt");
    map.set(x, FLOOR, z, z === south ? "polished_andesite" : "grass_block");
    for (let y = FLOOR + 1; y <= FLOOR + 3; y += 1) { const n = map.name(x, y, z); if (n && !TREE.test(n) && !/^(bulb|wa_chochin|board_)/.test(n)) map.set(x, y, z, null); }
  }
  for (let x = DOOR0; x <= east; x += 1) map.set(x, FLOOR + 1, FRONT + 1, "ny_stones_carpet"); // from the lane to the door
  // The cherry leans over the west end of the yard: a bench against its trunk looks out over the yard; behind the trunk, on its
  // root, the stone lantern and a stone basin, as in the corner of a garden; petals on the snow.
  const trunk = [...Array(east - west + 1).keys()].map((i) => west + i).filter((x) => TREE.test(map.name(x, FLOOR + 1, FRONT + 1) ?? "")).at(-1) ?? west;
  map.set(trunk + 1, FLOOR + 1, FRONT + 1, "ny_bench_right[facing=east]"); map.set(trunk + 1, FLOOR + 1, south, "ny_bench_left[facing=east]");
  map.set(west, FLOOR + 1, south, "wa_toro"); map.set(west, FLOOR + 1, FRONT + 1, "wa_tsukubai");
  for (const [x, z, n] of [[trunk + 2, south, 3], [trunk + 3, south, 2], [trunk + 2, FRONT + 1, 2]]) if (!map.name(x, FLOOR + 1, z)) map.set(x, FLOOR + 1, z, `pink_petals[flower_amount=${n},facing=east]`);
}
