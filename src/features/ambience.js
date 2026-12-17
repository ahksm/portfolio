// What a place sounds like: wind in the open and on heights, echo under a roof of stone, cave
// noises deep below, fire, lava and water nearby, the world under water and the rush of the elytra.
const DEEP = 46; // below this height, without daylight, begins the mine
const AROUND = 14; // blocks
// Blocks that are heard by themselves: [names, sound, how often per second near one of them, volume]
const VOICES = [
  [/^(soul_)?campfire$/, "campfire", 0.9, 0.7], [/^(soul_)?fire$/, "fire", 0.4, 0.8], [/^(wall_)?torch$/, "block.campfire.crackle", 0.05, 0.1],
  [/^lava$/, "lava_pop", 0.25, 1], [/^lava$/, "lava_ambient", 0.06, 1], [/^water$/, "water_ambient", 0.35, 0.45],
  [/^bubble_column_up$/, "bubble_column_upwards_ambient", 0.5, 1], [/^bubble_column_down$/, "bubble_column_whirlpool_ambient", 0.5, 1],
  [/^nether_portal$/, "portal", 0.12, 1], [/^beacon$/, "beacon_ambient", 0.25, 0.7], [/^amethyst_cluster$/, "amethyst_block_chime", 0.02, 1]
];
// Fetched one after the other once the visitor is in the world; everything else waits until somebody asks for it.
const SOON = ["player", "doors", "fire", "elytra", "notes", "water", "wind", "villager", "cat", "fox", "cart", "fireworks"];

