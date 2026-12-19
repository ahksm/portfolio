// Plain words in the chat are for whoever stands nearest: a villager, or else the allay. Their answers
// come from an AI model behind /api/talk (worker/talk.js). akasymov himself is never played by it.
// game.talk: { ask(text) -> true if somebody will answer, visit: the id of this visit or null }.
import { span } from "../chat.js";
import { pick } from "../lang.js";
import { settings } from "../settings.js";
import { OWNER } from "../places.js";
import { plain } from "./plain.js";

const TEXT = {
  notice: { en: "The villagers are played by an AI, so they can get things wrong. akasymov can read these chats.", ru: "За жителей отвечает ИИ, он может ошибаться. Переписку видит akasymov." },
  hint: { en: "Press T to talk", ru: "Нажмите T, чтобы поговорить" },
  hintTouch: { en: "To talk, tap the chat button at the top", ru: "Чтобы поговорить, нажмите кнопку чата наверху" }
};
const NEAR = 6; // blocks
const KEPT = 8, PATIENCE = 15000;

export function talk(game) {
  const { gui, player, mobs } = game;
  const said = new Map(); // who -> the last messages
  let noticed = false, waiting = null;

  const away = ({ x, y, z }) => Math.hypot(x - player.pos.x, (y - player.pos.y) * 1.5, z - player.pos.z);
  /** Who hears the visitor: { id, name, mob }, or null where akasymov stands nearest. */
  function nearest() {
    const all = (game.villagers ?? []).map((mob) => ({ id: mob.project, name: mob.who, mob, far: away(mob.pos) })).filter(({ far }) => far < NEAR);
    const [x, y, z] = OWNER.feet, owner = away({ x, y, z });
    all.sort((a, b) => a.far - b.far);
    if (owner < NEAR && !(all[0]?.far < owner)) return null;
    return all[0] ?? (game.companion && settings.allay !== "off" ? { id: "allay", name: game.companion.named, mob: null } : null);
  }

  // Commands inside an answer can be clicked.
  function parts(text) {
    const command = /(\/(?:tp|project) [a-z]+|\/[a-z]+)/;
    return text.split(command).filter(Boolean).map((part) => {
      const [name, value] = part.slice(1).split(" ");
      if (!command.test(part) || !part.startsWith("/") || !game.commands.find(name)) return part;
      const whole = value ? part : `/${name}`;
      return gui.box.piece(whole, { className: "aqua", title: whole, run: () => { gui.box.close(); game.commands.run(whole); } });
    });
  }

  game.talk = {
    visit: null,
    /** failed(): called if nobody can answer after all. */
    ask(text, failed) {
      const who = nearest();
      if (!who) return false;
      if (!said.has(who.id)) said.set(who.id, []);
      const talk = said.get(who.id);
      talk.push({ me: true, text });
      const name = pick(who.name);
      if (!noticed) { noticed = true; gui.chat(span(pick(TEXT.notice), "gray")); }
      waiting?.remove();
      const line = gui.chat(`<${name}> `, span("...", "gray typing"));
      waiting = line;
      who.mob?.listen?.();
      const here = game.where?.() ?? null; // where the visitor stands at the moment of asking, see where.js
      function answered({ text: answer, deeds = [] }) {
        line.remove();
        // What it has done stays in the talk, so that the next answer knows of it.
        talk.push({ me: false, text: answer + deeds.map((deed) => ` [${deed.join(" ")}]`).join("") });
        gui.chat(`<${name}> `, ...parts(answer));
        who.mob?.answer?.();
        const place = who.id === "allay" && answer.match(/\/tp ([a-z]+)/); // it does not only talk about a place, it flies there
        if (place) game.companion.follow(place[1]);
        game.deeds?.run(who.mob, deeds);
        game.emit("talked", who.id);
      }
      fetch("/api/talk", {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout?.(PATIENCE),
        body: JSON.stringify({ who: who.id, lang: settings.lang, visit: game.talk.visit, now: game.deeds?.now(who.mob), here, messages: talk.slice(-KEPT) })
      }).then((answer) => (answer.ok ? answer.json() : Promise.reject(new Error(`talk: ${answer.status}`)))).then(answered).catch(() => {
        const answer = plain(who.id, text, here); // the AI is away: by the words alone
        if (answer) { answered(answer); return; }
        line.remove(); talk.pop(); failed();
      }).finally(() => { if (waiting === line) waiting = null; });
      return true;
    }
  };

  // Whoever comes to a villager for the first times is told that they can be talked to.
  let told = 0, near = null, stay = 0;
  if (mobs) game.onFrame((delta) => {
    if (told >= 3 || !player.enabled) return;
    const now = (game.villagers ?? []).find((mob) => away(mob.pos) < 3.6) ?? null;
    if (now !== near) { near = now; stay = 0; }
    if (!near || gui.screen || game.reader.open || (stay += delta) < 0.8 || stay > 10) return;
    stay = 100; told += 1;
    gui.actionBar(pick(document.body.classList.contains("touch") ? TEXT.hintTouch : TEXT.hint));
  });
}
