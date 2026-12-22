// Signposts where the ways part (GUIDES in src/places.js, built by work/map/88-guides.mjs).
// The name of the place is written on both faces of every arrow, all the faces of a post in one mesh. Whoever clicks an
// arrow is led there by the allay; if it is switched off, the arrow takes them there at once. The same for the tall flags
// with the name of a place written from top to bottom (FLAGS) and for the large boards on the tower, on the gates of the mine
// and of the dropper (LANDMARKS; the one on the well only says what it is).

import { pick } from "../lang.js";
import { settings } from "../settings.js";
import { ARROW, FLAG, FLAGS, GUIDES, LANDMARKS, WARPS, arrowBoard, flagCloth } from "../places.js";

const TEXT = {
  lead: { en: "Show me the way: %s", ru: "Показать дорогу: %s" },
  go: { en: "Go to: %s", ru: "Перейти: %s" }
};

export function guides(game) {
  const { interact, signs } = game;
  if (!signs) return;
  for (const guide of GUIDES) {
    // One face on each side of every board; the letters are as large on every arrow as the longest words let them be. All
    // the faces of a post are one picture and one mesh (a draw call each made a post cost a dozen).
    const faces = [];
    for (const arrow of guide.arrows) {
      const { yaw, words } = arrow, { mid, length } = arrowBoard(guide, arrow);
      for (const side of [90, -90]) {
        const face = (yaw + side + 360) % 360, turn = (face * Math.PI) / 180, out = ARROW.thick / 2;
        faces.push({ at: [mid[0] - Math.sin(turn) * out, mid[1], mid[2] + Math.cos(turn) * out], width: length, height: ARROW.high, yaw: face, off: 0.012, pad: 0.035, most: 0.024, lines: () => [{ text: pick(words), color: "#ffe27a" }] });
      }
    }
    signs.writeAll(faces);
    for (const arrow of guide.arrows) target(guide, arrow);
  }

  // Both sides of every flag and the boards, one mesh for all of them.
  const large = LANDMARKS.map((board) => ({ ...board, pad: 0.16, lines: () => [{ text: pick(board.name), size: 2, color: "#ffe27a", grow: true }, { text: pick(board.what) }] }));
  for (const flag of FLAGS) {
    const [x, y, z] = flagCloth(flag);
    for (const face of [flag.yaw, (flag.yaw + 180) % 360]) {
      const turn = (face * Math.PI) / 180, out = FLAG.thick / 2;
      large.push({ at: [x - Math.sin(turn) * out, y, z + Math.cos(turn) * out], width: FLAG.wide, height: FLAG.high, yaw: face, off: 0.012, pad: 0.1, lines: () => [...pick(flag.words)].map((text) => ({ text })) });
    }
    clickable(flag.to, [x, y, z], flag.yaw % 180 ? [0.3, FLAG.high, FLAG.wide] : [FLAG.wide, FLAG.high, 0.3], 14);
  }
  signs.writeAll(large);
  for (const { to, at, width, height, yaw } of LANDMARKS) if (to) clickable(to, at, yaw % 180 ? [0.3, height, width] : [width, height, 0.3], 20);

  function clickable(id, at, size, reach = 10) {
    const place = WARPS.find((warp) => warp.id === id), led = () => !place.secret && game.companion?.follow && settings.allay !== "off";
    interact.addTarget({ at, size, reach, label: () => pick(led() ? TEXT.lead : TEXT.go).replace("%s", pick(place.name)), use: () => { if (led()) game.companion.follow(id); else game.travel.to(id); } });
  }
  function target(guide, arrow) {
    const { mid, length, way } = arrowBoard(guide, arrow);
    // A box that can be clicked lies along x, y and z: an arrow that points between them gets a row of small ones.
    const pieces = way[0] && way[1] ? 4 : 1, step = length / pieces;
    for (let i = 0; i < pieces; i += 1) {
      const along = (i + 0.5 - pieces / 2) * step;
      clickable(arrow.to, [mid[0] + way[0] * along, mid[1], mid[2] + way[1] * along], [Math.max(Math.abs(way[0]) * step, 0.25), ARROW.high, Math.max(Math.abs(way[1]) * step, 0.25)]);
    }
  }
}
