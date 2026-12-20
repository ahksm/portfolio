// What the eyes are in: water, lava, powder snow. As in the game the fog closes in (uMedium of src/sky.js), the screen
// takes the colour, and under water the world sounds dull. It is the camera that counts, so from behind (F5) the view
// changes when the camera dips in, not the head.
//   game.inside.now: "water", "lava", "powder_snow" or null
import * as THREE from "three";
import { light } from "../sky.js";

const WATER = /^(water|bubble_column_(up|down)|seagrass|tall_seagrass|kelp|kelp_plant|sea_pickle)$/;
// The colours of the game's fog (lava 0.6, 0.1, 0), as the eye sees them; thick: how much of it a block of distance takes
// away (1 - e^(-blocks * thick)).
const MEDIA = {
  water: { color: new THREE.Color(0x1d4699), thick: 0.09 }, // a few blocks
  lava: { color: new THREE.Color(0x991a00), thick: 2.4 }, // about one
  powder_snow: { color: new THREE.Color(0x9fbbc8), thick: 1.5 }
};

export function inside(game) {
  const { world, audio } = game;
  const hud = document.querySelector("#hud");
  if (!hud) return;
  const veil = Object.assign(document.createElement("div"), { className: "inside" });
  hud.prepend(veil);
  const medium = light.uMedium.value;
  let now = null, hum = null;

  // The fluid a point is in. The surface is drawn 3/8 of a block over the middle of the top block of a pool (fluid() in src/world.js).
  function kindAt(x, y, z) {
    const bx = Math.round(x), by = Math.round(y), bz = Math.round(z), name = world.nameAt(bx, by, bz) ?? "";
    if (name === "powder_snow") return name;
    const kind = WATER.test(name) || world.propsAt?.(bx, by, bz)?.waterlogged === "true" ? "water" : name === "lava" ? "lava" : null;
    if (!kind) return null;
    const above = world.nameAt(bx, by + 1, bz) ?? "";
    const full = kind === "water" ? WATER.test(above) : above === "lava";
    return full || y < by + 0.375 ? kind : null;
  }

  function change(next) {
    if (next === "water" && now !== "water") {
      audio.play("ambient.underwater.enter", { volume: 0.6 });
      hum = audio.play("ambient.underwater.loop", { loop: true, volume: 0.5 });
    } else if (now === "water" && next !== "water") {
      hum?.stop(0.4);
      hum = null;
      audio.play("ambient.underwater.exit", { volume: 0.6 });
    }
    audio.setMuffled?.(next === "water");
    now = next;
    if (next) document.body.dataset.inside = next; else delete document.body.dataset.inside;
  }

  game.onFrame(() => {
    const { x, y, z } = game.sight.position;
    const next = game.gui.atTitle ? null : kindAt(x, y, z);
    if (next !== now) change(next);
    if (!next) { medium.w = 0; return; }
    // Darker at night and in the mine, as the game dims its fog with the light.
    const { color, thick } = MEDIA[next], dim = next === "lava" ? 1 : (1 - 0.75 * light.uNight.value) * (1 - 0.7 * light.uCave.value);
    medium.set(color.r * dim, color.g * dim, color.b * dim, thick);
  });

  game.inside = { get now() { return now; } };
}
