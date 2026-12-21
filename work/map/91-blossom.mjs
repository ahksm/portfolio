// The crowns of the cherry trees were pink and white stained glass mixed with wool, hundreds of see-through cubes one behind
// the other. The game has had leaves for that tree since 1.20, so the crowns are made of them; the wool stays inside.
const CROWN = /^(pink_wool|(pink|white)_stained_glass)$/;
const AROUND = [];
for (let x = -1; x <= 1; x += 1) for (let y = -1; y <= 1; y += 1) for (let z = -1; z <= 1; z += 1) if (x || y || z) AROUND.push([x, y, z]);
const SIDES = AROUND.filter((d) => d.filter(Boolean).length === 1);

export default function blossom(map) {
  const seen = new Set(), key = (x, y, z) => `${x},${y},${z}`, is = (x, y, z) => CROWN.test(map.name(x, y, z) ?? "");
  for (let x = -60; x <= 60; x += 1) for (let z = -75; z <= 55; z += 1) for (let y = 56; y <= 85; y += 1) {
    if (!is(x, y, z) || seen.has(key(x, y, z))) continue;
    const crown = [[x, y, z]];
    seen.add(key(x, y, z));
    for (const [a, b, c] of crown) for (const [i, j, k] of AROUND) {
      const next = [a + i, b + j, c + k];
      if (is(...next) && !seen.has(key(...next))) { seen.add(key(...next)); crown.push(next); }
    }
    if (crown.length < 100) continue; // a window or a thing
    const inside = new Set(crown.filter(([a, b, c]) => SIDES.every(([i, j, k]) => is(a + i, b + j, c + k) || /_(log|wood)$/.test(map.name(a + i, b + j, c + k) ?? ""))).map((p) => key(...p)));
    for (const p of crown) map.set(...p, inside.has(key(...p)) ? "pink_wool" : "cherry_leaves");
  }
}
