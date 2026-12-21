// Plain words in the chat are for whoever stands nearest: a villager, or else the allay. Their answers
// come from an AI model behind /api/talk (worker/talk.js). akasymov himself is never played by it.
// game.talk: { ask(text) -> true if somebody will answer, visit: the id of this visit or null }.
import { span } from "../chat.js";
import { pick } from "../lang.js";
import { settings } from "../settings.js";
import { OWNER } from "../places.js";
import { plain } from "./plain.js";
import { speak } from "../speech.js";

const TEXT = {
  notice: { en: "The villagers are played by an AI, so they can get things wrong. akasymov can read these chats.", ru: "За жителей отвечает ИИ, он может ошибаться. Переписку видит akasymov." },
};
const NEAR = 6; // blocks
const KEPT = 8, PATIENCE = 15000;

export function talk(game) {
  const { gui, player, mobs } = game;
  const said = new Map(); // who -> the last messages
  let noticed = false, waiting = null;

  const away = ({ x, y, z }) => Math.hypot(x - player.pos.x, (y - player.pos.y) * 1.5, z - player.pos.z);
  /** Who hears the visitor: { id, name, mob }, or null where akasymov stands nearest. */
  // heard: the line went to the others on the island too; then the allay answers only where none of them stands near.
  function nearest(heard = false) {
    const all = (game.villagers ?? []).map((mob) => ({ id: mob.project, name: mob.who, mob, far: away(mob.pos) })).filter(({ far }) => far < NEAR);
    const [x, y, z] = OWNER.feet, owner = away({ x, y, z });
    all.sort((a, b) => a.far - b.far);
    if (owner < NEAR && !(all[0]?.far < owner)) return null;
    return all[0] ?? (game.companion && settings.allay !== "off" && !(heard && game.multi?.near(12)) ? { id: "allay", name: game.companion.named, mob: null } : null);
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
    ask(text, failed, { heard = false } = {}) {
      const who = nearest(heard);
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
        // The allay is the guide that speaks aloud (companion.js), so its written answers are spoken too.
        if (who.id === "allay" && settings.voice !== "off" && !gui.screen) speak(answer, { audio: game.audio });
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

}
