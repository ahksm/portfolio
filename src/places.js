// Where things are in the world, in block coordinates (a block is centred on whole numbers,
// y is the block's own height, so someone standing on block y has their feet at y + 0.5).
// work/map/*.mjs build these places, src/features/*.js put life into them.
// yaw: degrees as in the game, 0 = south (+z), 90 = west (-x), 180 = north (-z), 270 = east (+x).
export const SPAWN = { feet: [0.5, 52.55, 4], yaw: 180 }; // half a block beside the middle: from there both countdowns are in view

// Everywhere a visitor can be in one click: the hotbar (entries with a `section`, in this order),
// the compass and /tp. secret: in neither, only something on the island takes one there. { id, name, text (what is there, one line), icon (item texture), feet, yaw, pitch (minus is up), section, game }.
export const WARPS = [
  { id: "owner", section: "about", icon: "name_tag", feet: [1, 49.5, -10.4], yaw: 205, pitch: -6,
    name: { en: "About Me", ru: "Обо мне" }, text: { en: "I'm by the New Year tree on the plaza, come say hi.", ru: "Я стою у ёлки на площади, подходите." } },
  { id: "projects", section: "projects", icon: "item_frame", feet: [-9, 51.5, 4], yaw: 90, pitch: -4,
    name: { en: "Projects", ru: "Проекты" }, text: { en: "The houses around the plaza are my projects. One is still free, it could be yours.", ru: "Дома вокруг площади — мои проекты. Один пока свободен, можно занять." } },
  { id: "mine", section: "experience", icon: "minecart", feet: [11.6, 34.5, 1], yaw: 104, pitch: 14,
    name: { en: "Experience", ru: "Опыт работы" }, text: { en: "Hop in the minecart, it takes you past every place I've worked.", ru: "Садитесь в вагонетку: она едет мимо всех мест, где я работал." } },
  { id: "forge", section: "skills", icon: "diamond_pickaxe", feet: [19, 34.5, 4], yaw: 270,
    name: { en: "Skills", ru: "Навыки" }, text: { en: "A hall of ores in the cave. Every ore is a skill, mine any of them.", ru: "Зал с рудами в пещере. Каждая руда — навык, добывайте любую." } },
  { id: "tower", section: "contact", icon: "writable_book", feet: [4, 80.5, 29], yaw: 0,
    name: { en: "Contact", ru: "Контакты" }, text: { en: "At the top of the tower, next to the fireworks button and the elytra.", ru: "На вершине башни, там же кнопка салюта и элитры." } },
  { id: "commits", section: "github", icon: "diamond", feet: [22, 28.5, -13.2], yaw: 190, pitch: 8,
    name: { en: "Commits", ru: "Коммиты" }, text: { en: "A wall of ore: one block for every day on GitHub.", ru: "Стена из руды: каждый день на GitHub — один блок." } },
  { id: "spawn", icon: "campfire", feet: SPAWN.feet, yaw: SPAWN.yaw,
    name: { en: "Spawn", ru: "Спавн" }, text: { en: "This is where you spawned.", ru: "Здесь вы появились." } },
  { id: "cats", game: true, icon: "cod", feet: [1, 52.5, 30], yaw: 0,
    name: { en: "Cat Café", ru: "Котокафе" }, text: { en: "Cats live here. Give one a fish from the bowl and it will follow you.", ru: "Тут живут кошки. Дайте одной рыбу из миски, и она пойдёт за вами." } },
  { id: "garden", icon: "bamboo", feet: [38, 52.5, 29], yaw: 232, pitch: 14,
    name: { en: "Hot Spring", ru: "Горячий источник" }, text: { en: "Warm water at the edge of the island, with foxes sitting in it.", ru: "Тёплая вода на краю острова, в ней сидят лисы." } },
  { id: "playlist", icon: "music_disc_cat", feet: [26, 55.5, 35], yaw: 0,
    name: { en: "Music Room", ru: "Музыкальная комната" }, text: { en: "Tracks I like, from my Yandex Music playlist.", ru: "Треки, которые мне нравятся, из моего плейлиста в Яндекс Музыке." } },
  { id: "cinema", icon: "painting", feet: [-17, 50.5, -44], yaw: 90,
    name: { en: "Cinema", ru: "Кинозал" }, text: { en: "My watchlist: anime, series and films I've watched, am watching or plan to watch.", ru: "Мой вотчлист: аниме, сериалы и фильмы — что посмотрел, что смотрю и что в планах." } },
  { id: "montix", icon: "brush", feet: [-14.6, 49.5, -12.6], yaw: 165, pitch: -6,
    name: { en: "AI Pictures", ru: "ИИ-картины" }, text: { en: "Write at the lectern in the Montix house what to draw, and the picture hangs on its wall.", ru: "Напишите на кафедре в доме Montix, что нарисовать, и картина повиснет на стене." } },
  { id: "builds", icon: "brick", feet: [27, 48.5, -38], yaw: 218, pitch: -10,
    name: { en: "AI Builder", ru: "ИИ-строитель" }, text: { en: "Tell the AI what to build and watch it rise on an empty plot. You can save it to the gallery.", ru: "Скажите ИИ, что построить, и смотрите, как это вырастет на пустой площадке. Постройку можно сохранить в галерею." } },
  { id: "parkour", game: true, icon: "feather", feet: [-21.6, 53.1, 17], yaw: 90,
    name: { en: "Parkour", ru: "Паркур" }, text: { en: "Forty jumps along the edge of the island and over the roofs to the tower, against the clock.", ru: "Сорок прыжков по краю острова и крышам до самой башни, на время." } },
  { id: "dropper", game: true, icon: "water_bucket", feet: [1, 45.5, -40], yaw: 180,
    name: { en: "Dropper", ru: "Дроппер" }, text: { en: "Jump down the shaft and aim for the water at the bottom. Three levels.", ru: "Прыгаете в шахту и целитесь в воду внизу. Три уровня." } },
  { id: "tntrun", game: true, icon: "tnt_minecart", feet: [13, 30.5, 1], yaw: 270,
    name: { en: "TNT Run", ru: "TNT Run" }, text: { en: "The floor falls away under your feet, and the last one to fall wins.", ru: "Пол проваливается под ногами, выигрывает тот, кто упал последним." } },
  { id: "range", game: true, icon: "snowball", feet: [4, 51.5, -52], yaw: 180,
    name: { en: "Snowball Range", ru: "Снежный тир" }, text: { en: "Throw snowballs at targets over the void. You have thirty seconds.", ru: "Кидаете снежки по мишеням над пустотой, на всё тридцать секунд." } },
  { id: "lucky", game: true, icon: "gold_nugget", feet: [6.4, 49.5, 14.2], yaw: 318,
    name: { en: "Lucky Blocks", ru: "Лаки-блоки" }, text: { en: "Ten of them around the island. Break one and see what you get.", ru: "Десять штук по всему острову. Разбейте и посмотрите, что выпадет." } },
  { id: "shrine", game: true, secret: true, icon: "redstone", feet: [-5, 28.5, 33], yaw: 0,
    name: { en: "???", ru: "???" }, text: { en: "There is nothing here.", ru: "Здесь ничего нет." } },
  { id: "cases", secret: true, icon: "item_frame", feet: [-11, 49.5, 11.5], yaw: 222, pitch: 4, // the arrows of the signposts lead here
    name: { en: "Glass Cases", ru: "Витрины" }, text: { en: "Seven of the projects in miniature.", ru: "Семь проектов в миниатюре." } }
];

// The owner of the portfolio, who greets visitors. feet, yaw.
// He is in full view from the end of the north bridge and from the warp "owner": the lantern beside the street stands left of that line.
export const OWNER = { feet: [5, 49.5, -17], yaw: 31 };

// The New Year tree: foot of the trunk and the star on top.
export const TREE = { at: [12, 50, -27], star: [12, 66, -27] };

