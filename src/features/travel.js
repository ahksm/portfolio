// Getting around in one click: the first slots of the hotbar are the sections of the
// portfolio. Taken into the hand, one says what is there; used (the right button, or the
// button over the hotbar on a phone), it takes the visitor to the place, and there it opens the section.
import { pick, t } from "../lang.js";
import { HOUSES, MINE, TOWER, WARPS } from "../places.js";
import { progress } from "../progress.js";
import { settings } from "../settings.js";

const NEAR = 9; // blocks

export function travel(game) {
  const { player, gui, audio } = game;
  const fade = document.querySelector("#fade");
  const far = ({ feet: [x, y, z] }) => Math.hypot(player.pos.x - x, (player.pos.y - y) * 1.5, player.pos.z - z);
  // There, and not at the place next door: the hall of skills begins where the station of the mine ends.
  const isNear = (warp) => far(warp) < NEAR && WARPS.every((other) => !other.section || other === warp || far(other) > far(warp));

  let busy = false;
  // Teleports to one of places.WARPS (its id, or any { feet, yaw }), behind a blink of the screen.
  function go(id, then) {
    const warp = typeof id === "string" ? WARPS.find((w) => w.id === id) : id;
    if (!warp || busy) return false;
    busy = true;
    game.close();
    fade.classList.add("show");
    window.setTimeout(() => {
      game.warp(warp.feet, warp.yaw, warp.pitch);
      audio.play("teleport");
      fade.classList.remove("show");
      busy = false;
      game.emit("travelled", warp);
      if (then) then(warp); else arrive(warp);
    }, 160);
    return true;
  }
  // By the compass or a command: the name of the place, and for a section what to press there.
  function arrive(warp) {
    const slot = game.hotbar.findIndex((item) => item?.warp === warp);
    if (slot >= 0) game.selectSlot(slot); else gui.title("", pick(warp.name), { in: 4, stay: 45, out: 12 });
  }
  game.travel = { to: go, isNear, warps: WARPS };

  // An address like /#tp=genesis (the simple page links to them): once in the world, straight there. Only a place of /tp
  // or the door (or view) of a project's house; anything else is ignored. The address is cleaned at once, so a reload stays put.
  const asked = /^#tp=([a-z]+)$/.exec(window.location.hash)?.[1];
  const house = HOUSES.find(({ project }) => project === asked && project !== "yours");
  let wanted = WARPS.find((w) => w.id === asked && !w.secret) ?? (house && { ...(house.view ?? house.door), id: house.project, name: game.portfolio?.projects.find(({ slug }) => slug === asked)?.title });
  if (asked) window.history.replaceState(null, "", window.location.pathname + window.location.search);
  game.on("entered", () => { if (wanted) { go(wanted); wanted = null; } });

  // Two advancements for getting somewhere: to the top of the tower, and through the hole in the plaza.
  const [from, to] = MINE.hole;
  game.onTick(() => {
    const { x, y, z } = player.pos;
    if (Math.abs(y - TOWER.feet[1]) < 2 && Math.hypot(x - TOWER.feet[0], z - TOWER.feet[2]) < 7) gui.award("tower");
    if (!player.flying && y < from[1] - 1.5 && y > from[1] - 6 && x > from[0] - 0.5 && x < to[0] + 0.5 && z > from[2] - 0.5 && z < to[2] + 0.5) gui.award("hole");
  });

  const hint = (name) => t(`travel.${name}${game.isTouch ? ".touch" : ""}`);
  game.on("read", () => gui.refreshHotbar());
  game.warpItems = WARPS.filter((warp) => warp.section && warp.section !== "github").map((warp) => ({
    icon: warp.icon, warp, seen: () => progress.sections.includes(warp.section),
    label: () => pick(warp.name),
    card: () => ({ text: pick(warp.text), hint: hint(isNear(warp) ? "read" : settings.allay === "off" || !game.companion ? "go" : "walk") }),
    action: () => t(isNear(warp) ? "travel.do.read" : "travel.do.go"),
    use() {
      if (isNear(warp)) { gui.hideCard(); game.open(warp.section); } else go(warp.id, () => game.showCard());
    }
  }));
}
