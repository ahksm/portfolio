// Signposts where the ways part, as they stand in a street: a slim post in a foot of stone, arrows of wood that point where
// one goes, a small paper lamp under a roof on top. GUIDES in src/places.js says where and what; src/features/guides.js writes
// on both faces of every arrow and makes it lead there. Also the small board nailed to the gate over the stair into the mine.
// Names decide behaviour (src/world.js): guide_ lets the snow through, guide_sign_ is walked through and not aimed at, guide_lamp_ shines.
import { ARROW, DESCENT, GUIDES } from "../../src/places.js";

const SIDES = ["down", "up", "north", "south", "west", "east"];
const T = { post: "stripped_dark_oak_log", roof: "dark_oak_planks", board: "stripped_spruce_log", stone: "polished_andesite", paper: "bone_block_side", snow: "snow" };
const PX = 16, P = 1 / PX;

// A box with its own uv on every face, inside the picture (the pictures are not repeated). along: "x" or "z", where the grain of
// a board runs; the grain of a stripped log stands upright in its picture, so the faces it has to lie on are turned.
const box = (from, to, texture, along, rotation) => {
  const [w, h, d] = from.map((v, i) => Math.min(16, Math.abs(to[i] - v))), rect = (a, b) => [8 - a / 2, 8 - b / 2, 8 + a / 2, 8 + b / 2];
  const lie = (a, turn) => ({ uv: rect(a, 16), ...(turn && { rotation: 90 }) });
  const own = {
    down: along === "x" ? lie(d, true) : along === "z" ? lie(w) : { uv: rect(w, d) }, up: along === "x" ? lie(d, true) : along === "z" ? lie(w) : { uv: rect(w, d) },
    north: along === "x" ? lie(h, true) : { uv: rect(w, h) }, south: along === "x" ? lie(h, true) : { uv: rect(w, h) },
    west: along === "z" ? lie(h, true) : { uv: rect(d, h) }, east: along === "z" ? lie(h, true) : { uv: rect(d, h) }
  };
  return { from, to, faces: Object.fromEntries(SIDES.map((side) => [side, { texture: `#${texture}`, ...own[side] }])), ...(rotation?.length && { rotation }) };
};
// x and z of a way turned about the upright axis as the game turns models.
const turned = ([x, z], angle) => { const a = (angle * Math.PI) / 180; return [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)]; };

