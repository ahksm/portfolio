// Style 1: the street of a snowy hot-spring town. Rough cobble, quiet and gray, with clusters of andesite, moss along the walls
// and a little gravel at the edge; no kerb. The edge is made by the snow, which lies in heaps of different heights and comes over
// the outer row here and there, and by low stone posts between the lights.
export const name = "snowy onsen street";
export const round = { inner: 1, outer: 0 };
export const wall = "cobblestone";
export const porch = "stone_bricks";

export default function onsen({ patches }) {
  const stone = patches({ cobblestone: 62, andesite: 18, mossy_cobblestone: 12, gravel: 8 }, { salt: 1, only: {
    mossy_cobblestone: ({ near }) => near.wall < 2 || near.water < 2 || near.tree < 2, gravel: ({ edge, step, near }) => edge < 3 && !step && near.door > 2
  } });
  // Snow blown over the outer row, in strips and never before a door or where ways meet.
  const drift = ({ edge, step, crossing, near, noise }) => (edge === 1 && !step && !crossing && near.door > 2 && noise(4, 7) > 0.6 ? 1 + (noise(4, 7) > 0.72) : 0);

  return {
    ground(cell) {
      if (cell.step) return `${stone(cell) === "andesite" ? "andesite" : "cobblestone"}_stairs[facing=${cell.step}]`;
      if (cell.near.door === 1 && cell.kind !== "garden") return "stone_bricks"; // the threshold of a house, a bridge, a gate
      const layers = drift(cell);
      return { state: stone(cell), over: layers ? `snow[layers=${layers}]` : null };
    },

    beside(spot) {
      const { far, near, most, run, along, noise, chance, inner, side, step } = spot;
      if (far === 1 && most > 1 && run && side && !step && (along + (/north|west/.test(side) ? 0 : 6)) % 12 === 0) return ["cobblestone_wall", "snow[layers=1]"];
      if (far === 2 && most > 0 && noise(3, 11) > 0.68 && chance(3) < 0.6) return "sweet_berry_bush[age=3]";
      // One or two layers at the stone, three or four behind it, a heap in a corner and against a wall.
      const high = (far === 1 ? 1 : 2) + Math.round(noise(3, 5) * 2) + (inner ? 1 : 0) + (near.wall === 1 ? 2 : 0);
      return `snow[layers=${Math.max(1, Math.min(high, most ? 6 : near.wall === 1 ? 3 : 2))}]`;
    }
  };
}