// The clock over the way to the winter square, one face to the plaza and one to the square: how long until New Year
// and until the owner's birthday. Middle of the first face, size in blocks, yaw it faces; back: the other face.
export const COUNTDOWN = { at: [1, 59, -11.49], width: 9, height: 5, yaw: 0, back: [1, 59, -12.51] };

// One house for every project of src/portfolio.js: where the villager stands, the blank board for
// the sign (at: the middle of its face, width and height in blocks, yaw it faces), where a visitor arrives
// (door; view: where /#tp=<project> puts one instead, if the door is too close to the house to see it).
// A glass case for every house but that of Genesis, which is one itself: what the project is about, in miniature, three blocks
// wide and two deep. at: the block in the middle of its back row, face: where one stands to look into it.
// One rule for all of them: they stand in the beds round the pavilion where visitors arrive, two on each side of it or one, never
// before its bridges, and each has its back to the pavilion and its face to the street or the square with its house. So nobody has
// to walk round one, and no door, board or villager is behind one. Before the houses they stood in doorways and on the edge of streets.
export const STANDS = [
  { project: "montix", at: [-6, 50, 0], face: [-1, 0] }, { project: "sorevis", at: [-6, 50, 8], face: [-1, 0] }, // the west street
  { project: "kartext", at: [-3, 50, 11], face: [0, 1] }, // the south street
  { project: "ayalito", at: [8, 50, 8], face: [1, 0] }, { project: "ironlab", at: [8, 50, 0], face: [1, 0] }, // the east street
  { project: "anilay", at: [5, 50, -3], face: [0, -1] }, { project: "smari", at: [-3, 50, -3], face: [0, -1] } // the way to the winter square
];

// The house of "yours" is free: it leads to the contacts.
export const HOUSES = [
  { project: "sorevis", villager: { feet: [-17, 49.5, 1], yaw: 270 }, sign: { at: [-18.23, 57.53, 4], width: 4.8, height: 1.8, yaw: 270 }, door: { feet: [-13.2, 49.5, 4], yaw: 90 } },
  { project: "ayalito", villager: { feet: [18, 50.5, 8], yaw: 90 }, sign: { at: [17.49, 55.5, 6], width: 5, height: 2, yaw: 90 }, door: { feet: [16, 49.5, 6], yaw: 270 } },
  { project: "anilay", villager: { feet: [-5, 49.5, -33], yaw: 315 }, sign: { at: [-2, 58.53, -35.23], width: 2.9, height: 1.8, yaw: 0 }, door: { feet: [-1, 49.5, -26], yaw: 176 } },
  { project: "smari", villager: { feet: [-7, 49.5, -16], yaw: 270 }, sign: { at: [-6.23, 55.19, -17], width: 2.7, height: 1.1, yaw: 270 }, door: { feet: [-3.6, 49.5, -16.6], yaw: 90 } }, // a stall on the northern square
  { project: "montix", villager: { feet: [-15, 49.5, -10], yaw: 315 }, sign: { at: [-13.81, 54.52, -14.81], width: 4.7, height: 1.8, yaw: 315 }, door: { feet: [-11, 49.5, -11], yaw: 135 } },
  { project: "ironlab", villager: { feet: [18, 49.5, -1], yaw: 90 }, sign: { at: [21.49, 52, 1], width: 5, height: 1, yaw: 90 }, door: { feet: [17, 49.5, 1], yaw: 270 } },
  { project: "kartext", villager: { feet: [-8, 49.5, 17], yaw: 180 }, sign: { at: [-11, 53, 17.49], width: 5, height: 1, yaw: 180 }, door: { feet: [-12, 49.5, 16.2], yaw: 0 }, view: { feet: [-14, 49.5, 9.5], yaw: 340, pitch: -8 } },
  { project: "yours", villager: { feet: [9, 49.5, 15], yaw: 180 }, sign: { at: [12, 55, 15.49], width: 5, height: 1, yaw: 180 }, door: { feet: [12, 49.5, 13], yaw: 0 } },
  { project: "genesis", villager: { feet: [40, 55.5, -17.4], yaw: 75 }, sign: { at: [40.49, 59, -13], width: 5, height: 1, yaw: 90 }, door: { feet: [38, 55.5, -13], yaw: 270 } }
];

// Genesis on the eastern slope: a savanna under glass. middle: its ground under the top of the dome; floor: the boards of the
// gallery around it; ladder: the gate in the rail with rungs below it; telescope: the block it stands in.
export const GENESIS = { middle: [55, 50, -13], floor: 55, ladder: [56, 56, -5], telescope: [64, 56, -13] };

// The forge under the eastern house. ores: one block to mine for every skill group, in the order of portfolio.skills.
// sign: over the arch; stack: at the end of the hall.
export const FORGE = {
  feet: [19, 34.5, 4], yaw: 270, sign: { at: [20.49, 41, 4], width: 6.6, height: 1.8, yaw: 90 }, stack: { at: [38.49, 39, 4], width: 3, height: 3, yaw: 90 },
  ores: [[24, 36, 0], [24, 36, 8], [28, 36, 0], [28, 36, 8], [32, 36, 0], [32, 36, 8], [36, 36, 0], [36, 36, 8]]
};

// The career mine in the hollow of the island. path: the rails in travel order ([x, y, z] of each rail block);
// stations: { job: index in portfolio.experience (or project: its slug), rail: index in path where the cart slows down, set: the little
// stage beside the rails (both corners of its floor), open: the side that faces the rails, sign: { at, width, height, yaw } },
// oldest job first; board: where the cart waits; exit: where the visitor gets out at the end.
// The rails run straight from corner to corner and climb or fall evenly in between.
function track(corners) {
  const rails = [corners[0]];
  corners.slice(1).forEach(([x, y, z], i) => {
    const [a, b, c] = corners[i], n = Math.abs(x - a) + Math.abs(z - c);
    for (let k = 1; k <= n; k += 1) rails.push([a + ((x - a) * k) / n, b + Math.round(((y - b) * k) / n), c + ((z - c) * k) / n]);
  });
  return rails;
}
const RAILS = track([
  [9, 35, 1], [9, 35, -1], [9, 24, -12], [9, 24, -13], // down through the shelf of the cave: the first drop
  [2, 24, -13], [2, 24, -11], [-2, 24, -11], [-2, 24, -13], [-10, 22, -13], [-13, 22, -13], // along the wall of commits
  [-13, 22, -2], [-13, 18, 2], [-13, 19, 4], [-13, 19, 12], [-11, 19, 12], [-11, 19, 17], // the western wall
  [-9, 18, 17], [-1, 18, 17], [-1, 18, 15], [1, 18, 15], [1, 18, 17], [3, 17, 17], [12, 17, 17], [12, 17, 15], [12, 11, 9], [12, 11, 6], [10, 11, 6], [10, 11, 2], [12, 11, 2], [12, 11, 1], [12, 8, -2], [12, 8, -9], // south and down again
  [-8, 6, -9], [-11, 6, -9], [-11, 6, 4], [13, 6, 4], [15, 8, 4], [17, 8, 4], // across the lake
  [17, 8, 5], [17, 13, 10], [18, 13, 10], [27, 22, 10], [27, 22, 11], [27, 22, 17], [27, 22, 18], [26, 22, 18], [18, 30, 18], [17, 30, 18], [17, 30, 19], [17, 28, 21], [17, 28, 24], [17, 33, 29], [17, 33, 30], // up in a spiral, one more drop
  [16, 33, 30], [8, 41, 30], [7, 42, 30], [7, 42, 29], [7, 50, 21], [7, 50, 16] // and out on the plaza
]);
const at = (x, z) => RAILS.findIndex((r) => r[0] === x && r[2] === z);
export const MINE = {
  board: { feet: [11, 34.5, 1], yaw: 90 }, path: RAILS,
  stations: [
    { job: 6, rail: at(-13, -6), set: [[-21, 21, -9], [-15, 21, -3]], open: "east", sign: { at: [-14.49, 26.5, -6], width: 7, height: 2, yaw: 270 } },
    { job: 5, rail: at(-13, 8), set: [[-21, 18, 5], [-15, 18, 11]], open: "east", sign: { at: [-14.49, 23.5, 8], width: 7, height: 2, yaw: 270 } },
    { job: 4, rail: at(-5, 17), set: [[-8, 17, 19], [-2, 17, 24]], open: "north", sign: { at: [-5, 22.5, 18.49], width: 7, height: 2, yaw: 180 } },
    { job: 3, rail: at(5, 17), set: [[2, 16, 19], [8, 16, 24]], open: "north", sign: { at: [5, 21.5, 18.49], width: 7, height: 2, yaw: 180 } },
    { job: 2, rail: at(0, -9), set: [[-3, 6, -16], [3, 6, -11]], open: "south", sign: { at: [0, 11.5, -10.49], width: 7, height: 2, yaw: 0 } },
    { job: 1, rail: at(-4, 4), set: [[-7, 5, 6], [-1, 5, 11]], open: "north", sign: { at: [-4, 10.5, 5.49], width: 7, height: 2, yaw: 180 } },
    { job: 0, rail: at(6, 4), set: [[3, 5, -3], [9, 5, 2]], open: "south", sign: { at: [6, 10.5, 2.51], width: 7, height: 2, yaw: 0 } },
    // Two projects of his own, on the way up.
    { project: "smari", rail: at(27, 14), set: [[19, 21, 11], [25, 21, 17]], open: "east", sign: { at: [25.51, 26.5, 14], width: 7, height: 2, yaw: 270 } },
    { project: "genesis", rail: at(17, 22), set: [[19, 27, 19], [25, 27, 25]], open: "west", sign: { at: [18.49, 32.5, 22], width: 7, height: 2, yaw: 90 } }
  ],
  entrance: { feet: [19, 49.5, -15], yaw: 270 }, // before the gate in the north-east, the way down on foot
  exit: { feet: [5, 49.5, 17], yaw: 90 },
  lift: [-18, 12] // x and z of the column of bubbles: from a grotto behind the lake up into the well on the west street (work/map/87-well.mjs)
};

