// The theatre of Anilay (work/map/85-anilay.mjs). A beat on the drum beside the stage: the curtain closes from both
// sides, the next scene is put up behind it, and it opens again.
import { pick } from "../lang.js";
import { STAGE } from "../places.js";

const DRUM = { en: "Drum", ru: "Барабан" };
const STEP = 110; // milliseconds from one strip of the curtain to the next

export function stage(game) {
  const { interact, world, player, audio } = game;
  const { curtain: { from: [left, low, z], to: [right, high], colours }, drum, scenes } = STAGE;
  const half = Math.floor((right - left) / 2), middle = [(left + right) / 2, low + 1, z];
  const column = (x, closed) => Array.from({ length: high - low + 1 }, (_, i) => ({ at: [x, low + i, z], to: closed ? `cloth_banner_curtain_${colours[(x - left) % colours.length]}${i ? "" : "_hem"}` : null }));
  const pair = (k, closed) => [...new Set([left + k, right - k])].flatMap((x) => column(x, closed));
  const wait = (ms) => new Promise((done) => window.setTimeout(done, ms));
  let scene = 0, busy = false;

  const beat = (volume = 1) => audio.play("block.note_block.basedrum", { at: drum, volume });
  // Nobody gets a drum on the head: whoever stands behind the curtain is in the next scene as well.
  const onStage = () => player.pos.y > low - 1 && player.pos.x > left - 1.5 && player.pos.x < right + 1.5 && player.pos.z < z + 0.5 && player.pos.z > z - 3;

  async function change() {
    if (busy) return;
    busy = true;
    beat();
    for (let k = 1; k <= half; k += 1) { await wait(STEP); game.changeBlocks(pair(k, true)); audio.blockSound("white_wool", "place", middle); }
    for (const pause of [320, 240, 170]) { await wait(pause); beat(0.7); }
    if (!onStage()) {
      const next = scenes[(scene + 1) % scenes.length], old = scenes[scene];
      game.changeBlocks([...new Set([...Object.keys(old), ...Object.keys(next)])].map((at) => ({ at: at.split(",").map(Number), to: next[at] ?? null })));
      scene = (scene + 1) % scenes.length;
    }
    await wait(260);
    for (let k = half; k >= 1; k -= 1) { await wait(STEP); game.changeBlocks(pair(k, false)); audio.blockSound("white_wool", "break", middle); }
    busy = false;
  }
  game.stage = { change };
  if (world.nameAt(...drum) === "taiko_mat") interact.addBlock(...drum, { label: () => pick(DRUM), use: change });
}
