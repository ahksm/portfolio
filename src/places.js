// Where things are in the world, in block coordinates (a block is centred on whole numbers,
// y is the block's own height, so someone standing on block y has their feet at y + 0.5).
// work/map/*.mjs build these places, src/features/*.js put life into them.
// yaw: degrees as in the game, 0 = south (+z), 90 = west (-x), 180 = north (-z), 270 = east (+x).
export const SPAWN = { feet: [1, 52.55, 4], yaw: 180 };

// Everywhere a visitor can be in one click: the hotbar (entries with a `section`, in this order),
// the compass and /tp. { id, name, text (what is there, one line), icon (item texture), feet, yaw, section }.
export const WARPS = [
  { id: "owner", section: "about", icon: "name_tag", feet: [4, 49.5, -8], yaw: 180,
    name: { en: "About Me", ru: "Обо мне" }, text: { en: "The New Year tree on the plaza. akasymov stands beside it.", ru: "Ёлка на площади, рядом стоит сам akasymov." } },
  { id: "projects", section: "projects", icon: "item_frame", feet: [-11, 49.5, 0], yaw: 90,
    name: { en: "Projects", ru: "Проекты" }, text: { en: "Seven houses around the plaza, one for every project.", ru: "Семь домов вокруг площади, по одному на проект." } },
  { id: "mine", section: "experience", icon: "minecart", feet: [10, 35.5, 2], yaw: 90,
    name: { en: "Experience", ru: "Опыт работы" }, text: { en: "The career mine: ride a minecart past every job.", ru: "Шахта карьеры: вагонетка едет мимо каждой работы." } },
  { id: "forge", section: "skills", icon: "diamond_pickaxe", feet: [24, 35.5, 5], yaw: 90,
    name: { en: "Skills", ru: "Навыки" }, text: { en: "The forge cave. Every ore is a skill.", ru: "Кузница в пещере. Каждая руда — навык." } },
  { id: "tower", section: "contact", icon: "writable_book", feet: [1, 80.5, 33], yaw: 180,
    name: { en: "Contact", ru: "Контакты" }, text: { en: "The top of the tower: contacts, fireworks and elytra.", ru: "Вершина башни: контакты, салют и элитры." } },
  { id: "commits", section: "github", icon: "diamond", feet: [0, 18.5, -8], yaw: 180,
    name: { en: "Commits", ru: "Коммиты" }, text: { en: "A wall of ore deep below: one block for every day on GitHub.", ru: "Стена из руды глубоко внизу: каждый день на GitHub — один блок." } },
  { id: "spawn", icon: "campfire", feet: SPAWN.feet, yaw: SPAWN.yaw,
    name: { en: "Spawn", ru: "Спавн" }, text: { en: "Where everything begins.", ru: "Здесь всё начинается." } }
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

// ---- Mini-games ----
// Parkour: checkpoints in order, start first, finish last (feet), and how far below them a fall counts.
export const PARKOUR = { checkpoints: [], fall: 4 };
// The dropper: where one jumps, the water to land in, the levels from top to bottom.
export const DROPPER = { start: [0, 52.5, 0], water: [1, 19, 4] };
// TNT run: floors of sand that fall away under the feet. Corners of the floors, top floor first.
export const TNTRUN = { start: [0, 30.5, 0], floors: [], exit: { feet: [0, 49.5, 0], yaw: 0 } };
// The shooting range for snowballs: where one stands, where the targets move ([from, to]).
export const RANGE = { feet: [0, 49.5, 0], yaw: 0, targets: [] };
// Lucky blocks: places of the blocks.
export const LUCKY = [];
// The cat café: middle of the room, places to sit on ({ feet, yaw }), the bowl of fish.
export const CATS = { feet: [0, 49.5, 0], yaw: 0, spots: [], bowl: null };
// The portal to childhood (old textures): corners of the opening, and where one comes out.
export const PORTAL = { from: [0, 50, 0], to: [1, 52, 0], feet: [0, 49.5, 2], yaw: 0 };
// The shrine of old horror stories: the block to light.
export const SHRINE = { at: [0, 20, 0], feet: [0, 18.5, 4], yaw: 180 };
