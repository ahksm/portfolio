// Where things are in the world, in block coordinates (a block is centred on whole numbers,
// y is the block's own height, so someone standing on block y has their feet at y + 0.5).
// work/map/*.mjs build these places, src/features/*.js put life into them.
// yaw: degrees as in the game, 0 = south (+z), 90 = west (-x), 180 = north (-z), 270 = east (+x).
export const SPAWN = { feet: [1, 52.55, 4], yaw: 180 };

// Places the compass and /tp know: { id, name, icon (item texture), feet, yaw }.
export const WARPS = [
  { id: "spawn", name: { en: "Spawn", ru: "Спавн" }, icon: "campfire", feet: SPAWN.feet, yaw: SPAWN.yaw }
];

// The owner of the portfolio, who greets visitors. feet, yaw.
export const OWNER = { feet: [4, 49.5, -11], yaw: 0 };

// The New Year tree: foot of the trunk and the star on top.
export const TREE = { at: [1, 50, -14], star: [1, 68, -14] };

// A blank wall for the countdown to New Year: centre of the face, size in blocks, yaw it faces.
export const COUNTDOWN = { at: [1, 56, -19], width: 9, height: 3, yaw: 0 };

// One house for every project of src/portfolio.js: where the villager stands, where the sign hangs
// (middle of the text, yaw it faces), where a visitor arrives.
export const HOUSES = [
  { project: "sorevis", villager: { feet: [-14, 49.5, 0], yaw: 270 }, sign: { at: [-14, 53, 2], yaw: 270 }, door: { feet: [-11, 49.5, 0], yaw: 90 } }
];

// The forge under the eastern house. ores: one block to mine for every skill group, in the order of portfolio.skills.
export const FORGE = { feet: [24, 35.5, 5], yaw: 90, ores: [] };

// The career mine in the hollow of the island. path: the rails in travel order ([x, y, z] of each rail block);
// stations: { job: index in portfolio.experience, rail: index in path, sign: { at, yaw } }, oldest job first;
// board: where the cart waits; exit: where the visitor gets out at the end.
export const MINE = { board: { feet: [10, 35.5, 2], yaw: 90 }, path: [], stations: [], exit: { feet: [1, 49.5, 20], yaw: 180 } };

// The wall of commits: lower left corner of 53 x 7 blocks (weeks x days), right: the direction of time.
export const COMMITS = { at: [-26, 20, -20], right: [1, 0, 0], feet: [0, 18.5, -8], yaw: 180 };

// The tower: the top platform, the elytra, the launch button and where rockets start.
export const TOWER = { feet: [1, 80.5, 33], yaw: 180, elytra: [1, 80, 30], button: [3, 81, 30], rockets: [[1, 100, 33]] };

// Twelve hidden presents: at = block of the chest, yaw = where its lock points.
export const PRESENTS = [];

// Animals and snowmen: { kind: "fox" | "cat" | "wolf" | "rabbit" | "parrot" | "snow_golem" | ..., feet, yaw, roam: radius }.
export const ANIMALS = [{ kind: "fox", feet: [-12, 49.5, -8], yaw: 0, roam: 4 }];

// Blocks that answer to a click; ids are those of map.dynamic(). Doors: { id, at, sound }, bell, jukebox, campfires,
// noteblocks in playing order: [{ at, note }].
export const DOORS = [];
export const BELL = null;
export const JUKEBOX = null;
export const NOTEBLOCKS = [];
