// The map of the island, on M and on the button with the folded map on phones: the island seen from above as its blocks lie
// now, the names of its parts (DISTRICTS in src/places.js) where they are, a red arrow where one stands and looks, and every
// place of /tp beside it. A click on a name or a place goes there, as the compass does. M or Esc closes it.
// The picture is drawn once, from the blocks of the world, in flat colours by what a block is: roofs, wood, stone, earth, snow,
// trees, water. Small things (lanterns, fences, carpets, furniture) are left out, so that the ground under them shows and the
// map stays quiet; every block is shaded by its height and darker south-east of what is higher, as on a map of hills.
import * as THREE from "three";
import { pick, t } from "../lang.js";
import { DISTRICTS, ISLAND_MAP, SPAWN, WARPS } from "../places.js";
import { PASSABLE } from "../world.js";

const TEXT = {
  title: { en: "Island Map", ru: "Карта острова" },
  here: { en: "You are here: %s", ru: "Вы здесь: %s" },
  island: { en: "on the island", ru: "на острове" },
  places: { en: "Teleport", ru: "Телепорт" },
  hint: { en: "M or Esc closes the map", ru: "M или Esc — закрыть карту" },
  you: { en: "You", ru: "Вы" },
  board: { en: "Island map", ru: "Карта острова" },
  open: { en: "Open the island map", ru: "Открыть карту острова" }
};

// Seen through from above: what is small, thin or hangs in the air.
const SMALL = /_fence$|_fence_gate$|_wall$|_pane$|_bars$|lantern$|^chain$|candle|^potted_|flower_pot|_head$|_skull$|_button$|^lever$|rail$|_sign$|banner|^light$|^barrier$|^(ny|wa|cup|stand|cloth|cushion|guide|toro|onsen|string|bulb|ball|gift|present|icicle|wreath|kanban|shoji|chochin|andon|mine)_|^bamboo$|^scaffolding$|_trapdoor$|_door$|^ladder$|^vine$|^cobweb$/;
const WOOL = { white: 0xe8e8e8, orange: 0xd8782f, magenta: 0xb04fb0, light_blue: 0x5fa0d0, yellow: 0xe3c33a, lime: 0x79b833, pink: 0xe795b0, gray: 0x4a4f54, light_gray: 0x9d9d97, cyan: 0x2b7f8c, purple: 0x7a2fa8, blue: 0x35399d, brown: 0x6a4429, green: 0x55702c, red: 0x9c2f2a, black: 0x2a2a30 };
// The colour of a block seen from above, the first rule that fits.
const COLOURS = [
  [/^(snow|snow_block|powder_snow|grass_block)$/, 0xe9eef3], [/ice$/, 0xb6d4ec], [/^water$|bubble_column/, 0x4a7fc1], [/^lava$|magma/, 0xd8641c],
  [/cherry_leaves|^pink_wool$|flowering_azalea/, 0xefb4cd], [/spruce_leaves/, 0x3f6a4d], [/_leaves$|^azalea$|moss_block|^bush$/, 0x527f55],
  [/glowstone|sea_lantern|shroomlight|_lamp$|froglight/, 0xf3c35b], [/glass/, 0xa9c6d6],
  [/nether_brick|nether_wart_block|^netherrack$|crimson|^red_sandstone|mangrove/, 0x93403a], [/deepslate_(tile|brick)|blackstone/, 0x4b4f5a],
  [/terracotta$/, (name) => ({ red_terracotta: 0x9b4a3a, white_terracotta: 0xcfb7a6, cyan_terracotta: 0x5b6b6b, terracotta: 0x9a5e43 })[name] ?? 0x8a6a55],
  [/_(wool|concrete|concrete_powder)$/, (name) => WOOL[name.replace(/_(wool|concrete|concrete_powder)$/, "")] ?? 0x9d9d97],
  [/^(dark_oak|spruce|jungle|acacia|stripped_dark_oak|stripped_spruce)_|^(dark_oak|spruce)_|barrel/, 0x6e4c33], [/oak_|birch_|bamboo_|cherry_(planks|log|wood|stairs|slab)|^stripped_|_planks$|_log$|_wood$/, 0xb08a5c],
  [/sandstone|end_stone/, 0xe3d6b0], [/quartz|calcite|bone_block|^white_|polished_diorite|^diorite/, 0xe8e4da],
  [/^dirt_path$/, 0xa3845a], [/dirt|podzol|mud|farmland|^clay$/, 0x8d6c4a], [/gravel/, 0x8c8783],
  [/tuff/, 0x8b8a7d], [/deepslate/, 0x585b63], [/stone|andesite|cobble|granite|brick/, 0x9d9d9d]
];
const colourOf = (name) => { const rule = COLOURS.find(([test]) => test.test(name)); const c = rule ? (typeof rule[1] === "function" ? rule[1](name) : rule[1]) : 0x8a8a8a; return [c >> 16, (c >> 8) & 255, c & 255]; };

