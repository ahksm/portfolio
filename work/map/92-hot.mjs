// Lava and fire burn (src/features/health.js), so nobody may walk into them by mistake: wherever one more step from a
// place one can walk to goes into lava or fire (work/hot.mjs), a low wall of the stone underfoot stands there instead.
// A wall of the game cannot be jumped over and does not hide the glow. The edge by the diamond and the cobblestone
// generator is walled by work/map/86-nostalgia.mjs, so that what one clicks there stays in reach.
import { SPAWN, WARPS } from "../../src/places.js";
import { danger } from "../hot.mjs";

const WALLS = [[/tuff/, "tuff_brick_wall"], [/blackstone|basalt|magma|obsidian|netherrack/, "blackstone_wall"], [/deepslate/, "cobbled_deepslate_wall"], [/mossy|moss/, "mossy_cobblestone_wall"], [/andesite/, "andesite_wall"], [/brick/, "stone_brick_wall"]];

export default function hot(map) {
  const name = (x, y, z) => map.name(x, y, z) ?? "";
  const starts = [SPAWN.feet, ...WARPS.map((w) => w.feet)].map(([x, y, z]) => [Math.round(x), Math.round(y), Math.round(z)]);
  const said = [];
  // A wall changes where one can get to: again, until no step is left that goes into the fire.
  for (let round = 0; round < 6; round += 1) {
    const { into } = danger(name, starts), at = new Set(into.values());
    if (!at.size) break;
    for (const k of at) {
      const [x, y, z] = k.split(",").map(Number), under = name(x, y - 1, z), here = name(x, y, z);
      if (/rail|sign|banner|button|lever|pressure_plate/.test(here)) { said.push(`left ${here} at ${k}`); continue; }
      map.set(x, y, z, WALLS.find(([test]) => test.test(under))?.[1] ?? "cobblestone_wall");
      if (under === "magma_block") map.set(x, y - 1, z, "blackstone"); // whoever leans on the wall would stand half on it
      said.push(k);
    }
  }
  if (said.length) console.log(`  walls before lava and fire: ${said.join("; ")}`);
}