// What is told at a station: { company, role, dates, bullets, page: what to open }.
export const stationOf = (portfolio, { job, project }) => {
  if (job !== undefined) return { ...portfolio.experience[job], page: ["experience", `job-${job}`] };
  const { title, role, ride } = portfolio.projects.find(({ slug }) => slug === project);
  return { company: title, role, bullets: ride, page: ["projects", project] };
};

// Signposts where the ways part, as they stand in a street: a post with arrows and a lamp on top (work/map/88-guides.mjs).
// at: the block of the post's foot. Every arrow: to: a place of WARPS, yaw: where its point looks (0 south, 90 west, 180 north,
// 270 east, or half way between), up: its lower edge above the ground, long: from the middle of the post to the point.
// The lowest arrows hang at 1.875, over the head of whoever walks below them. Whoever clicks an arrow is led there.
const GLASS = { en: "Glass cases", ru: "Витрины" }; // they look away from whoever comes down from the spawn (STANDS)
export const GUIDES = [
  { at: [-4, 50, -13], arrows: [ // where the west street leaves the main one, before the stairs of the spawn
    { to: "dropper", yaw: 180, up: 2.75, long: 1.6, words: { en: "Dropper", ru: "Дроппер" } },
    { to: "mine", yaw: 270, up: 2.75, long: 1.9, words: { en: "Mine, skills", ru: "Шахта, навыки" } }, { to: "parkour", yaw: 90, up: 2.75, long: 1.5, words: { en: "Parkour", ru: "Паркур" } },
    { to: "tntrun", yaw: 270, up: 2.3125, long: 1.9, words: { en: "TNT Run, commits", ru: "TNT Run, коммиты" } }, { to: "cases", yaw: 45, up: 2.3125, long: 1.5, words: GLASS }, { to: "range", yaw: 180, up: 2.3125, long: 1.75, words: { en: "Snowball range", ru: "Снежный тир" } },
    { to: "tower", yaw: 315, up: 1.875, long: 1.5, words: { en: "Contact", ru: "Контакты" } }, { to: "builds", yaw: 225, up: 1.875, long: 1.75, words: { en: "AI builder", ru: "ИИ-строитель" } }
  ] },
  { at: [14, 35, 1], arrows: [ // at the foot of the stair into the station
    { to: "mine", yaw: 90, up: 2.3125, long: 1.9, words: { en: "Cart: experience", ru: "Вагонетка: опыт" } }, { to: "forge", yaw: 270, up: 2.3125, long: 1.6, words: { en: "Skills", ru: "Навыки" } },
    { to: "commits", yaw: 135, up: 1.875, long: 1.6, words: { en: "Commits", ru: "Коммиты" } }, { to: "tntrun", yaw: 0, up: 1.875, long: 1.6, words: { en: "TNT Run", ru: "TNT Run" } }
  ] },
  { at: [-9, 5, 13], arrows: [ // at the lake of the cave, where the boards turn into the grotto with the bubbles
    { to: "projects", yaw: 90, up: 2.3125, long: 1.9, words: { en: "Way up: bubbles", ru: "Наверх: пузыри" } }
  ] },
  { at: [6, 50, 21], arrows: [ // where the street from the southern stairs of the spawn meets the stairs of the tower
    { to: "tower", yaw: 45, up: 2.75, long: 1.5, words: { en: "Contact", ru: "Контакты" } },
    { to: "garden", yaw: 270, up: 2.3125, long: 1.75, words: { en: "Hot spring", ru: "Источник" } }, { to: "parkour", yaw: 90, up: 1.875, long: 1.6, words: { en: "Parkour", ru: "Паркур" } }
  ] },
  { at: [15, 50, -10], arrows: [ // where the north street meets the one to the gate of the mine
    { to: "mine", yaw: 270, up: 2.75, long: 1.9, words: { en: "Mine, skills", ru: "Шахта, навыки" } }, { to: "range", yaw: 180, up: 2.75, long: 1.75, words: { en: "Snowball range", ru: "Снежный тир" } },
    { to: "builds", yaw: 225, up: 2.3125, long: 1.75, words: { en: "AI builder", ru: "ИИ-строитель" } }, { to: "garden", yaw: 315, up: 2.3125, long: 1.75, words: { en: "Hot spring", ru: "Источник" } },
    { to: "spawn", yaw: 45, up: 1.875, long: 1.5, words: { en: "Spawn", ru: "Спавн" } }
  ] },
  { at: [6, 50, -24], arrows: [ // between the main street and the tree, before the ways to the cinema, the range and the builder part; it hides no name at the end of the street
    { to: "range", yaw: 180, up: 2.75, long: 1.75, words: { en: "Snowball range", ru: "Снежный тир" } }, { to: "cinema", yaw: 120, up: 2.75, long: 1.5, words: { en: "Cinema", ru: "Кинозал" } },
    { to: "builds", yaw: 225, up: 2.3125, long: 1.75, words: { en: "AI builder", ru: "ИИ-строитель" } }, { to: "spawn", yaw: 0, up: 2.3125, long: 1.5, words: { en: "Spawn", ru: "Спавн" } },
    { to: "dropper", yaw: 180, up: 1.875, long: 1.6, words: { en: "Dropper", ru: "Дроппер" } }
  ] },
  { at: [-11, 50, 9], arrows: [ // beside the west street, before the glass case; it leaves the clock free from the door of Kartext
    { to: "parkour", yaw: 45, up: 2.75, long: 1.5, words: { en: "Parkour", ru: "Паркур" } }, { to: "cinema", yaw: 180, up: 2.75, long: 1.5, words: { en: "Cinema", ru: "Кинозал" } },
    { to: "cases", yaw: 90, up: 2.3125, long: 1.5, words: GLASS },
    { to: "tower", yaw: 315, up: 2.3125, long: 1.5, words: { en: "Contact", ru: "Контакты" } }, { to: "mine", yaw: 225, up: 2.3125, long: 1.9, words: { en: "Mine, skills", ru: "Шахта, навыки" } }
  ] },
  { at: [20, 51, 14], arrows: [ // beside the gate of the wood, facing whoever comes up
    { to: "playlist", yaw: 0, up: 2.75, long: 1.5, words: { en: "Music", ru: "Музыка" } }, { to: "mine", yaw: 180, up: 2.75, long: 1.9, words: { en: "Mine, skills", ru: "Шахта, навыки" } },
    { to: "garden", yaw: 0, up: 2.3125, long: 1.75, words: { en: "Hot spring", ru: "Источник" } }, { to: "tower", yaw: 90, up: 2.3125, long: 1.5, words: { en: "Contact", ru: "Контакты" } }
  ] }
];
// The arrows in blocks: how high and thick the board is, how long its point, how thick the post it hangs on.
export const ARROW = { high: 6 / 16, thick: 1.5 / 16, point: 3 / 16, post: 4 / 16 };
// The middle of the board of an arrow (without its point), the length of that board and the way it points, [x, z] per block.
export const arrowBoard = ({ at: [x, y, z] }, { yaw, up, long }) => {
  const turn = (yaw * Math.PI) / 180, way = [-Math.sin(turn), Math.cos(turn)], from = ARROW.post / 2, length = long - ARROW.point - from, mid = from + length / 2;
  return { mid: [x + way[0] * mid, y - 0.5 + up + ARROW.high / 2, z + way[1] * mid], length, way };
};

