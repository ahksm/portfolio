// A telescope one looks through: the view gets narrow, the edge of the picture dark, until one steps away.
//   telescope(game, { block: [x, y, z] of the thing itself, eye: where the eye goes, on?: what to say })
import * as THREE from "three";
import { pick } from "./lang.js";

const TEXT = { scope: { en: "Telescope", ru: "Подзорная труба" }, on: { en: "Step away to stop.", ru: "Отойдите, чтобы закончить." } };
let ring = null;

export function telescope(game, { block, eye, on = TEXT.on }) {
  const { player, gui, audio, interact } = game, over = new THREE.Vector3(...eye);
  if (!ring) {
    ring = document.createElement("div");
    ring.style.cssText = "position:fixed;inset:0;pointer-events:none;opacity:0;transition:opacity .25s;z-index:1;background:radial-gradient(circle at center,transparent 0 41vmin,#0b0805 43vmin)";
    document.body.append(ring);
  }
  let from = null, zoom = 0, shown = 0;
  const end = () => { if (!from) return; from = null; audio.play("item.armor.equip_generic"); };
  interact.addBlock(...block, { label: () => pick(TEXT.scope), use() {
    if (from) { end(); return; }
    from = { x: player.pos.x, z: player.pos.z }; audio.play("item.armor.equip_generic"); gui.actionBar(pick(on));
  } });
  game.onFrame((delta) => {
    if (from && (Math.hypot(player.pos.x - from.x, player.pos.z - from.z) > 0.4 || gui.atTitle || gui.screen)) end();
    zoom += ((from ? 1 : 0) - zoom) * Math.min(1, delta * 9);
    if (!from && zoom < 0.004) zoom = 0;
    if (zoom) game.camera.position.lerp(over, zoom);
    if (zoom !== shown) { shown = zoom; game.widen(-50 * zoom); ring.style.opacity = from ? 1 : 0; }
  });
}
