// The parkour, jump by jump. work/map/70-games.mjs builds it, src/features/parkour.js judges it and
// work/check-parkour.mjs tries every jump with the physics of the player.
//
// sections: { name, checkpoint: the middle of the platform at its end (feet a half above), yaw: the way on from there,
// floor: what the platform is made of, more: other cells that belong to it, steps }. A step is [x, y, z, block] or { cells: [[x, y, z], ...], block, ladder: the lowest and highest rung }.
export const START = { plate: [-25, 55, 17], yaw: 25 };
// The finish: the plate, and both corners of the landing before the door of the tower room (work/map/40-tower.mjs); every
// board of it counts, so whoever lands a little to the side has finished as well.
export const FINISH = { plate: [-9, 81, 32], floor: [[-10, 80, 30], [-7, 80, 33]] };

const line = ([x0, y0, z0], [x1, y1, z1]) => {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)), cells = [];
  for (let i = 0; i <= n; i += 1) cells.push([x0, y0, z0].map((v, k) => v + ([x1, y1, z1][k] - v) / (n || 1) * i));
  return cells;
};

export const SECTIONS = [
  { name: { en: "Christmas Street", ru: "Новогодняя улица" }, checkpoint: [-36, 57, 20], yaw: 160, floor: "spruce_planks", steps: [
    [-27, 55, 19, "spruce_planks"], [-29, 55, 20, "stripped_spruce_log[axis=x]"], [-31, 56, 19, "spruce_log[axis=x]"], { cells: [[-33, 56, 19], [-34, 56, 19]], block: "spruce_fence" }
  ] },
  { name: { en: "Santa Dropped These", ru: "Дед Мороз обронил" }, checkpoint: [-43, 60, 8], yaw: 180, floor: "snow_block", steps: [
    [-37, 58, 17, "present_red"], [-39, 58, 15, "present_green"], [-41, 59, 14, "present_gold"], [-42, 60, 11, "rug_red"]
  ] },
  { name: { en: "Ice, Slime and a Cherry Tree", ru: "Лёд, слизь и вишня" }, checkpoint: [-44, 65, -12], yaw: 270, floor: "packed_ice", steps: [
    { cells: line([-43, 60, 4], [-43, 65, 4]), block: "snow_block", ladder: [[-43, 60, 5], [-43, 65, 5]] },
    [-44, 65, 1, "packed_ice"], { cells: line([-46, 66, -1], [-46, 66, -3]), block: "blue_ice" }, [-46, 63, -6, "slime_block"], [-46, 64, -9, "snow_block"]
  ] },
  { name: { en: "Candy Shop", ru: "Кондитерская" }, checkpoint: [-29, 74, -13], yaw: 0, floor: "pink_wool", steps: [
    [-41, 66, -12, "red_wool"], [-39, 66, -12, "pink_stained_glass_pane[east=true,west=true]"], [-37, 67, -12, "head_pumpkin[facing=west]"],
    { cells: line([-34, 67, -12], [-34, 73, -12]), block: "candy", ladder: [[-35, 67, -12], [-35, 73, -12]] }, [-32, 73, -12, "iron_chain[axis=y]"]
  ] },
  { name: { en: "Across the Rooftops", ru: "По крышам" }, checkpoint: [-29, 76, 8], yaw: 300, floor: "dark_oak_planks", steps: [
    [-29, 75, -10, "bricks"], [-29, 75, -8, "spruce_fence"], [-29, 75, -5, "bricks"], [-29, 76, -2, "bricks"], [-29, 76, 2, "bricks"], [-29, 76, 4, "spruce_fence"]
  ] },
  { name: { en: "Catch the Sleigh", ru: "Догнать сани" }, checkpoint: [-20, 78, 13], yaw: 270, floor: "red_concrete", more: line([-18, 78, 12], [-18, 78, 14]), steps: [
    [-26, 77, 9, "pearlescent_froglight"], [-23, 78, 11, "rug_blue"]
  ] },
  { name: { en: "The Last Delivery", ru: "Последняя доставка" }, steps: [
    { cells: [[-15, 78, 13], [-14, 78, 13]], block: "brown_wool" }, [-13, 79, 13, "deer[facing=east]"], { cells: [[-10, 79, 15], [-10, 79, 16]], block: "brown_wool" }, [-10, 80, 17, "deer[facing=south]"],
    [-10, 81, 20, "yellow_wool"], [-10, 81, 23, "head_creeper[facing=north]"], [-10, 81, 26, "gold_block"]
  ] }
].map((section) => ({ ...section, steps: section.steps.map((step) => (Array.isArray(step) ? { cells: [step.slice(0, 3)], block: step[3] } : step)) }));

// Every block of the landing at the finish.
export const landing = () => { const [[x0, y, z0], [x1, , z1]] = FINISH.floor; return line([x0, y, z0], [x1, y, z0]).flatMap(([x]) => line([x, y, z0], [x, y, z1])); };
// The nine blocks of a checkpoint.
export const platform = ([x, y, z]) => [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dz) => [x + dx, y, z + dz]));
// Everything one comes to, in order: { section, step, cells, checkpoint }.
export const STOPS = [
  { section: 0, cells: [...line([-25, 54, 14], [-25, 54, 17]), [-25, 55, 18], [-25, 55, 19]], start: true },
  ...SECTIONS.flatMap(({ steps, checkpoint, more = [] }, section) => [
    ...steps.map((step) => ({ section, ...step, cells: step.ladder ? step.cells.slice(-1) : step.cells })), // a pillar is stood on at its top
    checkpoint ? { section, cells: [...platform(checkpoint), ...more], checkpoint } : { section, cells: landing(), finish: true }
  ])
];