// What names a part of the island from afar, clicked like an arrow of a signpost (work/map/88-guides.mjs, src/features/guides.js).
// FLAGS: tall flags of cloth on a pole, as they stand before a Japanese shop, the name written from top to bottom: where the way
// to a place turns off, seen from the gates of the spawn or from the last crossing. at: the foot of the pole, yaw: where the
// front faces, side: 1 the cloth hangs to the right of the pole for whoever looks at the front, -1 to the left.
export const FLAGS = [
  { to: "mine", at: [7, 50, -13], yaw: 0, side: 1, colour: "orange", words: { en: "MINE", ru: "ШАХТА" } }, // in the north view, right of the clock
  { to: "parkour", at: [-17, 53, 18], yaw: 270, side: 1, colour: "green", words: { en: "PARKOUR", ru: "ПАРКУР" } }, // in the west view, on the wall beside the steps to its gate
  { to: "playlist", at: [20, 51, 11], yaw: 90, side: 1, colour: "purple", words: { en: "MUSIC", ru: "МУЗЫКА" } } // in the east view, at the gate of the wood
];
// The cloth: how wide and high, how far over the ground it begins, how thick.
export const FLAG = { wide: 1, high: 5.25, low: 2.5, thick: 1 / 16 };
// The middle of the cloth of a flag.
export const flagCloth = ({ at: [x, y, z], yaw, side }) => { const turn = (yaw * Math.PI) / 180, s = (ARROW.post / 2 + FLAG.wide / 2) * side; return [x + Math.cos(turn) * s, y - 0.5 + FLAG.low + FLAG.high / 2, z + Math.sin(turn) * s]; };
// LANDMARKS: a large board on the place itself. at: the middle of its face, name and one line under it. No to: nothing to click.
export const LANDMARKS = [
  { to: "tower", at: [1, 62.5, 26.49], width: 9, height: 2, yaw: 180, name: { en: "Contact", ru: "Контакты" }, what: { en: "Telegram, email, GitHub: at the top", ru: "Telegram, почта, GitHub — наверху" } },
  { to: "mine", at: [19.49, 56.5, -15], width: 5, height: 2, yaw: 90, name: { en: "Mine", ru: "Шахта" }, what: { en: "experience, skills, commits", ru: "опыт, навыки, коммиты" } },
  { to: "dropper", at: [5, 53.5, -32.49], width: 5, height: 2, yaw: 0, name: { en: "Dropper", ru: "Дроппер" }, what: { en: "25 blocks down, three levels", ru: "25 блоков вниз, три уровня" } },
  { at: [-16.49, 55, 12], width: 3, height: 1, yaw: 270, name: { en: "Well", ru: "Колодец" }, what: { en: "bubbles from the cave", ru: "пузыри из пещеры" } }
];
// The board with the map of the island in the pavilion of the spawn, beside its north-western post, turned to whoever arrives:
// the middle of its face, and the height of the floor under it. A click opens the map of M (src/features/overview.js).
export const ISLAND_MAP = { at: [-2, 54.3, 0.4], width: 2, height: 2, yaw: 315, floor: 52.5 };

// The wall of commits: lower left corner of 53 x 7 blocks (weeks x days), right: the direction of time.
export const COMMITS = { at: [-24, 26, -20], right: [1, 0, 0], feet: [22, 28.5, -13.2], yaw: 190 };

// The tower: the top platform, the elytra, the launch button and where rockets start.
export const TOWER = { feet: [4, 80.5, 30], yaw: 180, elytra: [0, 81, 28], button: [6, 82, 28], lectern: [4, 81, 35], telescope: [12, 82, 33], daruma: [11, 82, 37],
  // The boards on the southern wall, as one sees them from left to right: { id, x: its western block }, two blocks wide, the lower one at y.
  wall: { y: 82, z: 37, boards: [{ id: "telegram", x: 8 }, { id: "email", x: 5 }, { id: "github", x: 2 }, { id: "resume", x: -1 }] },
  jump: [4, 80.5, 22], rockets: [[-6, 92, 22], [14, 92, 22], [4, 102, 32]] };

// Twelve hidden presents: at = block of the chest, yaw = where its lock points.
export const PRESENTS = [
  { at: [13, 50, -28], yaw: 180 }, // behind the trunk of the tree
  { at: [-29, 50, -12], yaw: 0 }, // at the far end of the long room of Sorevis
  { at: [30, 55, 17], yaw: 90 }, // in the store of the coffee machines
  { at: [4, 52, -48], yaw: 45 }, // beside the stage of the theatre
  { at: [16, 49, -43], yaw: 0 }, // in the igloo
  { at: [10, 52, -53], yaw: 90 }, // behind the snowballs
  { at: [20, 52, 20], yaw: 270 }, // in the hut
  { at: [39, 49, 16], yaw: 180 }, // behind the bathhouse of the hot spring, on the south-eastern slope
  { at: [10, 35, 3], yaw: 180 }, // at the station of the mine
  { at: [-5, 29, -5], yaw: 180 }, // on the balcony of commits
  { at: [12, 81, 35], yaw: 90 }, // on top of the tower
  { at: [-2, 29, 34], yaw: 180 } // by the shrine
];

