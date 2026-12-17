// Getting around in one click: the first slots of the hotbar are the sections of the
// portfolio. The first press says what is there, the second one takes the visitor to the
// place, and once they are there the next one opens the section.
import { pick, t } from "../lang.js";
import { WARPS } from "../places.js";

const NEAR = 9; // blocks

export function travel(game) {
  const { player, gui, audio } = game;
  const fade = document.querySelector("#fade");
  const isNear = ({ feet: [x, y, z] }) => Math.hypot(player.pos.x - x, (player.pos.y - y) * 1.5, player.pos.z - z) < NEAR;

  let busy = false;
  // Teleports to one of places.WARPS, behind a blink of the screen.
  function go(id, then) {
    const warp = WARPS.find((w) => w.id === id);
    if (!warp || busy) return false;
    busy = true;
    game.close();
    fade.classList.add("show");
    window.setTimeout(() => {
      game.warp(warp.feet, warp.yaw);
      if (audio.play) audio.play("teleport"); else audio.sfx("portal_travel", { volume: 0.45 });
      fade.classList.remove("show");
      busy = false;
      game.emit("travelled", warp);
      then?.(warp);
    }, 160);
    return true;
  }
  game.travel = { to: go, isNear, warps: WARPS };

  const hint = (name) => t(`travel.${name}${game.isTouch ? ".touch" : ""}`);
  game.warpItems = WARPS.filter((warp) => warp.section).map((warp) => ({
    icon: warp.icon,
    label: () => pick(warp.name),
    card: () => ({ text: pick(warp.text), hint: hint(isNear(warp) ? "read" : "go") }),
    use() {
      if (isNear(warp)) { gui.hideCard(); game.open(warp.section); } else go(warp.id, () => game.showCard());
    }
  }));
}
