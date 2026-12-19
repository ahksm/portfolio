// The room on top of the tower (work/map/42-study.mjs): every board on the southern wall opens a way to write; a letter flies
// out of the window as it does; the daruma gets an eye for a wish; the telescope looks east over the island.
import { pick } from "../lang.js";
import { portfolio } from "../portfolio.js";
import { TOWER } from "../places.js";
import { telescope } from "../telescope.js";

const say = (en, ru) => ({ en, ru });
const BOARDS = {
  telegram: { title: "Telegram", line: say("@itskasy", "@itskasy"), label: say("Write in Telegram", "Написать в Telegram"), href: () => portfolio.links.telegram, flies: true },
  email: { title: "Email", line: say("write a letter", "написать письмо"), label: say("Write a letter", "Написать письмо"), href: () => portfolio.links.email, flies: true },
  github: { title: "GitHub", line: say("ahksm", "ahksm"), label: say("Open GitHub", "Открыть GitHub"), href: () => portfolio.links.github },
  resume: { title: say("Résumé", "Резюме"), line: say("PDF", "PDF"), label: say("Open the résumé", "Открыть резюме"), href: () => portfolio.resume }
};
const TEXT = {
  wall: say("Contact", "Связь"),
  daruma: say("Daruma", "Дарума"), wish: say("Make a wish and paint one eye", "Загадать желание и закрасить глаз"),
  painted: say("One eye is painted. The other one, when the wish comes true.", "Один глаз закрашен. Второй — когда сбудется."),
  again: say("It waits for the wish to come true.", "Ждёт, когда сбудется.")
};
const KEY = "voxelDaruma";

export function study(game) {
  const { interact, signs, gui, audio, particles, entities } = game, { y, z, boards } = TOWER.wall;
  signs?.write({ at: [4, y + 2.15, z + 0.38], width: 3, height: 0.42, yaw: 180, pad: 0.04, lines: () => [{ text: pick(TEXT.wall), size: 1.4, color: "#ffe27a" }] });
  for (const { id, x } of boards) {
    const board = BOARDS[id], middle = [x + 0.5, y + 0.5, z + 0.4];
    signs?.write({ at: [x + 0.5, y - 0.12, z + 0.39], width: 1.72, height: 0.54, yaw: 180, pad: 0.03, lines: () => [{ text: pick(board.title), size: 1.25, color: "#ffe27a" }, { text: pick(board.line), color: "#ffffff" }] });
    interact.addTarget({ at: middle, size: [2, 2, 0.3], reach: 9, label: () => pick(board.label), use() {
      audio.play("page", { at: middle });
      gui.openLink(board.href());
      if (board.flies) letter(middle);
    } });
  }

  // A paper plane: from the board round the room and out of the window to the east.
  function letter([x, y0, z0]) {
    if (!entities) return;
    const plane = entities.add("prop", { feet: [x, y0, z0 - 0.4], yaw: 0, range: 30, size: 1, shadow: 0 });
    plane.hold("", { box: { skin: "study letter", size: [5, 0.6, 6], uv: [0, 0], faces: [4, 4, 4] }, at: [0, 24, 0] });
    const way = [[x, y0, z0 - 0.4], [6, 83.4, 31], [9, 83.6, 29], [12, 83, 32], [18, 86, 33], [34, 92, 30]], start = performance.now();
    audio.play("entity.phantom.flap", { at: [x, y0, z0], pitch: 1.8, volume: 0.4 });
    plane.think = () => {
      const t = Math.min(1, (performance.now() - start) / 3600) * (way.length - 1), i = Math.min(way.length - 2, Math.floor(t)), k = t - i, a = way[i], b = way[i + 1];
      plane.pos.set(...a.map((v, n) => v + (b[n] - v) * k));
      plane.yaw = Math.atan2(a[0] - b[0], a[2] - b[2]);
      if (t >= way.length - 1) { particles?.burst("cloud", plane.pos.toArray(), { count: 4 }); plane.remove(); }
    };
  }
  entities?.paint("study letter", 16, 8, (c) => { c.fillStyle = "#fbfaf4"; c.fillRect(0, 0, 16, 8); c.fillStyle = "#cfcabd"; c.fillRect(0, 4, 16, 1); c.fillRect(8, 0, 1, 8); });

  // The daruma: one eye for a wish, kept in the browser.
  const at = TOWER.daruma, state = () => localStorage.getItem(KEY);
  const show = () => { if (state()) game.changeBlocks([{ at, to: "daruma_wish[facing=north]" }]); };
  show();
  interact.addBlock(...at, { label: () => pick(state() ? TEXT.daruma : TEXT.wish), use() {
    if (state()) { gui.actionBar(pick(TEXT.again)); audio.play("block.wood.hit", { at }); return; }
    localStorage.setItem(KEY, String(game.now()));
    show(); gui.actionBar(pick(TEXT.painted)); audio.play("item.ink_sac.use", { at }); audio.play("block.note_block.chime", { at, pitch: 1.2 });
    particles?.burst("happy_villager", [at[0], at[1] + 0.5, at[2] - 0.3], { count: 10, spread: 0.3 });
  } });

  telescope(game, { block: TOWER.telescope, eye: [15.2, 83.4, TOWER.telescope[2]] });
}