// Where the animals live: { kind, feet, yaw, roam (blocks around feet they keep to) }. Each has a home of its own, out of the
// ways people take, at least seven blocks from the next (a young one beside its mother): a herd standing in one place looks
// like a pile. The names go by the order of a kind in this list (src/features/animals.js), hence the comments.
// still: stays where it is, here in the water; name: instead of the next one of its kind; cat: which cat of src/features/cats.js.
export const ANIMALS = [
  { kind: "fox", feet: [32, 54.5, 24], yaw: 230, roam: 4 }, // Alice: the lawn above the hot spring
  { kind: "fox", feet: [-17, 51.63, -29], yaw: 90, roam: 4 }, // Patrick: west of the square, the chicken of the memories has the corner
  { kind: "fox", feet: [15, 52.5, -43], yaw: 180, roam: 4 }, // Spark: the snow by the igloo
  { kind: "snow_golem", feet: [-8, 49.63, -11], yaw: 330, roam: 1.5 }, { kind: "snow_golem", feet: [6, 51.5, -55], yaw: 180, roam: 2 }, // on the square, at the range
  { kind: "rabbit", feet: [48, 47.63, 4], yaw: 0, roam: 3 }, // Fluff: the meadow under the eastern houses
  { kind: "rabbit", feet: [-9, 53.5, 29], yaw: 120, roam: 4 }, // Snowflake: the grass west of the cat café
  { kind: "rabbit", feet: [19, 49.5, -33], yaw: 200, roam: 2 }, // Ears: by the wheat
  { kind: "wolf", feet: [-15, 49.5, -7], yaw: 40, roam: 1.5 }, // Sharik: by the campfire of the western plaza
  { kind: "wolf", feet: [4, 51.5, 38], yaw: 90, roam: 4 }, // Tuzik: the meadow under the tower
  { kind: "parrot", feet: [-20, 54.5, 35], yaw: 0, roam: 2 }, // Kesha, in the music pavilion
  { kind: "axolotl", feet: [-4, 3, -4], yaw: 0, roam: 5 }, { kind: "bat", feet: [0, 30, -14], yaw: 0, roam: 8 }, { kind: "bat", feet: [-14, 24, 10], yaw: 0, roam: 8 },
  { kind: "fox", feet: [46.2, 48.86, 20.6], yaw: 100, still: true, name: { en: "Yuki", ru: "Юки" } }, { kind: "fox_baby", feet: [45.3, 48.98, 19.5], yaw: 70, still: true, name: { en: "Kon", ru: "Кон" } },
  { kind: "rabbit", feet: [45, 49.5, 25], yaw: 140, still: true }, // Carrot, on the warm stones between the bench and the hot spring
  { kind: "wolf_baby", feet: [1, 51.5, 38], yaw: 120, roam: 3 }, // Bobik, beside Tuzik
  { kind: "rabbit_baby", feet: [45, 47.5, 0], yaw: 30, roam: 3 }, // beside Fluff
  { kind: "polar_bear", feet: [25, 48.63, -25], yaw: 200, roam: 2 }, { kind: "polar_bear_baby", feet: [28, 47.5, -26], yaw: 160, roam: 3 }, // the lawn east of the square, their walks end before the gate of the mine
  { kind: "creeper", feet: [14, 53.5, 27], yaw: 90, roam: 2 }, // Gary, round the corner from the dirt hut
  // The cats that do not live in the café.
  // Ginger, the owner's cat, lives beside him by the stone lantern, not on the rink: people cross the ice from its west gap.
  { kind: "cat", cat: "tree", feet: [17, 49.5, -22], yaw: 250, roam: 4 }, { kind: "cat", cat: "owner", feet: [7, 49.5, -15], yaw: 200, roam: 2 },
  { kind: "cat", cat: "houses", feet: [4, 51.5, 23], yaw: 0, roam: 4 }, { kind: "cat", cat: "spawn", feet: [-5, 50.5, 10], yaw: 300, roam: 4 }
];

// The hot spring in the south-east, built by work/map/87-garden.mjs: the bamboo that tips over (one of map.dynamic()).
export const ONSEN = { shishi: [43, 50, 25] };

// The music room under the south-eastern cherry (work/map/88-records.mjs, src/features/playlist.js). box: both corners of the
// house, walls and roof included, its floor at the bottom; door: the lower block of the doorway; turntable: the block of the record
// player; name: the board with the name of the playlist, tracks: the wall with the list, sign: the name over the door
// (at: the middle of its face, width and height in blocks, yaw it faces).
export const RECORDS = {
  box: [[21, 55, 33], [31, 63, 43]], door: [26, 56, 33], turntable: [26, 56, 42],
  name: { at: [21.51, 59.5, 38], width: 7, height: 2, yaw: 270 },
  tracks: { at: [30.49, 58.5, 38], width: 7, height: 3.8, yaw: 90 },
  sign: { at: [26, 59, 32.49], width: 3, height: 1, yaw: 180 }
};

// Blocks that answer to a click; ids are those of map.dynamic(). Doors: { id, at (lower half), ids: both halves,
// states "closed" and "open", sound }, bell, jukebox, campfires, noteblocks from low to high: [{ at, note }].
export const DOORS = [["ironlab", 23, 50, 1], ["yours", 12, 52, 17], ["cats", 1, 53, 28]]
  .map(([id, ...at]) => ({ id, at, ids: [id, `${id}.top`], states: ["closed", "open"], sound: "wooden_door" }));
// The trapdoors nailed over the door of the closed shop.
export const BOARDS = [[-10, 51, 17], [-10, 50, 17]];
export const BELL = { at: [19, 51, -29] };
// The tub with the rod at the stall of smari (src/features/smari.js).
export const FISHING = { tub: [-6, 50, -14] };
export const JUKEBOX = { at: [-17, 55, 38] };
export const NOTEBLOCKS = [1, 3, 5, 6, 8, 10, 11, 13, 15, 16, 17, 18, 20].map((note, i) => ({ at: [-23 + i, 55, 41], note }));
// The music pavilion at the start of the parkour (work/map/86-pavilion.mjs, src/features/pavilion.js), the note blocks and the
// jukebox above are in it. bell: the middle of the lowest of its three layers of cells, the height of the beam it hangs from and
// of its rim; striker: the cell its model is drawn for and the point under the beam it swings about; drums: [x, y, z,
// facing, semitone]; board: over the northern door, one face outwards with the name, one inwards with the count of strikes.
export const PAVILION = {
  bell: { at: [-18, 56, 32], beam: 59, rim: 55.6 }, striker: { at: [-16, 57, 32], pivot: [-16.3, 58.5, 32] },
  drums: [[-20, 55, 27, "east", 2], [-16, 55, 27, "west", 7]], koto: { at: [-20, 55, 38], seat: [-20, 55, 37] },
  board: { at: [-18, 58.5, 23.49], width: 5, height: 2, yaw: 180 }, count: { at: [-18, 58.5, 24.51], width: 5, height: 2, yaw: 0 }
};
// The theatre of Anilay: a beat on the drum draws the curtain, and behind it the next of the scenes is put on the stage
// (src/features/stage.js). The colours of the curtain repeat; the scenes are blocks by their place, the first one is there at the beginning.
export const STAGE = {
  curtain: { from: [-5, 53, -47], to: [1, 56, -47], colours: ["black", "green", "rust"] }, drum: [3, 52, -46],
  scenes: [
    { "-2,53,-48": "cushion_plum", "-3,53,-48": "cup_tea[facing=south]", "-5,53,-49": "andon", "1,53,-49": "andon", "-4,53,-49": "bonsai[facing=south]", "0,53,-49": "cup_vase" }, // somebody will tell a story
    { "-4,53,-49": "taiko[facing=south]", "-2,53,-49": "taiko[facing=south]", "0,53,-49": "taiko[facing=south]", "-3,53,-48": "cushion_rust", "-1,53,-48": "cushion_rust", "-5,53,-48": "andon", "1,53,-48": "andon" }, // three drums
    { "-2,53,-49": "fox_statue[facing=south]", "-4,53,-49": "bamboo[age=1,leaves=large]", "-4,54,-49": "bamboo[age=1,leaves=large]", "-5,53,-49": "bamboo[age=1,leaves=small]", "0,53,-49": "bamboo[age=1,leaves=small]", "1,53,-49": "andesite_wall", "1,54,-49": "andon", "-3,53,-48": "pink_petals[flower_amount=3,facing=east]", "-1,53,-48": "pink_petals[flower_amount=4,facing=north]", "-4,53,-48": "leaf_litter[segment_amount=2,facing=south]", "0,53,-48": "pink_petals[flower_amount=2,facing=west]" }, // a grove with a spirit in it
    { "-3,53,-49": "kotatsu_fruit[facing=south]", "-2,53,-49": "kotatsu_bare[facing=west]", "-2,53,-48": "kotatsu_snacks[facing=north]", "-3,53,-48": "kotatsu_tea[facing=east]", "-4,53,-49": "cushion_indigo", "-1,53,-48": "cushion_ochre", "1,53,-49": "andon", "-5,53,-49": "manga_a[facing=south]", "-5,54,-49": "bonsai[facing=south]", "0,53,-48": "cup_manga" } // winter at home
  ]
};
// The cinema of the watchlist (work/map/89-cinema.mjs, src/features/watchlist.js) between Montix and Anilay: the hall and the
// lobby under one roof (box: outside corners, floor and roof), the porch of the entrance in front of it to the south, as wide as
// the hall and one room with the lobby (porch: its outside corners, the front wall at the second z, door: the x of the doorway),
// the exit of the hall to the lane (exit: x, z of the opening). screen: the picture on the west wall; sign: the board over the
// door; tickets: the plaque over the ticket window beside it; posters: the middle of each picture in its frame and where it
// faces, now: what is being watched, else what is planned; lens: the front of the projector's lens, where its beam starts.
// feet, yaw: at the back of the hall (the warp of the same name).
export const CINEMA = {
  box: [[-25, 49, -48], [-15, 58, -37]], porch: [[-25, -37], [-15, -35]], door: [-18, -17], exit: { x: -15, z: [-42, -41] },
  screen: { at: [-24.49, 53.6, -44], width: 7, height: 5, yaw: 270 },
  sign: { at: [-17.5, 54, -34.47], width: 4, height: 1, yaw: 0 }, tickets: { at: [-16, 52.22, -34.47], width: 0.86, height: 0.4, yaw: 0 },
  posters: [
    { at: [-20, 51.31, -34.455], yaw: 0, now: true }, { at: [-19, 51.31, -34.455], yaw: 0, now: true },
    { at: [-14.455, 51.31, -36], yaw: 270, now: true }, { at: [-14.455, 51.31, -38], yaw: 270, now: true },
    { at: [-18, 51.31, -39.455], yaw: 0, now: false }, { at: [-17, 51.31, -39.455], yaw: 0, now: false }
  ],
  lens: [-17.55, 54.96, -44],
  feet: [-17, 50.5, -44], yaw: 90
};
// Every campfire and where it burns: smoke, crackle, warm hands.
export const CAMPFIRES = [[18, 50, -22], [-16, 50, -6], [-2, 53, 33]];

