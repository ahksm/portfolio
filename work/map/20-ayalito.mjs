// Ayalito: coffee machines and the system that runs them. A coffee house in front: a wall of machines to the left of the
// door, a long bar in the bright wing. Behind a curtain the storehouse: sacks, casks, a handcart on rails, the ledger.
// The building is the original one; only what stood about in it (workbenches, furnaces, a table across the room) has gone.
import { HOUSES } from "../../src/places.js";
import { kanban, tatami } from "./01-furniture-wa.mjs";

export default function ayalito(map) {
  const { sign } = HOUSES.find((h) => h.project === "ayalito");
  map.fill([26, 55, 2], [30, 58, 18], (x, y, z) => (/^(furnace|note_block|crafting_table|dark_oak_slab)$/.test(map.name(x, y, z) ?? "") ? null : undefined));
  map.fill([33, 53, 6], [42, 56, 10], (x, y, z) => (/^(furnace|note_block|crafting_table|dark_oak_slab)$/.test(map.name(x, y, z) ?? "") ? null : undefined));
  map.fill([33, 53, 5], [33, 54, 5], (x, y, z) => map.name(x, y, z) ?? "sandstone"); // a hole in the wall

  outside(map, sign);
  machines(map);
  bar(map);
  store(map);
}

function outside(map, sign) {
  kanban(map, sign, { roof: null, lamp: null, rim: "stripped_dark_oak_log" });
  for (const z of [3, 9]) map.set(18, 55, z, "wa_chochin_red");
  for (const z of [5, 6, 7]) map.set(24, 57, z, `noren_wa_brown${z === 6 ? "_mark" : ""}_banner[facing=west]`);
  for (const z of [4, 8]) map.set(17, 50, z, "wa_toro");
}

// Three drinks machines in a wall of boards under a little roof, as in the side streets of Tokyo.
function machines(map) {
  for (const [x, colour] of [[26, "cream"], [28, "red"], [30, "green"]]) { map.set(x, 55, 2, `wa_vending_${colour}_low[facing=south]`); map.set(x, 56, 2, `wa_vending_${colour}_top[facing=south]`); }
  for (const x of [27, 29]) { map.set(x, 55, 2, "spruce_planks"); map.set(x, 56, 2, "stripped_dark_oak_log"); }
  map.fill([26, 57, 2], [30, 57, 2], "stripped_dark_oak_log[axis=x]");
  map.fill([26, 58, 2], [30, 58, 2], "dark_oak_stairs[facing=north]"); map.fill([26, 58, 3], [30, 58, 3], "dark_oak_slab");
  for (const x of [27, 29]) map.set(x, 57, 3, "wa_chochin_paper");
  map.set(26, 55, 4, "wa_stool"); map.set(30, 55, 4, "potted_bamboo");
  // The bare wall beside them gets a round window, the corner by the door a chest and a place to wait.
  map.set(30, 56, 3, "wa_shoji_lit_round[facing=west]");
  map.set(26, 55, 9, "wa_tansu[facing=north]"); map.set(26, 56, 9, "wa_bonsai[facing=north]"); map.set(26, 55, 8, "wa_stool");
  map.set(30, 55, 9, "wa_vase_pine[facing=west]"); map.set(29, 57, 8, "wa_chochin_red"); map.set(29, 58, 8, "iron_chain");
}

function bar(map) {
  for (let x = 34; x <= 41; x += 1) map.set(x, 53, 7, "wa_bar[facing=south]");
  for (const [x, what] of [[34, "cup_wa_set"], [35, "cup_wa_siphon"], [37, "cup_wa_mill"], [38, "cup_wa_drip"], [39, "cup_wa_kettles"], [40, "cup_wa_cake"], [41, "wa_neko"]]) map.set(x, 54, 7, `${what}[facing=south]`);
  for (const x of [34, 35, 37, 38, 40]) map.set(x, 53, 8, "wa_stool");
  // Behind the bar: shelves between the windows.
  for (const [x, low, high] of [[34, "tins", "cups"], [35, "cups", "jars"], [36, "jars", "tins"], [39, "cups", "jars"]]) { map.set(x, 55, 6, `wa_shelf_${low}[facing=south]`); map.set(x, 56, 6, `wa_shelf_${high}[facing=south]`); }
  map.set(33, 53, 6, "wa_tansu[facing=south]"); map.set(42, 53, 6, "wa_cask[facing=south]"); map.set(42, 53, 7, "wa_sack"); map.set(42, 54, 6, "potted_fern");
  // A quiet corner on mats at the far window.
  tatami(map, 53, [41, 9], [42, 10]);
  map.set(42, 53, 10, "wa_table"); map.set(42, 54, 10, "cup_wa_set_low"); map.set(41, 53, 10, "cushion_wa_indigo"); map.set(42, 53, 9, "cushion_wa_red");
  map.set(34, 56, 10, "wa_map[facing=north]");
  map.set(42, 56, 8, "scroll_wa_pine_banner[facing=west]");
}

function store(map) {
  // The curtain between the house and the store.
  for (const x of [26, 30]) map.fill([x, 55, 10], [x, 57, 10], "stripped_dark_oak_log");
  map.fill([26, 58, 10], [30, 58, 10], "stripped_dark_oak_log[axis=x]");
  for (const x of [27, 28, 29]) map.set(x, 57, 10, `noren_wa_indigo${x === 28 ? "_mark" : ""}_banner[facing=north]`);
  for (let z = 11; z <= 16; z += 1) map.set(28, 55, z, "rail");
  map.set(28, 55, 14, "wa_cart[facing=south]");
  const shelf = (x, z, facing, ...rows) => rows.forEach((row, i) => { if (row) map.set(x, 55 + i, z, row.replace("%", `[facing=${facing}]`)); });
  shelf(26, 11, "east", "wa_cask%", "wa_cask%", "spruce_slab", "wa_sack_tied"); shelf(26, 12, "east", "wa_sack"); shelf(26, 13, "east", "wa_sack_tied", "wa_sack_tied"); shelf(26, 14, "east", "wa_sack");
  shelf(26, 15, "east", "wa_tansu%", "wa_tansu%", "wa_shelf_jars%"); shelf(26, 16, "east", "smoker[facing=east,lit=true]", "hopper[facing=down]"); // the roaster
  shelf(26, 17, "east", "barrel[facing=east]", "barrel[facing=up]"); shelf(26, 18, "east", "wa_cask%", "wa_cask%");
  shelf(30, 11, "west", "barrel[facing=west]", "barrel[facing=west]", "spruce_slab", "potted_dead_bush"); shelf(30, 12, "west", "barrel[facing=west]"); shelf(30, 13, "west", "wa_cask%"); shelf(30, 14, "west", "wa_cask%", "wa_sack_tied");
  shelf(30, 15, "west", "wa_tansu%", "wa_shelf_tins%", "wa_shelf_jars%"); shelf(30, 16, "west", "wa_sack"); shelf(30, 18, "west", "wa_sack_tied");
  // The ledger under the southern windows.
  map.set(28, 55, 18, "wa_table_mid"); map.set(27, 55, 18, "wa_table_end[facing=west]"); map.set(29, 55, 18, "wa_table_end[facing=east]");
  map.set(28, 56, 18, "cup_wa_ledger_low[facing=north]"); map.set(29, 56, 18, "wa_andon_low"); map.set(28, 55, 17, "cushion_wa_indigo");
  map.set(28, 58, 18, "scroll_wa_enso_banner[facing=north]");
}
