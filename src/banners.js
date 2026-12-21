// Banners of the imported world: the game's 20x40 cloth under a wooden bar, hanging flat
// on the wall. One mesh per design; the cloth sways in the shader.
import * as THREE from "three";
import { blockMaterial } from "./sky.js";
import { image } from "./world.js";

// Banner dye colours, indexed by the value stored in 1.12 banner NBT
// (0=black ... 15=white). RGB from Minecraft's dye table.
const BANNER_DYE = [
  "#1d1d21", "#b02e26", "#5e7c16", "#835432", "#3c44aa", "#8932b8", "#169c9c", "#9d9d97",
  "#474f52", "#f38baa", "#80c71f", "#fed83d", "#3ab3da", "#c74ebd", "#f9801d", "#f9fffe"
];
// 1.12 banner pattern codes -> modern texture file names (textures/entity/banner/*).
const BANNER_PATTERN = {
  b: "base", bo: "border", bri: "bricks", mc: "circle", cre: "creeper", cr: "cross",
  cbo: "curly_border", ld: "diagonal_left", rd: "diagonal_right", lud: "diagonal_up_left",
  rud: "diagonal_up_right", flo: "flower", gra: "gradient", gru: "gradient_up",
  hh: "half_horizontal", hhb: "half_horizontal_bottom", vh: "half_vertical", vhr: "half_vertical_right",
  moj: "mojang", mr: "rhombus", sku: "skull", ss: "small_stripes",
  bl: "square_bottom_left", br: "square_bottom_right", tl: "square_top_left", tr: "square_top_right",
  sc: "straight_cross", bs: "stripe_bottom", cs: "stripe_center", dls: "stripe_downleft",
  drs: "stripe_downright", ls: "stripe_left", ms: "stripe_middle", rs: "stripe_right",
  ts: "stripe_top", bt: "triangle_bottom", tt: "triangle_top", bts: "triangles_bottom", tts: "triangles_top"
};

// banners: [{ at, facing, base (a dye), patterns: [{ p, c }], wall }] from assets/imported/world.json;
// those of work/map have turn (degrees, the yaw of the game) instead of facing, and may have off and size.
export async function buildBanners({ banners, world, textures }) {
  const YAW = { south: 0, north: Math.PI, east: Math.PI / 2, west: -Math.PI / 2 };
  const designs = new Map();
  for (const banner of banners) {
    if (!banner.wall) continue;
    const key = JSON.stringify([banner.base, banner.patterns]);
    if (!designs.has(key)) designs.set(key, []);
    designs.get(key).push(banner);
  }
  const base = await image(`${textures}/entity/banner_base.png`);
  const W = 5 / 6, TOP = 0.354, H = 5 / 3, ROWS = 8;
  return Promise.all([...designs.values()].map(async (list) => {
    const { base: dye, patterns = [] } = list[0];
    const c = document.createElement("canvas"); c.width = 20; c.height = 42; // cloth, then the bar
    const x = c.getContext("2d");
    x.drawImage(tintRegion(base, 1, 1, 20, 40, BANNER_DYE[dye]), 0, 0);
    for (const { p, c: ink } of patterns) {
      const pattern = await image(`${textures}/entity/banner/${BANNER_PATTERN[p]}.png`).catch(() => null);
      if (pattern) x.drawImage(tintRegion(pattern, 1, 1, 20, 40, BANNER_DYE[ink]), 0, 0);
    }
    x.drawImage(base, 2, 44, 20, 2, 0, 40, 20, 2);
    const map = new THREE.CanvasTexture(c);
    map.magFilter = THREE.NearestFilter; map.minFilter = THREE.NearestFilter; map.generateMipmaps = false;
    map.colorSpace = THREE.SRGBColorSpace;

    const pos = [], normal = [], uv = [], tex = [], shade = [], index = [];
    for (const b of list) {
      const [bx, by, bz] = b.at;
      const { off = -0.354, size = 1 } = b, turn = b.turn === undefined ? YAW[b.facing] : (-b.turn * Math.PI) / 180;
      const s = Math.sin(turn), k = Math.cos(turn);
      const [skyLevel, lampLevel] = world.lightAt(bx, by, bz);
      // The cloth hides name tags behind it, as walls do (world.sees).
      const left = (-W / 2) * size, low = (TOP - H) * size;
      world.screen?.([bx + left * k + off * s, by + low, bz - left * s + off * k], [W * size * k, 0, -W * size * s], [0, H * size, 0]);
      const strip = (points) => { // points: [x, y, out, u, v, sway]
        const v = pos.length / 3;
        for (let [px, py, out, u, t, sway] of points) {
          px *= size; py *= size; out += off; sway *= size;
          pos.push(bx + px * k + out * s, by + py, bz - px * s + out * k);
          normal.push(s, 0, k); uv.push(u, 1 - t / 42); tex.push(sway * 255, 1, 4, 0); shade.push(skyLevel * 255, lampLevel * 255, 255, 220);
        }
        for (let i = 0; i + 3 < points.length; i += 2) index.push(v + i, v + i + 2, v + i + 3, v + i, v + i + 3, v + i + 1);
      };
      strip(Array.from({ length: (ROWS + 1) * 2 }, (_, i) => {
        const t = (i >> 1) / ROWS;
        return [i & 1 ? W / 2 : -W / 2, TOP - t * H, 0, i & 1, t * 40, t * t];
      }));
      const bar = [[-W / 2, TOP, 0.014, 0, 40, 0], [W / 2, TOP, 0.014, 1, 40, 0], [-W / 2, TOP - 1 / 12, 0.014, 0, 42, 0], [W / 2, TOP - 1 / 12, 0.014, 1, 42, 0]];
      strip(bar);
    }
    const g = new THREE.BufferGeometry();
    const set = (name, array, size, normalized) => g.setAttribute(name, new THREE.BufferAttribute(array, size, normalized));
    set("position", new Float32Array(pos), 3); set("normal", new Float32Array(normal), 3); set("uv", new Float32Array(uv), 2);
    set("aTex", new Uint16Array(tex), 4); set("aLight", new Uint8Array(shade), 4, true);
    set("aTint", new Uint8Array((pos.length / 3) * 4).fill(255), 4, true);
    g.setIndex(index);
    const mesh = new THREE.Mesh(g, blockMaterial({ map, kind: "solid", single: true }));
    mesh.receiveShadow = mesh.castShadow = true;
    return mesh;
  }));
}

function tintRegion(img, sx, sy, sw, sh, hex) {
  const c = document.createElement("canvas"); c.width = sw; c.height = sh;
  const x = c.getContext("2d"); x.imageSmoothingEnabled = false;
  x.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  x.globalCompositeOperation = "multiply"; x.fillStyle = hex; x.fillRect(0, 0, sw, sh);
  x.globalCompositeOperation = "destination-in"; x.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  return c;
}