// ---- Mini-games. They are built by work/map/70-games.mjs; their room is kept free by the files before it. ----
// Parkour: checkpoints in order, start first, finish last (feet), and how far below them a fall counts.
// The jumps between them are in course.js.
export const PARKOUR = {
  checkpoints: [
    { feet: [-25, 54.5, 17], yaw: 25 }, { feet: [-36, 57.5, 20], yaw: 160 }, { feet: [-43, 60.5, 8], yaw: 180 }, { feet: [-44, 65.5, -12], yaw: 270 },
    { feet: [-29, 74.5, -13], yaw: 0 }, { feet: [-29, 76.5, 8], yaw: 300 }, { feet: [-20, 78.5, 13], yaw: 270 }, { feet: [-9, 80.5, 32], yaw: 270 }
  ], fall: 2
};
// The dropper: where one jumps, the water to land in, the shaft that the levels may fill (both corners),
// the bubble lift back to the start.
// It hangs under the northern square. gate: the house over the stairs down to it, at the end of the main street beside the red gate
// of Anilay (work/map/88-gatehouse.mjs): between which posts, the line of its front and that of the wall at its back.
export const DROPPER = {
  start: [1, 45.5, -41], water: [1, 20, -48], shaft: [[-4, 21, -53], [6, 48, -43]], lift: [-2, 19, -42],
  gate: { x: [3, 7], front: -33, back: -36 }
};
// TNT run: floors of sand that fall away under the feet. Corners of the floors, top floor first; the last fall ends in water.
export const TNTRUN = {
  start: [13, 30.5, 1],
  floors: [{ from: [15, 29, -5], to: [27, 29, 7] }, { from: [15, 24, -5], to: [27, 24, 7] }, { from: [15, 19, -5], to: [27, 19, 7] }],
  exit: { feet: [12, 34.5, 1], yaw: 90 }
};
// The shooting range for snowballs: where one stands, the target block on the counter, where the targets move ([from, to]).
export const RANGE = { feet: [4, 51.5, -52], yaw: 180, counter: [3, 53, -56], targets: [[[-10, 53, -64], [8, 53, -64]], [[8, 56, -68], [-10, 56, -68]], [[-8, 59, -72], [6, 59, -72]]] };
// Lucky blocks: places of the blocks, each beside a way and never on it (work/check-props.mjs).
export const LUCKY = [[8, 50, 16], [-18, 50, -1], [20, 49, -32], [-7, 50, -14], [5, 52, -54], [22, 52, 25], [-12, 55, 35], [33, 54, 6], [44, 48, -1], [-5, 81, 35]];
// The cat café: middle of the room, places to sit on ({ feet, yaw }), the bowl of fish.
export const CATS = {
  feet: [8, 52.5, 31], yaw: 270, bowl: [7, 53, 32],
  spots: [
    { feet: [-1, 53.15, 34], yaw: 60 }, { feet: [-3, 53.15, 34], yaw: 300 }, { feet: [-3, 53.15, 32], yaw: 250 }, { feet: [-1, 53.15, 32], yaw: 120 },
    { feet: [5, 52.65, 35], yaw: 180 }, { feet: [3, 52.65, 35], yaw: 180 }, { feet: [7, 52.65, 29], yaw: 30 }, { feet: [11, 52.65, 32], yaw: 90 },
    { feet: [11, 53.56, 30], yaw: 90 }, { feet: [11, 54.56, 31], yaw: 90 }, { feet: [11, 55.56, 33], yaw: 90 }, { feet: [10, 53, 31], yaw: 140 }, { feet: [8, 52.65, 30], yaw: 270 }
  ]
};
// The shrine of old horror stories: the block to light.
export const SHRINE = { at: [-6, 30, 35], feet: [-5, 28.5, 33], yaw: 0 };
// Small things everybody who played remembers (src/features/memories.js); built by work/map/86-nostalgia.mjs.
// A block as [x, y, z]; signs: the block and the side one reads them from; feet and roam as in ANIMALS.
export const MEMORIES = {
  generator: { water: [14, 34, 8], cobble: [15, 34, 8], lava: [16, 34, 8], fence: [15, 35, 7] }, // the fence keeps feet off the cobblestone beside the lava
  field: { from: [16, 50, -33], to: [18, 50, -31], hoe: [19.1, 49.5, -31.6] }, // wheat around one block of water
  cake: { at: [1, 27, -32], sign: [-1, 26, -32, "south"] },
  sheep: { feet: [19, 49.5, -27], roam: 1.5 }, chicken: { feet: [-26, 51.5, -28], roam: 2 }, rabbit: { feet: [6, 50.5, 11], roam: 2 }, pig: { feet: [25, 46.5, -31], roam: 3 },
  booth: { door: [-11, 50, -25], feet: [-10, 49.5, -25], yaw: 90 }, // somebody is in there
  tnt: { at: [37, 48, 0], button: [37, 49, 0], sign: [36, 48, 1, "south"] },
  chest: { at: [22, 52, 18], yaw: 0 },
  tree: [28, 50, -34], // the log that hangs in the air
  diamond: [18, 35, 9], // out in the lava, behind the wall along the way
  night: { dirt: [28, 52, 25], torch: [29, 53, 25] }, // a hole in the hill, 1 x 2
  notch: [2, 52, 38],
  bed: [[26, 52, 28], [27, 52, 28]],
  jukebox: [-9, 29, 34], // beside the shrine
  pillar: { from: [-20, 50, -29], to: [-20, 55, -29] } // dirt under one's own feet, to look around
};
// The tables of the best results by the mini-games: the middle of the board, where it faces (yaw: 0 south, 90 west).
export const TABLES = {
  parkour: { at: [-25.49, 55.5, 16], yaw: 270, width: 3, height: 2 },
  dropper: { at: [-4, 47, -37.51], yaw: 180, width: 5, height: 3 },
  tntrun: { at: [27.49, 31, 1], yaw: 90, width: 7, height: 3 },
  range: { at: [4, 53.5, -50.51], yaw: 180, width: 3, height: 2 }
};