export function overview(game) {
  const { gui, world, player, camera, isTouch } = game;
  let picture = null; // { canvas, x, z, w, d }: drawn on the first look

  function draw() {
    const { lo, hi } = world.bounds, top = new Map(), seen = [lo[0] - 1, hi[0] + 1, lo[2] - 1, hi[2] + 1];
    const colours = new Map(), colour = (name) => { if (!colours.has(name)) colours.set(name, colourOf(name)); return colours.get(name); };
    // The first block from above that is not small; the mine under the island does not show.
    for (let x = lo[0]; x <= hi[0]; x += 1) for (let z = lo[2]; z <= hi[2]; z += 1) {
      for (let y = hi[1]; y > 30; y -= 1) {
        const name = world.nameAt(x, y, z);
        if (!name || PASSABLE.test(name) || SMALL.test(name)) continue;
        top.set(`${x},${z}`, [y, name]);
        seen[0] = Math.min(seen[0], x); seen[1] = Math.max(seen[1], x); seen[2] = Math.min(seen[2], z); seen[3] = Math.max(seen[3], z);
        break;
      }
    }
    const [x0, x1, z0, z1] = [seen[0] - 2, seen[1] + 2, seen[2] - 2, seen[3] + 2], w = x1 - x0 + 1, d = z1 - z0 + 1;
    const canvas = Object.assign(document.createElement("canvas"), { width: w, height: d }), context = canvas.getContext("2d"), image = context.createImageData(w, d);
    for (const [key, [y, name]] of top) {
      const [x, z] = key.split(",").map(Number), above = top.get(`${x - 1},${z - 1}`)?.[0] ?? y;
      // Higher is lighter; south-east of something higher lies its shadow, north-west of a rise its lit edge.
      const k = Math.min(1.15, Math.max(0.72, 0.9 + (y - 50) * 0.007)) * (above > y ? 0.8 : above < y ? 1.1 : 1), i = ((z - z0) * w + (x - x0)) * 4;
      colour(name).forEach((v, c) => { image.data[i + c] = Math.min(255, Math.round(v * k)); });
      image.data[i + 3] = 255;
    }
    context.putImageData(image, 0, 0);
    return { canvas, x: x0, z: z0, w, d };
  }

  function go(id) {
    gui.close();
    if (!isTouch) game.capturePointer();
    game.travel.to(id);
  }

  const ahead = new THREE.Vector3();
  gui.addScreen("map", ({ el, button }) => {
    picture ??= draw();
    const { canvas, x, z, w, d } = picture, at = (px, pz) => [`${((px - x + 0.5) / w) * 100}%`, `${((pz - z + 0.5) / d) * 100}%`];
    const box = el("div", { className: "overview-map" });
    box.style.setProperty("--ratio", `${w} / ${d}`);
    const copy = el("canvas", { width: w, height: d, ariaHidden: "true" });
    copy.getContext("2d").drawImage(canvas, 0, 0);
    box.append(copy);
    for (const part of DISTRICTS) {
      if (!part.label) continue;
      const warp = part.warp && WARPS.find((place) => place.id === part.warp);
      const label = warp ? el("button", { type: "button", className: "label", textContent: pick(part.name), onclick: () => go(warp.id) }) : el("span", { className: "label", textContent: pick(part.name) });
      [label.style.left, label.style.top] = at(...part.label);
      box.append(label);
    }
    // Where one stands, pointing where one looks.
    camera.getWorldDirection(ahead);
    const you = el("i", { className: `you ${player.pos.y < 46 ? "under" : ""}`, title: pick(TEXT.you) });
    [you.style.left, you.style.top] = at(player.pos.x, player.pos.z);
    you.style.transform = `rotate(${Math.atan2(ahead.x, -ahead.z)}rad)`;
    box.append(you);
    // The other visitors (src/features/company.js); a click goes to one.
    for (const { name, at: [px, , pz], go: visit } of game.company?.where() ?? []) {
      const other = el("button", { type: "button", className: "label other", textContent: name, onclick: () => { gui.close(); if (!isTouch) game.capturePointer(); visit(); } });
      [other.style.left, other.style.top] = at(px, pz);
      box.append(other);
    }

    const here = game.districts?.at(player.pos.x, player.pos.y + 0.1, player.pos.z);
    const list = el("div", { className: "overview-list" }, el("p", { className: "here", textContent: pick(TEXT.here).replace("%s", here ? pick(here.name) : pick(TEXT.island)) }), el("h3", { textContent: pick(TEXT.places) }),
      ...WARPS.filter((place) => !place.secret).map((place) => el("button", { type: "button", onclick: () => go(place.id) }, el("span", { textContent: pick(place.name) }), el("span", { textContent: `/tp ${place.id}` }))));
    return [
      el("h2", { className: "menu-title", textContent: pick(TEXT.title) }),
      el("div", { className: "overview" }, box, list),
      el("div", { className: "menu-footer" }, button(t("gui.done"), () => gui.back(), { className: "wide" }), isTouch ? "" : el("span", { className: "overview-hint", textContent: pick(TEXT.hint) }))
    ];
  });
  game.openMap = () => gui.open("map");

  // ---- The same map on a board where one arrives (ISLAND_MAP): the island with a few names, large enough to read from there ----
  if (!game.signs) return;
  const board = game.signs.picture({ ...ISLAND_MAP, size: [512, 512], draw(ctx, w, h) {
    ctx.fillStyle = "#1d2636"; ctx.fillRect(0, 0, w, h);
    if (!picture) return;
    const head = 44, scale = Math.min((w - 12) / picture.w, (h - head - 8) / picture.d), left = (w - picture.w * scale) / 2, top = head + (h - head - picture.d * scale) / 2;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(picture.canvas, left, top, picture.w * scale, picture.d * scale);
    const at = (px, pz) => [left + (px - picture.x + 0.5) * scale, top + (pz - picture.z + 0.5) * scale];
    const text = (words, x, y, size, colour) => {
      ctx.font = `${size}px Minecraft`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const half = ctx.measureText(words).width / 2 + size * 0.25, cx = Math.min(w - half - 4, Math.max(half + 4, x));
      ctx.fillStyle = "rgba(0, 0, 0, 0.72)"; ctx.fillRect(cx - half, y - size * 0.66, half * 2, size * 1.24);
      ctx.fillStyle = colour; ctx.fillText(words, cx, y);
    };
    ctx.fillStyle = "#ffe27a"; ctx.font = "32px Minecraft"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(pick(TEXT.board), w / 2, head / 2 + 2);
    for (const part of DISTRICTS) if (part.short) { const [x, y] = at(...part.label); text(pick(part.short), x, y, 24, "#ffffff"); }
    const [x, y] = at(SPAWN.feet[0], SPAWN.feet[2]);
    ctx.fillStyle = "#ff4040"; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    text(pick(TEXT.you), x, y + 26, 22, "#ff8a80");
  } });
  // Drawn when the page has a moment to spare after the world is there, not while it loads.
  const paint = () => { picture ??= draw(); board.redraw(); };
  if (window.requestIdleCallback) window.requestIdleCallback(paint, { timeout: 4000 }); else window.setTimeout(paint, 1500);
  const [bx, by, bz] = ISLAND_MAP.at;
  // Turned by half a corner, so a row of small boxes along it (like the arrows of guides.js).
  for (const s of [-0.75, -0.25, 0.25, 0.75]) game.interact.addTarget({ at: [bx + s * Math.SQRT1_2, by, bz - s * Math.SQRT1_2], size: [0.4, ISLAND_MAP.height, 0.4], reach: 8, label: () => pick(TEXT.open), use: () => gui.open("map") });
}
