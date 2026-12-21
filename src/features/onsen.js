// The hot spring in the south-east (work/map/87-garden.mjs): a piece of bamboo that fills with water, tips over and
// knocks on its stone, and warm water that does a visitor good. Its steam is in src/effects.js.
import { between } from "../mobs.js";
import { ONSEN } from "../places.js";

const NEAR = 18; // blocks; further away nobody hears the bamboo

export function onsen(game) {
  const { player, particles, audio, world } = game, at = ONSEN.shishi;
  const bamboo = world.dynamic.get("shishi");
  let wait = 60, down = false, soaked = 0;
  // Like game.setBlock(), but without drawing the shadows of the whole island again.
  const tip = (on) => { down = on; for (const [name, { group }] of Object.entries(bamboo.states)) group.visible = name === (on ? "down" : "up"); };

  game.onTick(() => {
    const { pos } = player;
    if (Math.hypot(pos.x - at[0], pos.y - at[1], pos.z - at[2]) > NEAR) { if (down) tip(false); soaked = 0; return; }
    if ((wait -= 1) < 0) {
      tip(!down);
      if (down) particles?.burst("splash", [at[0] - 0.6, at[1] - 0.1, at[2]], { count: 5, spread: 0.1, speed: 0.04 });
      else audio.play("block.bamboo_wood.hit", { at, volume: 0.9, pitch: between(0.75, 0.85) }); // it falls back on the stone
      wait = down ? 14 : between(150, 260);
    }
    // Whoever sits in the warm water gets better, one heart at a time.
    const warm = player.inWater && world.propsAt(Math.round(pos.x), Math.round(pos.y + 0.1), Math.round(pos.z))?.warm;
    soaked = warm ? soaked + 1 : 0;
    if (soaked > 40 && soaked % 50 === 0) particles?.burst("heart", [pos.x, pos.y + 1.1, pos.z], { count: 1, spread: [0.5, 0.2, 0.5] });
  });
}