export default function guides(map) {
  let models = 0;
  // Parts given in world blocks, all of them in one place: [x, y, z] of that block. The place has to be free.
  const put = (prefix, cell, parts) => {
    const local = (p) => p.map((v, i) => (v - cell[i] + 0.5) * PX);
    const elements = parts.map(({ from, to, texture, along, turns = [] }) => box(local(from), local(to), texture, along, turns.map(({ axis, angle, origin }) => ({ axis, angle, origin: local(origin) }))));
    const there = map.name(...cell);
    if (there && !/^(snow|short_grass|light)$|_carpet$/.test(there)) throw new Error(`a signpost runs into ${there} at ${cell}`);
    const used = new Set(elements.flatMap((e) => Object.values(e.faces).map((f) => f.texture.slice(1)))), name = `${prefix}_${(models += 1)}`;
    map.define(name, { textures: Object.fromEntries([...used].map((key) => [key, `block/${T[key]}`])), elements });
    map.set(...cell, name);
  };

  for (const guide of GUIDES) {
    const [x, y, z] = guide.at, ground = y - 0.5, half = ARROW.post / 2, t = ARROW.thick / 2;
    let open = true; // snow lies on what has the sky above it
    for (let h = y + 4; h < y + 48 && open; h += 1) if (map.name(x, h, z)) open = false;
    const top = ground + Math.max(...guide.arrows.map(({ up }) => up)) + ARROW.high + 2 * P;

    // ---- The post in its foot of stone, cut at every block, and the lamp on it ----
    const cells = new Map(), add = (cell, part) => { const key = cell.join(); if (!cells.has(key)) cells.set(key, { cell, parts: [] }); cells.get(key).parts.push(part); };
    add([x, y, z], { from: [x - 3 * P, ground, z - 3 * P], to: [x + 3 * P, ground + 2 * P, z + 3 * P], texture: "stone" });
    for (let a = ground + 2 * P; a < top - 1e-6;) {
      const b = Math.min(top, Math.floor(a + 0.5 + 1e-6) + 0.5);
      add([x, Math.round((a + b) / 2), z], { from: [x - half, a, z - half], to: [x + half, b, z + half], texture: "post" });
      a = b;
    }
    const lamp = Math.round(top + 4 * P), ring = (r, y0, y1, texture) => ({ from: [x - r * P, top + y0 * P, z - r * P], to: [x + r * P, top + y1 * P, z + r * P], texture });
    for (const part of [
      ring(3.5, 0, 1, "post"), ring(2.6, 1, 6, "paper"),
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => ({ from: [x + (a * 2.9 - 0.5) * P, top + P, z + (b * 2.9 - 0.5) * P], to: [x + (a * 2.9 + 0.5) * P, top + 6 * P, z + (b * 2.9 + 0.5) * P], texture: "post" })),
      ring(4.6, 6, 7.2, "roof"), ring(3, 7.2, 8.4, "roof"), ...(open ? [ring(4.2, 7.2, 7.8, "snow"), ring(2.6, 8.4, 9, "snow")] : []), ring(1, 8.4, 9.6, "post")
    ]) add([x, lamp, z], part);
    for (const { cell, parts } of cells.values()) put(cell[1] === lamp ? "guide_lamp" : "guide_post", cell, parts);

    // ---- The arrows: a board from the post, its point a square turned half a corner. Each is built along the side of its place
    // that is nearest to where it points and turned from there by half a corner at most, so that it stays inside its place. ----
    const arrows = new Map();
    for (const { yaw, up, long } of guide.arrows) {
      const r = (yaw * Math.PI) / 180, way = [-Math.sin(r), Math.cos(r)], cell = [x + Math.round(way[0]), Math.round(ground + up + ARROW.high / 2), z + Math.round(way[1])];
      let best = null;
      for (const axis of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const angle of [0, 45, -45]) {
        const [a, b] = turned(axis, angle), score = a * way[0] + b * way[1];
        if (!best || score > best.score + 1e-9) best = { axis, angle, score };
      }
      const { axis: [ax, az], angle } = best, along = ax ? "x" : "z", low = ground + up, high = low + ARROW.high, mid = (low + high) / 2, end = long - ARROW.point;
      // s: how far along the axis from the middle of the post, c: across it.
      const at = (s, c) => (ax ? [x + ax * s, z + c] : [x + c, z + az * s]);
      const span = (s0, s1, y0, y1, c, texture) => {
        const [a0, b0] = at(s0, -c), [a1, b1] = at(s1, c);
        return { from: [Math.min(a0, a1), y0, Math.min(b0, b1)], to: [Math.max(a0, a1), y1, Math.max(b0, b1)], texture, along };
      };
      const turn = angle ? [{ axis: "y", angle, origin: [x, mid, z] }] : [], d = ARROW.high / 2 / Math.SQRT2, tip = at(end, 0);
      const parts = [
        { ...span(half - P, end, low, high, t, "board"), turns: turn },
        ...(open ? [{ ...span(half - P, end - P, high, high + 0.6 * P, t - 0.1 * P, "snow"), along: undefined, turns: turn }] : []),
        { ...span(end - d, end + d, mid - d, mid + d, t - 0.15 * P, "board"), turns: [{ axis: ax ? "z" : "x", angle: 45, origin: [tip[0], mid, tip[1]] }, ...turn] }
      ];
      const key = cell.join();
      if (!arrows.has(key)) arrows.set(key, { cell, parts: [] });
      arrows.get(key).parts.push(...parts);
    }
    for (const { cell, parts } of arrows.values()) put("guide_sign", cell, parts);
  }

  // ---- The board over the stair into the mine: nailed to the west face of the beam of its gate, in a dark frame ----
  const { at: [bx, by, bz], width, height } = DESCENT.sign, beam = Math.round(bx) + 0.5, w = width / 2 + 1.5 * P, h = height / 2 + 1.5 * P;
  put("guide_sign", [Math.round(bx), Math.round(by), Math.round(bz)], [
    { from: [beam - P, by - h, bz - w], to: [beam, by + h, bz + w], texture: "post" },
    { from: [beam - 2 * P, by - h + P, bz - w + P], to: [beam - P, by + h - P, bz + w - P], texture: "board", along: "z" }
  ]);
  console.log(`  ${GUIDES.length} signposts with ${GUIDES.reduce((n, g) => n + g.arrows.length, 0)} arrows`);
}
