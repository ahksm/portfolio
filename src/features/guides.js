// Signposts where the ways part (GUIDES in src/places.js) and the sign over the stair into the mine.
// Whoever clicks a row is led there by the allay; if it is switched off, the row takes them there at once.
import { pick } from "../lang.js";
import { settings } from "../settings.js";
import { DESCENT, GUIDES, WARPS } from "../places.js";

const ARROW = { left: "←", right: "→", up: "↑", down: "↓" };
const TEXT = {
  mine: { en: "Mine", ru: "Шахта" }, lead: { en: "Show me the way: %s", ru: "Показать дорогу: %s" },
  go: { en: "Go to: %s", ru: "Перейти: %s" }
};

export function guides(game) {
  const { interact, signs } = game;
  if (!signs) return;
  signs.write({ ...DESCENT.sign, pad: 0.1, lines: () => [{ text: `${pick(TEXT.mine)} ${ARROW.down}`, size: 1.4, color: "#ffe27a" }] });
  for (const { at: [x, y, z], yaw, width, rows } of GUIDES) rows.forEach(([arrow, id, words], i) => {
    const at = [x, y + (rows.length - 1) / 2 - i, z], place = WARPS.find((warp) => warp.id === id);
    signs.write({ at, width, height: 1, yaw, pad: 0.14, most: 0.05, lines: () => [{ text: arrow === "left" ? `${ARROW.left} ${pick(words)}` : `${pick(words)} ${ARROW[arrow]}`, color: i % 2 ? "#ffffff" : "#ffe27a" }] });
    const led = () => game.companion?.follow && settings.allay !== "off" && id !== "dropper"; // into the dropper there is only the portal
    interact.addTarget({
      at, size: yaw % 180 ? [0.3, 0.9, width] : [width, 0.9, 0.3], reach: 10,
      label: () => pick(led() ? TEXT.lead : TEXT.go).replace("%s", pick(place.name)),
      use: () => { if (led()) game.companion.follow(id); else game.travel.to(id); }
    });
  });
}
