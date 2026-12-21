// The stall of smari on the northern square (work/map/84-square.mjs): a click on the tub throws the line into it, and
// after a moment something jumps out of the water: a picture, a disc, a clock, sometimes just a fish.
import { pick } from "../lang.js";
import { FISHING } from "../places.js";
import { between } from "../mobs.js";

const CAST = { en: "Cast the line", ru: "Закинуть удочку" };
const CATCH = ["item/painting", "item/music_disc_cat", "item/clock_00", "item/music_disc_blocks", "item/cod", "item/painting", "item/music_disc_mall", "item/salmon"];
const MOST = 12; // things that lie around at the same time

export function smari(game) {
  const { interact, world, player, audio, particles } = game;
  const [x, y, z] = FISHING.tub, water = [x, y + 0.2, z];
  if (world.nameAt(x, y, z) !== "ny_tub") return;
  let busy = false, next = 0;

  function land() {
    busy = false;
    audio.play("entity.fishing_bobber.splash", { at: water, volume: 0.6 });
    particles?.burst("splash", water, { count: 26, spread: [0.35, 0.05, 0.35], rise: 0.2 });
    if (!game.drops || game.drops.count() > MOST) return;
    // Out of the water in a curve towards whoever holds the rod, so that it comes down at their feet.
    const dx = player.pos.x - x, dz = player.pos.z - z, far = Math.hypot(dx, dz) || 1, speed = Math.min(0.09, far * 0.03);
    game.drops.drop({ item: CATCH[next % CATCH.length] }, [x, y + 0.5, z], { velocity: [(dx / far) * speed, 0.34, (dz / far) * speed], wait: 16 });
    next += 1;
  }
  function cast() {
    if (busy) return;
    busy = true;
    audio.play("entity.fishing_bobber.throw", { at: water, volume: 0.5 });
    const bite = between(900, 1700);
    for (let t = 250; t < bite; t += 260) window.setTimeout(() => particles?.burst("bubble_pop", [x + between(-0.3, 0.3), y + 0.25, z + between(-0.3, 0.3)], { count: 2, spread: 0.12 }), t);
    window.setTimeout(land, bite);
  }
  interact.addBlock(x, y, z, { label: () => pick(CAST), use: cast });
  game.smari = { cast };
}