// Named parts of the island, for whoever asks where they are (src/features/where.js). Both corners of a box of blocks, feet
// inside it; the first box that holds them names the place, so the small ones come before those around them. house: the house
// of the project of that id (without a roof overhead one stands on it). The rooms of the mine's stations come from MINE.stations.
export const REGIONS = [
  { id: "study", from: [-6, 80, 27], to: [12, 92, 37], name: { en: "in the contact room at the top of the tower", ru: "в комнате контактов на вершине башни" } },
  { id: "tower", from: [-7, 58, 26], to: [13, 79, 38], name: { en: "inside the tower, on the way up", ru: "внутри башни, на подъёме" } },
  { id: "cats", from: [-4, 52, 28], to: [12, 57, 36], name: { en: "in the cat café in the foot of the tower", ru: "в котокафе у подножия башни" } },
  { id: "sorevis", house: true, from: [-37, 49, -13], to: [-19, 63, 13], name: { en: "inside the Sorevis house, an old barbershop", ru: "внутри дома Sorevis, старой парикмахерской" } },
  ...[[[-24, 49, -47], [-16, 57, -37]], [[-24, 49, -36], [-16, 54, -36]]].map(([from, to]) => ({ id: "cinema", from, to, name: { en: "inside the cinema of the watchlist, between the Montix and Anilay houses", ru: "внутри кинозала вотчлиста, между домами Montix и Anilay" } })), // the hall and the lobby; the porch
  { id: "cinemayard", from: [-26, 47, -49], to: [-13, 62, -32], name: { en: "by the cinema of the watchlist, between the Montix and Anilay houses", ru: "у кинозала вотчлиста, между домами Montix и Anilay" } },
  { id: "booth", from: [-10, 49, -25], to: [-10, 52, -25], name: { en: "in the wooden outhouse by the winter square", ru: "в деревянном туалете у зимней площади" } },
  { id: "boothdoor", from: [-13, 49, -27], to: [-12, 54, -24], name: { en: "by the wooden outhouse at the west edge of the winter square", ru: "у деревянного туалета на западном краю зимней площади" } }, // in the box of Montix, outside its walls
  { id: "montix", house: true, from: [-36, 49, -27], to: [-11, 58, -14], name: { en: "inside the Montix house, a print studio", ru: "внутри дома Montix, студии гравюр" } },
  { id: "ironlab", house: true, from: [23, 49, -1], to: [33, 53, 12], name: { en: "inside the IronLab house, a dojo in the cellar", ru: "внутри дома IronLab, додзё в подвале" } },
  { id: "ayalito", house: true, from: [18, 54, -1], to: [44, 63, 21], name: { en: "inside the Ayalito house, a coffee house with a storeroom", ru: "внутри дома Ayalito, кофейни со складом" } },
  { id: "kartext", house: true, from: [-14, 49, 18], to: [-8, 55, 24], name: { en: "inside the Kartext shop, closed for now", ru: "внутри лавки Kartext, она пока закрыта" } },
  { id: "yours", house: true, from: [9, 51, 17], to: [15, 57, 24], name: { en: "inside the free house, a tea room kept for somebody's next project", ru: "внутри свободного дома, чайной комнаты для чьего-то следующего проекта" } },
  { id: "anilay", house: true, from: [-12, 51, -50], to: [6, 62, -36], name: { en: "inside the Anilay house, an anime club with a stage", ru: "внутри дома Anilay, аниме-клуба со сценой" } },
  { id: "genesis", house: true, from: [43, 48, -25], to: [67, 73, -1], name: { en: "in the Genesis observatory, over a savanna under a glass dome", ru: "в обсерватории Genesis, над саванной под стеклянным куполом" } },
  { id: "smari", from: [-9, 49, -19], to: [-3, 56, -12], name: { en: "at the smari stall on the winter square", ru: "у лавки smari на зимней площади" } },
  { id: "forge", from: [19, 33, -1], to: [39, 42, 9], name: { en: "in the hall of skills (the forge) in the cave", ru: "в зале навыков (кузнице) в пещере" } },
  { id: "tntrun", from: [12, 17, -6], to: [28, 31, 8], name: { en: "in the TNT Run arena", ru: "на арене TNT Run" } },
  { id: "station", from: [8, 33, -3], to: [18, 40, 9], name: { en: "at the minecart station in the cave, where the ride past his jobs starts", ru: "на станции вагонетки в пещере, откуда она едет мимо мест его работы" } },
  { id: "commits", from: [-25, 24, -21], to: [29, 34, -4], name: { en: "by the wall of commits under the plaza", ru: "у стены коммитов под площадью" } },
  { id: "dropgate", from: [3, 46, -36], to: [7, 54, -32], name: { en: "in the little gatehouse at the end of the main street, on the stairs down to the dropper", ru: "в домике в конце главной улицы, на лестнице в дроппер" } },
  { id: "hearth", from: [-18, 49, -8], to: [-14, 54, -3], name: { en: "by the campfire in the little garden between the Sorevis and the Montix house", ru: "у костра в садике между домами Sorevis и Montix" } },
  { id: "well", from: [-20, 49, 10], to: [-15, 56, 14], name: { en: "at the well on the west street, where the bubbles from the cave come up", ru: "у колодца на западной улице, куда поднимают пузыри из пещеры" } },
  { id: "grotto", from: [-21, 1, 9], to: [-13, 9, 15], name: { en: "in the grotto behind the lake of the cave, where the column of bubbles goes up to the well", ru: "в гроте за озером пещеры, откуда пузыри поднимают в колодец" } },
  { id: "dropper", from: [-14, 15, -55], to: [10, 51, -37], name: { en: "in the dropper", ru: "в дроппере" } },
  { id: "shrine", from: [-9, 27, 32], to: [0, 34, 38], name: { en: "in a small dark shrine deep under the island", ru: "в маленьком тёмном святилище глубоко под островом" } },
  { id: "mine", from: [-32, 0, -25], to: [34, 46, 34], name: { en: "in the mine under the island", ru: "в шахте под островом" } },
  { id: "range", from: [-2, 50, -60], to: [10, 58, -50], name: { en: "at the snowball range at the north end", ru: "в снежном тире на северном краю" } },
  { id: "garden", from: [34, 45, 14], to: [50, 58, 32], name: { en: "at the hot spring with the foxes", ru: "у горячего источника с лисами" } },
  { id: "records", from: [21, 55, 33], to: [31, 63, 43], name: { en: "in the music room by the hot spring, where the wall lists akasymov's Yandex Music playlist and a button opens it on Yandex Music; his own recordings will play here", ru: "в музыкальной комнате у горячего источника, где на стене список плейлиста akasymov из Яндекс Музыки, а кнопка открывает его в Яндекс Музыке; здесь будут играть его записи" } },
  { id: "hut", from: [16, 50, 16], to: [29, 57, 29], name: { en: "by the dirt hut in the wood south-east of the plaza", ru: "у домика из земли в роще к юго-востоку от площади" } },
  { id: "spawn", from: [-5, 51, -2], to: [7, 60, 10], name: { en: "in the pavilion where visitors arrive", ru: "в павильоне, где появляются посетители" } },
  { id: "parkour", from: [-28, 53, 14], to: [-21, 58, 20], name: { en: "at the start of the parkour", ru: "на старте паркура" } },
  { id: "course", from: [-48, 56, -16], to: [-8, 82, 34], name: { en: "up on the parkour course", ru: "наверху, на трассе паркура" } },
  { id: "builds", from: [24, 30, -74], to: [60, 80, -36], name: { en: "on the plot of the AI builder, off the north-east edge of the winter square", ru: "на площадке ИИ-строителя, у северо-восточного края зимней площади" } },
  { id: "square", from: [-10, 47, -33], to: [24, 64, -11], name: { en: "on the winter square with the New Year tree", ru: "на зимней площади с ёлкой" } },
  { id: "north", from: [-14, 47, -70], to: [24, 70, -34], name: { en: "in the northern quarter (anime club, igloo, snowball range)", ru: "в северном квартале (аниме-клуб, иглу, снежный тир)" } },
  { id: "plaza", from: [-18, 47, -10], to: [18, 62, 16], name: { en: "on the plaza in the middle of the island, among the houses of the projects", ru: "на площади в центре острова, среди домов проектов" } }
];

