// The windows of the old houses were white banners with a black cross before grey glass, two or three over one another: they
// swayed in the wind, through each other and through the glass. Now they are paper screens that stand still.
const OUT = { south: [0, 1], north: [0, -1], east: [1, 0], west: [-1, 0] };
const GLASS = /^(light_gray_stained_)?glass(_pane)?$/;

export default function shoji(map) {
  const free = (x, y, z) => { const name = map.name(x, y, z); return !name || name === "snow"; };
  const covered = new Set();
  const screens = map.unhang(({ base, facing, patterns }) => OUT[facing] && base === 15 && patterns.map(({ p, c }) => p + c).join() === "bo0,sc0");
  for (const { at: [x, y, z], facing } of screens) {
    const [dx, dz] = OUT[facing], behind = [0, -1].map((h) => map.name(x - dx, y + h, z - dz) ?? ""), glass = behind.some((name) => GLASS.test(name));
    for (const h of [0, -1]) {
      if (!behind[-h] || (glass && !GLASS.test(behind[-h])) || !free(x, y + h, z)) continue;
      map.set(x, y + h, z, `wa_shoji[facing=${facing}]`);
      covered.add(`${x - dx},${y + h},${z - dz}`);
    }
  }
  // Grey glass without a frame: whole blocks become blocks of paper window, thin panes a window in the middle of the wall.
  const bare = [];
  map.each((x, y, z, { name }) => { if (/^light_gray_stained_glass(_pane)?$/.test(name) && y > 50) bare.push([x, y, z, name]); });
  let boxes = 0, panes = 0;
  for (const [x, y, z, name] of bare) {
    if (covered.has(`${x},${y},${z}`)) continue;
    if (name === "light_gray_stained_glass") { map.set(x, y, z, "wa_shoji_box"); boxes += 1; continue; }
    const along = [-1, 1].some((d) => map.name(x + d, y, z)); // the wall runs west to east
    map.set(x, y, z, `wa_window[facing=${along ? "south" : "east"}]`); panes += 1;
  }
  console.log(`  ${screens.length} banners, ${covered.size} screens, ${boxes} blocks and ${panes} panes of paper`);
}
