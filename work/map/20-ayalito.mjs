// Ayalito: the first hall is full of coffee machines, the second is the store behind them.
import { board, chance, frame, lampPair, swap } from "../map-lib.mjs";
import { old } from "../north.mjs";

const { HOUSES } = old;

export default function ayalito(map) {
  const { sign } = HOUSES.find((h) => h.project === "ayalito");
  board(map, sign, "brown_concrete", "stripped_jungle_log");
  swap(map, [23, 54, -1], [46, 62, 21], /^(furnace|note_block|crafting_table)$/, (x, y, z) => (z < 8 && x < 32 ? null : `barrel[facing=${["up", "west", "south", "up"][Math.floor(chance(x, y, z) * 4)]}]`));
  // A cup over the gate.
  for (const z of [3, 9]) { map.set(17, 54, z, "brown_concrete"); map.set(17, 55, z, "white_concrete"); }
  const bar = frame(map, [25, 54, 3], "south");
  bar.fill([0, 1, 0], [6, 3, 2], null);
  for (let u = 1; u <= 5; u += 1) {
    const odd = u % 2;
    bar.set(u, 1, 2, "dropper[facing=F]"); bar.set(u, 2, 2, "dispenser[facing=F]"); bar.set(u, 3, 2, odd ? "ochre_froglight" : "brown_concrete"); bar.set(u, 4, 2, "stripped_jungle_log[axis=U]");
    bar.set(u, 1, 1, odd ? "cup" : "polished_blackstone_pressure_plate");
  }
  bar.set(0, 1, 2, "stripped_jungle_log"); bar.set(0, 2, 2, "stripped_jungle_log"); bar.set(0, 3, 2, "stripped_jungle_log"); bar.set(6, 1, 2, "stripped_jungle_log"); bar.set(6, 2, 2, "stripped_jungle_log"); bar.set(6, 3, 2, "stripped_jungle_log");
  bar.set(0, 1, 1, "barrel[facing=up]"); bar.set(0, 2, 1, "potted_jungle_sapling"); bar.set(6, 1, 1, "composter[level=0]");
  for (const u of [2, 4]) { bar.set(u, 1, -1, "dark_oak_fence"); bar.set(u, 2, -1, "brown_carpet"); }
  // The store: shelves to the ceiling, a line of rails for the carts, a code to scan at the end.
  const store = frame(map, [26, 54, 10], "north"); // the visitor looks south, right is west
  map.fill([25, 55, 10], [30, 58, 18], (x, y, z) => (/slab|fence|note|barrel|crafting|furnace/.test(map.name(x, y, z) ?? "") ? null : undefined));
  for (const x of [25, 31]) for (let z = 10; z <= 18; z += 1) {
    if (z % 4 === 2) { map.fill([x, 55, z], [x, 58, z], "stripped_jungle_log"); continue; }
    for (const y of [55, 57]) if (chance(x, y, z, 3) < 0.85) map.set(x, y, z, `barrel[facing=${x < 28 ? "east" : "west"}]`);
    map.set(x, 56, z, "jungle_slab[type=bottom]"); if (chance(x, 58, z, 3) < 0.5) map.set(x, 58, z, "barrel[facing=up]");
  }
  for (let z = 10; z <= 18; z += 1) map.set(28, 55, z, z === 10 || z === 18 ? "rail" : "rail");
  const code = ["#####", "#.#.#", "##.##", ".#.#.", "###.#"];
  code.forEach((row, i) => [...row].forEach((c, u) => map.set(26 + u, 59 - i, 19, c === "#" ? "black_concrete" : "white_concrete")));
  void store;
  // A map of the routes on the floor of the eastern wing: machines stand on it, the way between them is red.
  map.fill([37, 53, 6], [42, 53, 10], (x, y, z) => ((x + z) % 2 ? "green_wool" : "lime_wool"));
  for (const [x, z] of [[38, 6], [38, 7], [38, 8], [39, 8], [40, 8], [41, 8], [42, 8], [42, 9], [40, 9], [40, 10]]) map.set(x, 53, z, "red_wool");
  map.fill([37, 54, 6], [40, 56, 10], (x, y, z) => (/barrel|lantern|dispenser/.test(map.name(x, y, z) ?? "") ? null : undefined));
  map.set(38, 54, 6, "dispenser[facing=south]"); map.set(42, 54, 9, "dispenser[facing=west]"); map.set(40, 54, 10, "dispenser[facing=north]");
  map.set(37, 54, 10, "lantern"); map.set(41, 55, 7, "cup");
  lampPair(map, [17, 50, 4], [17, 50, 4], "z"); // not by the stairs of the pavilion: the way to the seventh house
}
