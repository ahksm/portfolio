// Signposts where the ways part (GUIDES in src/places.js, built by work/map/88-guides.mjs) and the board over the stair into the mine.
// The name of the place is written on both faces of every arrow. Whoever clicks an arrow is led there by the allay; if it is
// switched off, the arrow takes them there at once.
import { pick } from "../lang.js";
import { settings } from "../settings.js";
import { ARROW, DESCENT, GUIDES, WARPS, arrowBoard } from "../places.js";

const TEXT = {
  mine: { en: "Mine", ru: "Шахта" }, lead: { en: "Show me the way: %s", ru: "Показать дорогу: %s" },
  go: { en: "Go to: %s", ru: "Перейти: %s" }
};

export function guides(game) {
  const { interact, signs } = game;
  if (!signs) return;
  signs.write({ ...DESCENT.sign, pad: 0.06, lines: () => [{ text: pick(TEXT.mine), color: "#ffe27a" }] });
  for (const guide of GUIDES) for (const arrow of guide.arrows) {
    const { to: id, yaw, words } = arrow, { mid, length, way } = arrowBoard(guide, arrow), place = WARPS.find((warp) => warp.id === id);
    // One face on each side of the board; the letters are as large on every arrow as the longest words let them be.
    for (const side of [90, -90]) {
      const face = (yaw + side + 360) % 360, turn = (face * Math.PI) / 180, out = ARROW.thick / 2;
      signs.write({ at: [mid[0] - Math.sin(turn) * out, mid[1], mid[2] + Math.cos(turn) * out], width: length, height: ARROW.high, yaw: face, off: 0.012, pad: 0.035, most: 0.024, lines: () => [{ text: pick(words), color: "#ffe27a" }] });
    }
    const led = () => game.companion?.follow && settings.allay !== "off" && id !== "dropper"; // into the dropper there is only the portal
    // A box that can be clicked lies along x, y and z: an arrow that points between them gets a row of small ones.
    const pieces = way[0] && way[1] ? 4 : 1, step = length / pieces;
    for (let i = 0; i < pieces; i += 1) {
      const along = (i + 0.5 - pieces / 2) * step;
      interact.addTarget({
        at: [mid[0] + way[0] * along, mid[1], mid[2] + way[1] * along], size: [Math.max(Math.abs(way[0]) * step, 0.25), ARROW.high, Math.max(Math.abs(way[1]) * step, 0.25)], reach: 10,
        label: () => pick(led() ? TEXT.lead : TEXT.go).replace("%s", pick(place.name)),
        use: () => { if (led()) game.companion.follow(id); else game.travel.to(id); }
      });
    }
  }
}
