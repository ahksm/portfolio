// Mistakes of the imported island that a visitor could fall into or get stuck in.
export default function repairs(map) {
  // Holes in the paving of the plaza, straight through to the hollow under it.
  const holes = [], open = (n) => !n || /grass$|bluet|poppy|dandelion|daisy|carpet/.test(n);
  for (let x = -24; x <= 24; x += 1) for (let z = -22; z <= 24; z += 1) {
    if (![49, 50, 51].every((y) => open(map.name(x, y, z)))) continue;
    let y = 49; while (y > 0 && open(map.name(x, y, z))) y -= 1;
    const around = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => map.name(x + dx, 49, z + dz)).length;
    if (y < 44 && around >= 2) holes.push([x, z]);
  }
  for (const [x, z] of holes) map.set(x, 49, z, "polished_andesite");
  // Grass and flowers that grow on nothing: the block under them was lost.
  const floating = [];
  map.each((x, y, z, { name }) => { if (/^(short_grass|azure_bluet|poppy|dandelion|oxeye_daisy)$/.test(name) && !map.name(x, y - 1, z)) floating.push([x, y - 1, z]); });
  for (const at of floating) map.set(...at, "grass_block");
  console.log(`  ground put under ${floating.length} plants, ${floating.slice(0, 40).map((h) => h.join()).join(" ")}`);
  console.log(`  holes closed: ${holes.map((h) => h.join()).join(" ")}`);
}
