// Montix: a studio where everything is gold on black.
import { blend, board, swap } from "../map-lib.mjs";
import { old } from "../north.mjs";

const { HOUSES } = old;

export default function montix(map) {
  const { sign } = HOUSES.find((h) => h.project === "montix");
  const gold = blend({ gold_block: 3, raw_gold_block: 1 });
  const a = [-27, 49, -26], b = [-9, 57, -11];
  swap(map, a, b, /^(granite|jungle_planks|stone|clay|cracked_stone_bricks|cyan_terracotta|andesite|polished_andesite|diorite|polished_diorite|smooth_stone)$/, (x, y, z) => {
    if (y === 49) return (x + z) % 4 === 0 ? "polished_blackstone" : "blackstone";
    if (z > -13 || x > -11) return undefined; // the outside keeps its stone
    return y === 53 ? "gold_block" : y > 53 ? "black_concrete" : "polished_blackstone_bricks";
  });
  swap(map, a, b, /shulker/, "gold_block"); swap(map, a, b, /purple_stained_glass_pane/, "yellow_stained_glass_pane");
  swap(map, a, b, /diamond_block/, gold); swap(map, a, b, /smooth_stone_slab/, "polished_blackstone_slab"); swap(map, a, b, /iron_trapdoor/, null);
  board(map, sign, "black_concrete", "gold_block");
  for (const x of [-14, -8]) map.fill([x, 50, -16], [x, 53, -16], (p, y, z) => (map.name(p, y, z) ? undefined : "polished_blackstone_wall"));
  // A photo booth: a white background with lights, a camera, frames with finished pictures.
  map.set(-15, 50, -15, "observer[facing=north]"); map.set(-15, 51, -15, "end_rod"); 
  for (const [x, y, z, what] of [[-23, 51, -19, "ochre_froglight"], [-17, 51, -22, "ochre_froglight"], [-20, 56, -18, "ochre_froglight"], [-17, 56, -15, "ochre_froglight"], [-22, 56, -21, "ochre_froglight"]]) if (map.name(x, y, z) || y > 55) map.set(x, y, z, what);
}