// The parts of the island a newcomer finds his way by: their name shows on the screen when one walks into one
// (src/features/districts.js) and stands on the map of M (src/features/overview.js). Both corners of a box of blocks, the
// first box that holds the feet names the part, so the small ones come first; label: x, z of the name on the map; warp: where
// a click on it goes (an id of WARPS); title: false for a part that is named only on the map; what: one line,
// what is there; short: its name on the board with the map at the spawn (ISLAND_MAP), for the parts that are drawn there.
export const DISTRICTS = [
  { id: "range", from: [-2, 49, -62], to: [10, 60, -49], label: [3, -58], warp: "range", short: { en: "Range", ru: "Тир" }, name: { en: "Snowball Range", ru: "Снежный тир" }, what: { en: "a mini-game", ru: "мини-игра" } },
  { id: "builds", from: [24, 30, -64], to: [50, 72, -36], label: [42, -45], warp: "builds", short: { en: "AI Builder", ru: "ИИ-строитель" }, name: { en: "AI Builder", ru: "ИИ-строитель" }, what: { en: "builds what you ask for", ru: "строит то, что попросите" } },
  { id: "cinema", from: [-26, 47, -49], to: [-13, 62, -32], label: [-21, -40], warp: "cinema", short: { en: "Cinema", ru: "Кино" }, name: { en: "Cinema", ru: "Кинозал" }, what: { en: "my watchlist", ru: "мой вотчлист" } },
  { id: "minegate", from: [14, 47, -19], to: [22, 58, -9], label: [16, -15], warp: "mine", short: { en: "Mine", ru: "Шахта" }, name: { en: "Mine Entrance", ru: "Вход в шахту" }, what: { en: "experience, skills, commits", ru: "опыт, навыки, коммиты" } },
  { id: "genesis", from: [42, 44, -26], to: [68, 75, 0], label: [57, -10], warp: null, name: { en: "Genesis", ru: "Genesis" }, what: { en: "a savanna under a glass dome", ru: "саванна под стеклянным куполом" } },
  { id: "garden", from: [33, 44, 13], to: [51, 60, 32], label: [43, 25], warp: "garden", short: { en: "Hot Spring", ru: "Источник" }, name: { en: "Hot Spring", ru: "Горячий источник" }, what: { en: "foxes in warm water", ru: "лисы в тёплой воде" } },
  { id: "music", from: [20, 54, 33], to: [32, 64, 44], label: [25, 42], warp: "playlist", short: { en: "Music", ru: "Музыка" }, name: { en: "Music Room", ru: "Музыкальная комната" }, what: { en: "my music", ru: "моя музыка" } },
  { id: "tower", from: [-6, 47, 19], to: [13, 95, 40], label: [3, 33], warp: "tower", short: { en: "Contact", ru: "Контакты" }, name: { en: "Contact Tower", ru: "Башня контактов" }, what: { en: "contacts at the top, cats at the foot", ru: "контакты наверху, котокафе внизу" } },
  { id: "parkour", from: [-30, 50, 14], to: [-17, 62, 22], label: [-24, 17], warp: "parkour", short: { en: "Parkour", ru: "Паркур" }, name: { en: "Parkour", ru: "Паркур" }, what: { en: "forty jumps against the clock", ru: "сорок прыжков на время" } },
  { id: "dropper", from: [3, 45, -36], to: [7, 54, -32], warp: "dropper", name: { en: "Dropper", ru: "Дроппер" }, what: { en: "a jump down the shaft, three levels", ru: "прыжок в шахту, три уровня" } }, // its gatehouse; without a name on the map, the square is close
  { id: "square", from: [-12, 47, -33], to: [24, 64, -11], label: [11, -22], warp: "owner", name: { en: "Winter Square", ru: "Зимняя площадь" }, what: { en: "the New Year tree, the ice, the stalls", ru: "ёлка, каток и лавки" } },
  { id: "north", from: [-16, 47, -72], to: [24, 72, -34], label: [-6, -47], warp: null, name: { en: "North Quarter", ru: "Северный квартал" }, what: { en: "the anime club and the igloo", ru: "аниме-клуб и иглу" } },
  { id: "spawn", from: [-5, 51, -2], to: [7, 62, 10], label: [1, 4], warp: "spawn", title: false, name: { en: "Spawn", ru: "Спавн" } },
  { id: "projects", from: [-19, 47, -12], to: [19, 64, 18], label: [-13, -3], warp: "projects", short: { en: "Projects", ru: "Проекты" }, name: { en: "Project Street", ru: "Улица проектов" }, what: { en: "a house for every project", ru: "у каждого проекта свой дом" } },
  // Under the island, without a place on the map.
  { id: "forge", from: [19, 33, -1], to: [39, 42, 9], warp: "forge", name: { en: "Hall of Skills", ru: "Зал навыков" }, what: { en: "every ore is a skill", ru: "каждая руда — навык" } },
  { id: "commits", from: [-25, 24, -21], to: [29, 34, -4], warp: "commits", name: { en: "Wall of Commits", ru: "Стена коммитов" }, what: { en: "a block for every day on GitHub", ru: "блок за каждый день на GitHub" } },
  { id: "mine", from: [-32, 0, -25], to: [34, 46, 34], warp: "mine", name: { en: "The Mine", ru: "Шахта" }, what: { en: "the minecart rides past every job", ru: "вагонетка едет мимо всех мест работы" } }
];

// The gallery of the Montix house (src/features/pictures.js, work/map/20-montix.mjs). lectern: where one asks for a picture,
// before the turquoise altar; newest: frames of the newest pictures on the north-east wall, which runs like a stair (each frame
// hangs flat in front of the steps); best: the most liked, over the painted screens on the north-west wall across from the door.
// Every frame: the middle of its face, its width in blocks (the height follows the picture and its label) and the yaw it faces.
const ALONG_NE = (s) => [(8.85 + s) / 2, (s - 8.85) / 2], ALONG_NW = (d) => [(-44.85 + d) / 2, (-44.85 - d) / 2];
export const PICTURES = {
  lectern: [-15, 50, -18],
  newest: [-39.2, -35.6, -32].map((s) => { const [x, z] = ALONG_NE(s); return { at: [x, 52.85, z], width: 1.9, yaw: 45 }; }),
  best: [-6, -3, 0].map((d) => { const [x, z] = ALONG_NW(d); return { at: [x, 53.5, z], width: 1.5, yaw: 315 }; })
};

// The plot of the AI builder (src/features/builder.js, work/map/93-builds.mjs) over the void north-east of the winter square:
// corner: its north-west block at floor level, size: x, height of the air over the floor, z; the lectern where one asks for
// a build; the board of the gallery (middle of its face, facing west); where one stands to watch.
// It grew from 22 by 22 to 34 by 34 and 32 high, to the north and the east, over the void: the south side, the lectern and
// the board stay where they were.
export const BUILDS = {
  corner: [27, 48, -74], size: [34, 32, 34], lectern: [26, 49, -40],
  board: { at: [35.49, 50, -37.5], yaw: 90, width: 4, height: 3 }, view: { feet: [27, 48.5, -38], yaw: 218, pitch: -10 }
};