export function ambience(game) {
  const { player, world, audio, camera } = game;
  const right = { x: 1, y: 0, z: 0 };

  game.onFrame(() => {
    const m = camera.matrixWorld.elements;
    right.x = m[0]; right.y = m[1]; right.z = m[2];
    audio.listen(camera.position, right);
  });

  // ---- Blocks with a voice ----
  // Found once, in small portions, after the visitor has entered.
  const { lo, hi } = world.bounds;
  const speaking = new Map(); // "cx,cz" of a 16 x 16 column -> [{ x, y, z, rule }]
  function* search() {
    for (let x = Math.floor(lo[0]); x <= hi[0]; x += 1) {
      for (let z = Math.floor(lo[2]); z <= hi[2]; z += 1) {
        for (let y = Math.floor(lo[1]); y <= hi[1]; y += 1) {
          const name = world.nameAt(x, y, z);
          if (!name) continue;
          for (const rule of VOICES) {
            // Still water is silent; what falls or runs over an edge is not.
            if (!rule[0].test(name) || (name === "water" && !falls(x, y, z))) continue;
            const key = `${x >> 4},${z >> 4}`;
            if (!speaking.has(key)) speaking.set(key, []);
            speaking.get(key).push({ x, y, z, rule });
          }
        }
      }
      yield;
    }
  }
  const falls = (x, y, z) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => !world.nameAt(x + dx, y, z + dz)) && (world.nameAt(x, y - 1, z) === "water" || world.nameAt(x, y + 1, z) === "water");

  let near = []; // the ones around the visitor, by rule: [rule, blocks]
  function lookAround() {
    const groups = new Map(), { x, y, z } = player.pos;
    for (let cx = (x - AROUND) >> 4; cx <= (x + AROUND) >> 4; cx += 1) {
      for (let cz = (z - AROUND) >> 4; cz <= (z + AROUND) >> 4; cz += 1) {
        for (const block of speaking.get(`${cx},${cz}`) ?? []) {
          if (Math.hypot(block.x - x, block.y - y, block.z - z) > AROUND) continue;
          if (!groups.has(block.rule)) groups.set(block.rule, []);
          groups.get(block.rule).push(block);
        }
      }
    }
    near = [...groups];
  }
  function speak() {
    for (const [[names, sound, often, volume], blocks] of near) {
      // Ten torches are not ten times as busy as one.
      if (Math.random() > (often / 20) * Math.sqrt(blocks.length)) continue;
      const { x, y, z } = blocks[Math.floor(Math.random() * blocks.length)];
      if (names.test(world.nameAt(x, y, z) ?? "")) audio.play(sound, { at: [x, y, z], volume });
    }
  }

  // ---- The room ----
  let open = 0, space = 0, under = false, seconds = 0, sceneTime = 0, caveIn = 40, gustIn = 12, gust = 0.5;
  const ROOM = [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0.7, 0.3, 0.7], [-0.7, 0.3, 0.7], [0.7, 0.3, -0.7], [-0.7, 0.3, -0.7]];
  function measure() {
    const { x, z } = player.pos, y = player.pos.y + 1.6, [daylight] = world.lightAt(x, y, z);
    open = daylight;
    let sum = 0, walls = 0;
    for (const [dx, dy, dz] of ROOM) {
      let far = 1;
      while (far < 20 && !world.solidAt(Math.round(x + dx * far), Math.round(y + dy * far), Math.round(z + dz * far))) far += 1;
      sum += far; walls += far < 20;
    }
    // Wide halls answer longer than a hut, and the open sky does not answer at all.
    space = Math.max(0, 1 - daylight * 1.4) * (walls / ROOM.length) * Math.min(0.5, 0.06 + sum / ROOM.length / 22);
  }

  // Loops that are there all the time and only get louder and quieter.
  const loops = {};
  function level(name, sound, volume, pitch) {
    if (!loops[name] && volume < 0.004) return;
    const loop = loops[name] ??= { voice: audio.play(sound, { loop: true, volume: 0 }), now: 0 };
    loop.now += (volume - loop.now) * 0.12;
    if (volume < 0.004 && loop.now < 0.004) { loop.voice.stop(); delete loops[name]; return; }
    loop.voice.volume(loop.now);
    if (pitch) loop.voice.pitch(pitch);
  }
  const quiet = () => { for (const name of Object.keys(loops)) { loops[name].voice.stop(0.4); delete loops[name]; } };

  let searching = null, ticks = 0, glided = 0;
  game.on("entered", () => { searching ??= search(); if (!navigator.connection?.saveData) audio.preload(...SOON); });
  game.onFrame((delta) => {
    if (game.gui.atTitle) { quiet(); return; }
    if (searching && searching.next().done) searching = false;
    if ((seconds += delta) < 0.1) return;
    const passed = seconds;
    seconds = 0;
    ticks += 1;
    if (ticks % 5 === 0) { measure(); lookAround(); audio.setSpace(space); }

    const { pos, vel } = player;
    const head = world.nameAt(Math.round(pos.x), Math.round(pos.y + 1.6), Math.round(pos.z)) ?? "";
    const wet = /^(water|bubble_column|kelp|seagrass)/.test(head);
    if (wet !== under) { under = wet; audio.play(under ? "underwater_enter" : "underwater_exit"); }
    level("underwater", "ambient.underwater.loop", under ? 0.65 : 0);

    // The wind of the game is the rush of its elytra, slow and far away.
    const speed = player.gliding ? Math.min(1, vel.lengthSq() / 4) : 0;
    glided = player.gliding ? glided + passed : 0;
    gust += (Math.random() - 0.5) * 0.12;
    gust = Math.max(0.25, Math.min(1, gust));
    const height = Math.max(0, Math.min(1, (pos.y - 52) / 34));
    level("wind", "elytra", under ? 0 : open ** 2 * (0.035 + 0.2 * height) * gust, 0.5 + 0.12 * gust);
    level("elytra", "elytra", glided > 1 ? speed : 0, 1 + Math.max(0, speed - 0.8));

    const deep = pos.y < DEEP && open < 0.15;
    if ((gustIn -= passed) < 0) { gustIn = 14 + Math.random() * 20; if (open > 0.7 && !under) audio.play("wind", { volume: 0.6 + 0.4 * height }); }
    if (deep && (caveIn -= passed) < 0) { caveIn = 50 + Math.random() * 70; audio.play("cave", { volume: 0.7 }); }

    // The mine has its own music, after a moment: a visit to a cellar does not count.
    const scene = deep ? "mine" : "game";
    sceneTime = scene === audio.music.scene ? 0 : sceneTime + passed;
    if (sceneTime > (deep ? 5 : 10)) { sceneTime = 0; audio.startMusic(scene); }
  });
  game.onTick(speak);
  game.on("gliding", (on) => { if (on) audio.play("armor_equip_elytra"); });
}
