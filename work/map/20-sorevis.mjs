// Sorevis: a salon. Cream and green, mirrors, chairs, a calendar where every slot is taken.
import { board, chance, frame } from "../map-lib.mjs";
import { old } from "../north.mjs";

const { HOUSES } = old;

export default function sorevis(map) {
  const { sign } = HOUSES.find((h) => h.project === "sorevis");
  board(map, sign, "green_concrete", "stripped_birch_log");
  // The calendar on the wall across from the door: seven days, green is booked, gold is the next visitor.
  const cal = frame(map, [-32, 50, 7], "east");
  cal.fill([0, 0, 1], [6, 5, 1], (u, h) => (h === 5 ? "green_concrete" : h === 4 ? "white_concrete" : u === 2 && h === 2 ? "gold_block" : chance(u, h, 4, 7) < 0.72 ? "lime_concrete" : "white_concrete"));
  cal.set(3, 5, 1, "white_concrete");
  cal.fill([-1, 0, 1], [-1, 5, 1], "stripped_birch_log"); cal.fill([7, 0, 1], [7, 5, 1], "stripped_birch_log");
  // The front desk.
  const desk = frame(map, [-29, 50, 6], "east");
  desk.fill([0, 0, 0], [4, 0, 0], "smooth_quartz"); desk.set(0, 0, 1, "smooth_quartz"); desk.set(1, 1, 0, "screen_table[facing=B]"); desk.set(2, 1, 0, "screen_site[facing=B]"); desk.set(4, 1, 0, "potted_pink_tulip"); desk.set(0, 1, 0, "cup");
  desk.set(1, 0, 1, "birch_stairs[facing=F]"); desk.set(2, 0, 1, "birch_stairs[facing=F]");
  map.fill([-26, 50, 3], [-24, 50, 5], "green_carpet");
  // Places to work at on both sides of the long room: a mirror with lamps, a shelf, a chair.
  const things = ["potted_azalea_bush", "pink_candle[candles=3,lit=true]", "cup", "potted_white_tulip", "lime_candle[candles=2,lit=true]", "potted_allium"];
  [-11, -7, -3].forEach((z, i) => {
    for (const [open, at] of [["east", [-31, 50, z + 1]], ["west", [-27, 50, z - 1]]]) {
      const f = frame(map, at, open), n = i * 2 + (open === "west" ? 1 : 0);
      f.fill([0, 0, 1], [2, 4, 1], null); f.fill([0, 0, 1], [2, 0, 1], "smooth_quartz");
      f.fill([0, 1, 2], [2, 3, 2], (u, h) => (u === 1 || h === 2 ? "light_blue_stained_glass" : "smooth_sandstone")); f.fill([0, 1, 3], [2, 3, 3], "white_concrete");
      f.set(0, 1, 1, things[n]); f.set(2, 1, 1, things[(n + 3) % 6]); f.set(1, 4, 1, "ochre_froglight"); f.set(0, 4, 1, "stripped_birch_log[axis=U]"); f.set(2, 4, 1, "stripped_birch_log[axis=U]");
      f.set(1, 0, 0, "quartz_stairs[facing=F]");
    }
  });
  for (const z of [-9, -5, -1]) for (const x of [-32, -26]) { map.set(x, 50, z, "stripped_birch_log"); map.set(x, 51, z, "potted_fern"); }
  map.fill([-29, 50, -11], [-29, 50, 1], "green_carpet");
  // Somewhere to wait.
  for (const x of [-24, -23]) { map.set(x, 50, 8, "quartz_stairs[facing=south]"); }
  map.set(-25, 50, 8, "potted_azalea_bush"); map.set(-22, 50, 7, "potted_bamboo");
  // The porch.
  for (const z of [1, 7]) { map.set(-17, 50, z, "flower_pot"); map.set(-17, 50, z, "flowering_azalea"); }
  map.festive(-17, 53, 1, "wreath[facing=east]"); map.festive(-17, 53, 7, "wreath[facing=east]");
}
