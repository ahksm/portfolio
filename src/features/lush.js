// Life in the lush cave: spores in the air under the blossoms, water that drips from the stalactites with a
// drop on the floor, and glowing berries that can be picked; they grow back after two minutes.
import { pick } from "../lang.js";
import { between } from "../mobs.js";

const TEXT = {
  berries: { en: "Glow berries", ru: "Светящиеся ягоды" },
  eaten: { en: "Tasty. A little bright.", ru: "Вкусно. Немного ярко." }
};
const GROWS = 120000; // ms
const NEAR = 14, HEIGHT = 18; // blocks around the visitor
const { random, floor, hypot, sqrt } = Math;

export function lush(game) {
  const { world, player, particles, audio, interact, gui } = game;

  // ---- Columns of 16 x 16, so that only a few blocks are looked at ----
  const places = new Map();
  for (const { x, y, z, name } of world.find(/^(spore_blossom|pointed_dripstone)$/)) {
    const blossom = name === "spore_blossom";
    if (!blossom && (world.nameAt(x, y - 1, z) || world.propsAt(x, y, z).vertical_direction !== "down")) continue; // only the tips that hang
    const key = `${x >> 4},${z >> 4}`;
    if (!places.has(key)) places.set(key, { blossoms: [], tips: [] });
    places.get(key)[blossom ? "blossoms" : "tips"].push([x, y, z]);
  }
  let blossoms = [], tips = [];
  function lookAround() {
    const { x, y, z } = player.pos, close = ([a, b, c]) => hypot(a - x, c - z) < NEAR && Math.abs(b - y) < HEIGHT;
    blossoms = []; tips = [];
    for (let a = (x - NEAR) >> 4; a <= (x + NEAR) >> 4; a += 1) for (let b = (z - NEAR) >> 4; b <= (z + NEAR) >> 4; b += 1) {
      const here = places.get(`${a},${b}`);
      if (here) { blossoms.push(...here.blossoms.filter(close)); tips.push(...here.tips.filter(close)); }
    }
  }

  // ---- A drop: it gathers at the tip, falls and lands ----
  const drops = []; // { at, land, wait }
  function drip([x, y, z]) {
    let land = y - 1;
    while (land > y - 30 && !world.solidAt(x, land, z) && world.nameAt(x, land, z) !== "water") land -= 1;
    if (land <= y - 30) return;
    const at = [x + between(-0.05, 0.05), y - 0.42, z + between(-0.05, 0.05)], floorAt = land + (world.nameAt(x, land, z) === "water" ? 0.4 : 0.5);
    particles.burst("drip", at, { count: 1, spread: 0 });
    drops.push({ at, floorAt, wait: 40, falls: Math.round(sqrt((2 * Math.max(0.1, at[1] - floorAt)) / 0.048)), fell: false });
  }

  let ticks = 0;
  if (particles) game.onTick(() => {
    ticks += 1;
    if (ticks % 10 === 0) lookAround();
    if (blossoms.length) {
      const many = game.isTouch ? 1 : 3;
      for (let i = 0; i < many; i += 1) {
        const [x, y, z] = blossoms[floor(random() * blossoms.length)];
        particles.burst("spore", [x + between(-9, 9), y - between(0, 10), z + between(-9, 9)], { count: 1, spread: 0 });
      }
      if (random() < 0.25) particles.burst("spore", blossoms[floor(random() * blossoms.length)], { count: 1, spread: [0.3, 0.1, 0.3], rise: -0.03 });
    }
    if (tips.length && drops.length < 24 && random() < Math.min(0.2, tips.length * 0.012)) drip(tips[floor(random() * tips.length)]);
    for (let i = drops.length - 1; i >= 0; i -= 1) {
      const drop = drops[i], [x, , z] = drop.at;
      if ((drop.wait -= 1) > 0) continue;
      if (!drop.fell) { drop.fell = true; drop.wait = drop.falls; particles.burst("drop", drop.at, { count: 1, spread: 0 }); continue; }
      drops.splice(i, 1);
      particles.burst("splash", [x, drop.floorAt + 0.05, z], { count: 2, spread: 0.05, speed: 0.04 });
      audio.play("block.pointed_dripstone.drip_water", { at: [x, drop.floorAt, z], volume: 0.5 });
    }
  });

  // ---- Berries ----
  for (const { x, y, z, name } of world.find(/^cave_vines(_plant)?$/)) {
    if (world.propsAt(x, y, z).berries !== "true") continue;
    const ripe = world.stateAt(x, y, z), bare = `${name}[berries=false]`;
    let release = null;
    const grow = () => { release = interact.addBlock(x, y, z, { label: () => pick(TEXT.berries), use }); };
    const use = () => {
      release();
      game.changeBlocks([{ at: [x, y, z], to: bare }]);
      audio.play("block.cave_vines.pick_berries", { at: [x, y, z] });
      const eat = () => { audio.play("eat"); gui.actionBar(pick(TEXT.eaten)); };
      if (game.drops) game.drops.drop({ item: "item/glow_berries" }, [x, y - 0.4, z], { wait: 10, taken: eat }); else eat();
      window.setTimeout(() => { game.changeBlocks([{ at: [x, y, z], to: ripe }]); grow(); }, GROWS);
    };
    grow();
  }
}
