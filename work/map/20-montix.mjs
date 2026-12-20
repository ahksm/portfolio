// Montix: pictures out of a few words. The house is as it was found, with the turquoise altar and its purple smoke; a painter of
// prints has moved in around it: the same picture on five screens, from the bare paper to the finished sheet. Of the second altar,
// which was of gold, the stones are left; cloth is dyed there.
import { tatami } from "./01-wa.mjs";
import { chance } from "../map-lib.mjs";
import { PICTURES } from "../../src/places.js";

const [BLACK, RED, BLUE, GREY, PINK, YELLOW, SKY, ORANGE, WHITE] = [0, 1, 4, 7, 9, 11, 12, 14, 15]; // dyes
const STAGES = [
  null, // paper
  [["bt", GREY], ["mc", GREY]], // two strokes: a mountain and the sun
  [["bt", SKY], ["mc", PINK]], // the first thin colour
  [["gra", YELLOW], ["mc", RED], ["bt", BLUE], ["bs", SKY]],
  [["gra", ORANGE], ["mc", RED], ["bt", BLUE], ["bs", SKY], ["bts", WHITE], ["tts", WHITE]] // and the waves
];

export default function montix(map) {
  const put = (x, y, z, state) => map.set(x, y, z, state);

  // ---- The screens along the wall across from the door, which runs like a stair ----
  STAGES.forEach((picture, i) => {
    const x = -26 + i, z = -19 - i;
    put(x, 50, z, "byobu_panel[facing=south]");
    if (picture) map.banner([x, 51.67, z], 315, WHITE, picture, { off: 0.08, size: 1.5 });
  });

  // ---- The painter's place: a low table on mats, a lamp, the light in the floor ----
  put(-24, 50, -17, "chabudai_paper_mat"); put(-23, 50, -17, "chabudai_ink_mat");
  put(-24, 50, -18, "cushion_plum_mat"); put(-23, 50, -18, "cushion_teal_mat"); put(-24, 50, -16, "andon_mat"); put(-25, 50, -18, "cup_spots");
  tatami(map, [-25, 50, -19], [-23, 50, -18], [-25, -18]); tatami(map, [-24, 50, -16], [-23, 50, -16], [-24, -16]);
  // The wall of colours: a shelf at the height of the hand, one over the head, brushes between them.
  map.fill([-27, 50, -15], [-23, 50, -15], "dark_oak_slab[type=top]"); map.fill([-27, 53, -15], [-23, 53, -15], "dark_oak_slab[type=top]");
  ["cup_dyes_a", "cup_brushes", "cup_dyes_b", "cup_dyes_c", "cup_brushes"].forEach((what, i) => put(-27 + i, 51, -15, `${what}[facing=north]`));
  for (const x of [-27, -26, -24]) put(x, 52, -15, "brush_rack[facing=north]");
  for (const [x, what] of [[-27, "cup_dyes_c"], [-26, "cup_towels"], [-24, "cup_dyes_a"], [-23, "bonsai"]]) put(x, 54, -15, `${what}[facing=north]`);
  put(-25, 52, -15, "chochin_white");
  // Paper in rolls in the corner.
  for (const z of [-17, -16]) { put(-28, 50, z, "scroll_rack[facing=east]"); put(-28, 51, z, "scroll_rack[facing=east]"); }
  put(-28, 52, -17, "cup_vase"); put(-28, 50, -15, "tansu_drawers[facing=east]"); put(-28, 51, -15, "cup_dyes_b[facing=east]");
  put(-27, 50, -18, "tansu_doors[facing=east]"); put(-27, 51, -18, "cup_brushes"); 

  // ---- Where the gold was: tubs of dye on the old stones, the wet cloth over a pole: short, under the beam, so that it does not
  // hide the pictures of the visitors on the wall behind from the door ----
  map.fill([-22, 51, -19], [-18, 54, -14], (x, y, z) => (/purple/.test(map.name(x, y, z) ?? "") ? null : undefined));
  for (const [x, z, what] of [[-21, -18, "vat_indigo"], [-19, -18, "vat_teal[facing=east]"], [-21, -16, "vat_plum[facing=west]"], [-19, -16, "vat_rust"], [-20, -18, "smooth_stone_slab"], [-20, -16, "smooth_stone_slab"], [-21, -17, "smooth_stone_slab"], [-19, -17, "smooth_stone_slab"], [-20, -17, "smooth_stone"]]) put(x, 50, z, what);
  [["indigo", -21], ["plum", -20], ["teal", -19]].forEach(([dye, x]) => put(x, 54, -17, `cloth_banner_silk_${dye}_short`));
  for (const x of [-22, -18]) put(x, 54, -17, "string_bamboo");
  put(-20, 51, -17, "cup_dyes_c"); put(-20, 51, -15, "cup_towels");

  // ---- The far corner: an easel with a half painted picture, prints drying over it ----
  put(-20, 50, -25, "easel[facing=south]"); put(-20, 50, -24, "stool"); put(-21, 50, -24, "cup_dyes_b"); put(-19, 50, -24, "cup_spots"); put(-21, 50, -23, "cup_spots[facing=east]");
  const dry = (y, z, from, names) => names.forEach((name, i) => put(from + i, y, z, name ? `string_print_${name}` : "string_bare"));
  dry(53, -13, -22, ["crane", "sketch", null, "mountain", "wave"]);

  // ---- The other wall: the pictures of the visitors hang there in frames (src/features/pictures.js); the line of prints that
  // dried across this end of the room went to make room for them ----
  put(-16, 50, -25, "tansu_drawers[facing=south]"); put(-16, 51, -25, null); put(-17, 50, -26, "andon");
  put(-14, 50, -23, "bonsai[facing=south]"); put(-13, 50, -22, "tansu_doors[facing=south]"); put(-13, 51, -22, "cup_tea[facing=south]");
  put(-12, 50, -19, "loom[facing=west]"); put(-12, 51, -19, "cup_towels[facing=west]");

  // ---- Where one asks for a picture: a lectern before the altar, its reader facing the wall of pictures ----
  { const [x, y, z] = PICTURES.lectern; put(x, y, z, "lectern[facing=south,has_book=true]"); }

  // ---- The store at the narrow end ----
  for (const x of [-22, -21, -20]) { put(x, 50, -11, "scroll_rack[facing=north]"); if (x !== -20) put(x, 51, -11, "scroll_rack[facing=north]"); }
  put(-20, 51, -11, "cup_dyes_a"); put(-22, 50, -12, "barrel[facing=up]"); put(-22, 51, -12, "cup_brushes"); put(-19, 50, -12, "tansu_drawers[facing=west]"); put(-19, 51, -12, "andon");

  // ---- Two beams below the ceiling, paper lanterns under them and between ----
  for (const z of [-17, -21]) map.fill([-27, 55, z], [-13, 55, z], (x, y) => (map.name(x, y, z) ? undefined : "stripped_dark_oak_log[axis=x]"));
  for (const [x, y, z] of [[-25, 54, -17], [-21, 54, -21], [-18, 55, -25], [-14, 54, -21], [-16, 55, -16], [-21, 55, -12]]) if (!map.name(x, y, z)) put(x, y, z, "chochin_white"); else throw new Error(`no room for a lantern at ${x}, ${y}, ${z}: ${map.name(x, y, z)}`);
  // A long picture on the floor on the way to the painter, not finished yet.
  ["left", "mid", "right"].forEach((part, i) => put(-21 + i, 50, -14, `scroll_${part}_carpet[facing=south]`));

  // ---- The long wall on the way to Sorevis: one grid of polished stone, now patched by many hands, mossy at its foot ----
  map.fill([-17, 50, -9], [-13, 52, -2], (x, y, z) => {
    if (map.name(x, y, z) !== "polished_andesite") return undefined;
    const patch = chance(x >> 1, y, z >> 1, 181), one = chance(x, y, z, 182);
    return patch < 0.42 ? (one < 0.3 ? "andesite" : one < 0.62 ? "stone_bricks" : y === 50 || one < 0.8 ? "mossy_stone_bricks" : "cracked_stone_bricks") : y === 50 && one < 0.25 ? "mossy_cobblestone" : undefined;
  });
  put(-13, 50, -7, "wa_toro"); // a block off the way to the door, which keeps three

  // ---- The name across the corner over the door ----
  [["left", -15, -14], ["mid", -14, -15], ["right", -13, -16]].forEach(([part, x, z]) => { put(x, 55, z, `kanban_se_top_${part}`); put(x, 54, z, `kanban_se_low_${part}`); });
  for (const [x, z] of [[-16, -13], [-12, -17]]) put(x, 54, z, "chochin_white");
  [[-15, -14], [-14, -15], [-13, -16]].forEach(([x, z], i) => put(x, 53, z, `cloth_banner_noren_se_plum${i === 1 ? "_mark" : ""}`));
}
