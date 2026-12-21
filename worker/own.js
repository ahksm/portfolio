// The line to a model of akasymov's own. The computer it runs on calls here (GET /api/own, WebSocket, with the key OWN_KEY)
// and gets the questions through that line, so nothing has to be open on it. One object holds the line: it hands a question
// on and waits for its answer. Without a line, or without the key, the models of Workers AI answer alone (worker/talk.js).
// PC first: every question goes out with its kind and the time the computer has for it ({ id, kind, wait, messages }), so the
// computer answers a visitor's talk before a name in the background and drops what it cannot answer in time; a line program
// that knows only { id, messages } reads past the rest. A line counts only while it is heard: a power cut sends no close,
// so a socket that has not pinged for QUIET is dead and the cloud is asked at once; so is one that leaves a question with
// no answer at all, if its program has said it answers every question by its deadline (GRACE). A visit (worker/visits.js) asks the
// computer to load its model (warm); the cron of the playlist asks the object about the line (watchLine): one Telegram
// message to the owner when it has been gone for 10 minutes, one when it is back.
// Pictures: a second program on the computer may call with ?role=paint; it draws what /api/pictures asks for
// ({ id, kind: "paint", wait, draw: { prompt, width, height } } -> { id, image: base64, type }) before Workers AI is asked.
// The two lines live side by side: a new line closes only an old one of its own role, and only the talk line is watched.
import { ready, telegram } from "./admin.js";

/** ms the computer has for a question of each kind: talk.js gives the own model 20 s alone; later: names nobody waits for
 * (worker/players.js), well inside the 30 s a waitUntil may run on after the answer. */
export const WAIT = { talk: 20000, nick: 8000, plan: 15000, picture: 12000, later: 20000, other: 14000, paint: 60000 };
export const ROLES = ["talk", "paint"]; // the socket's role: "talk" (the language model, the default) or "paint" (pictures)
const roleOf = (socket) => (socket.deserializeAttachment()?.role === "paint" ? "paint" : "talk");
const PICTURE_MOST = 3_000_000; // base64 characters of a picture the computer may send (a 768 px JPEG is about 200 KB)
export const QUIET = 60_000; // the computer pings every 25 s; a socket silent this long is dead
const QUIET_PAINT = 90_000; // a painting program may be late with its ping while it draws
// A line program that answers every question by its deadline, null at worst, says so when it calls (X-Own-Line: deadlines).
// A question of such a line with no answer at all GRACE ms after its wait has met a dead socket (a power cut sends no close):
// the socket is closed, so the next questions go to the cloud at once instead of each waiting out its wait until QUIET.
export const GRACE = 5000;
export const WARM = 5 * 60_000; // the computer is asked to load its model at most this often
export const ALERT_AFTER = 10 * 60_000;
const same = async (a, b) => {
  const [x, y] = await Promise.all([a, b].map((text) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))));
  return crypto.subtle.timingSafeEqual(x, y);
};
const object = (ctx) => ctx.exports?.OwnModel?.getByName("line");

/** GET /api/own: the computer calls. */
export async function line(request, env, ctx) {
  const key = request.headers.get("Authorization")?.replace(/^Bearer /, "") ?? "";
  if (request.headers.get("Upgrade") !== "websocket" || !env.OWN_KEY || !(await same(key, env.OWN_KEY))) return new Response(null, { status: 403 });
  return object(ctx).fetch(request);
}

/** (messages) -> the raw text of the model; null if there is none to ask here. kind: a key of WAIT; wait: ms in place of its WAIT. */
export const own = (env, ctx, kind = "other", wait = undefined) => (env.OWN_KEY && object(ctx) ? async (messages) => {
  const known = Object.hasOwn(WAIT, kind) ? kind : "other";
  const answer = await object(ctx).fetch("https://line/ask", { method: "POST", body: JSON.stringify({ kind: known, wait: wait ?? WAIT[known], messages }) });
  if (!answer.ok) throw new Error(`own: ${answer.status === 503 ? "no line" : answer.status}`);
  return answer.text();
} : null);

/** (prompt, side) -> { bytes, type } drawn by the computer, or null when no painting line is up or it fails. */
export const paint = (env, ctx) => (env.OWN_KEY && object(ctx) ? async (prompt, side) => {
  const answer = await object(ctx).fetch("https://line/ask", { method: "POST", body: JSON.stringify({ kind: "paint", wait: WAIT.paint, messages: [], draw: { prompt, width: side, height: side } }) }).catch(() => null);
  if (!answer?.ok) return null;
  const said = await answer.json().catch(() => null);
  if (typeof said?.image !== "string") return null;
  try { return { bytes: Uint8Array.from(atob(said.image), (c) => c.charCodeAt(0)), type: said.type }; } catch { return null; }
} : null);

/** Whether a painting line is up now (asked before the day's share of Workers AI decides that no picture can be drawn). */
export const painting = (env, ctx) => (env.OWN_KEY && object(ctx)
  ? object(ctx).fetch("https://line/state").then((answer) => answer.json()).then((state) => Boolean(state?.paint)).catch(() => false)
  : Promise.resolve(false));

/** A visitor has come: the computer loads its model, so that their first question does not wait for it (at most every WARM). */
export const warm = (env, ctx) => (env.OWN_KEY && object(ctx)
  ? object(ctx).fetch("https://line/warm", { method: "POST" }).catch((error) => console.warn("own warm:", error.message))
  : Promise.resolve());

// The "*/20 * * * *" cron (worker/index.js): the object looks at its line and writes to the owner on a change.
export const watchLine = (env, ctx) => (env.OWN_KEY && object(ctx)
  ? object(ctx).fetch("https://line/watch", { method: "POST" }).then((answer) => answer.json()).catch((error) => { console.warn("own watch:", error.message); return null; })
  : Promise.resolve(null));

// ---------- The owner's two messages ----------

// The owner lives in Tashkent: UTC+5 all year. The night there is 23:00-08:00, and one message a night is enough.
const TASHKENT = 5 * 3600_000, DAY = 86_400_000;
const hourOf = (ms) => new Date(ms + TASHKENT).getUTCHours();
const isNight = (ms) => hourOf(ms) >= 23 || hourOf(ms) < 8;
const nightOf = (ms) => Math.floor((ms + TASHKENT - 8 * 3600_000) / DAY); // the same number from 23:00 to 08:00
// "14:05", or "20.12 23:40" when it was not the day of now
const clock = (ms, now) => {
  const at = new Date(ms + TASHKENT).toISOString();
  return at.slice(0, 10) === new Date(now + TASHKENT).toISOString().slice(0, 10) ? at.slice(11, 16) : `${at.slice(8, 10)}.${at.slice(5, 7)} ${at.slice(11, 16)}`;
};
const span = (ms) => { const m = Math.max(1, Math.round(ms / 60_000)); return m < 60 ? `${m} мин` : `${Math.floor(m / 60)} ч ${m % 60} мин`; };

/**
 * What to tell the owner about the line now. memory (kept by the object): told = the start of the outage he has been told
 * about; back = when it came back while the message about that waits for the morning; night = the night a message went out
 * in. state: { up, since } (since: when the line went, while it is down). -> { text?, memory }: the text to send, and the
 * memory to keep once it is sent (at once when there is no text). Never more than two messages an outage, and at night
 * never a second one: it waits for the morning. A line that is back and gone again before that message is one outage.
 */
export function notice(memory, { up, since }, now) {
  const quiet = isNight(now) && memory.night === nightOf(now);
  const keep = ({ told, back, night }) => Object.fromEntries(Object.entries({ told, back, night }).filter(([, value]) => value !== undefined));
  const sent = (rest) => keep({ ...rest, night: isNight(now) ? nightOf(now) : memory.night });
  if (up) {
    if (!memory.told) return { memory: keep({ night: memory.night }) };
    if (quiet) return { memory: keep({ ...memory, back: memory.back ?? now }) };
    return { text: `akasymov.com: своя модель снова на связи (не было ${span((memory.back ?? now) - memory.told)}).`, memory: sent({}) };
  }
  if (memory.told) return { memory: keep({ ...memory, back: undefined }) };
  if (!since || now - since < ALERT_AFTER || quiet) return { memory: keep(memory) };
  return { text: `akasymov.com: своя модель не на связи с ${clock(since, now)} (ПК выключен или Ollama не отвечает). Жители отвечают через облако, пока лимит есть.`, memory: sent({ told: since }) };
}

// ---------- The object ----------

export class OwnModel {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.waiting = new Map(); // question -> { done, line }: the one who waits for it, and the line it went out on
    this.overdue = new Map(); // question -> the timer that buries its socket if no answer comes within GRACE after its wait
    this.grace = GRACE;
    this.seenAt = 0; // when "seen" was last written
    state.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  /** The last sign of life of a socket: its opening or its last ping (answered without waking this object). */
  heard(socket) {
    return Math.max(this.state.getWebSocketAutoResponseTimestamp(socket)?.getTime() ?? 0, socket.deserializeAttachment()?.at ?? 0);
  }
  alive(socket) { return socket.readyState === 1 && Date.now() - this.heard(socket) < (roleOf(socket) === "paint" ? QUIET_PAINT : QUIET); }

  /** Every question that went out on this socket gets null at once: the cloud is asked instead of waiting it out. */
  release(socket) {
    const tag = socket.deserializeAttachment()?.line;
    for (const [id, { done, line }] of this.waiting) if (tag === undefined || line === tag) { this.waiting.delete(id); done(null); }
  }

  /** Keeps the latest sign of life of a line that has gone. */
  async lost(at) { await this.state.storage.put("lost", Math.max(at, (await this.state.storage.get("lost")) ?? 0)); }

  /** A socket that is open but dead is closed: its questions get null, and if it was the talk line and no other one is alive, its last sign of life is kept as the time the line went. */
  async bury(socket, why) {
    if (socket.readyState !== 1) return;
    const last = this.heard(socket);
    try { socket.close(1011, why); } catch { /* already closed */ }
    this.release(socket);
    if (roleOf(socket) === "talk" && !this.state.getWebSockets().some((one) => one !== socket && roleOf(one) === "talk" && this.alive(one))) await this.lost(last);
  }

  /** The socket that is alive, or null; silent ones are closed on the way. */
  async socket(role = "talk") {
    const sockets = this.state.getWebSockets().filter((one) => roleOf(one) === role), alive = sockets.find((one) => this.alive(one)) ?? null;
    for (const dead of sockets) if (dead !== alive && dead.readyState === 1 && !this.alive(dead)) await this.bury(dead, "silent");
    if (alive && role === "talk" && Date.now() - this.seenAt > 60_000) { this.seenAt = Date.now(); await this.state.storage.put("seen", this.seenAt); }
    return alive;
  }

  /** { up, since }: since = when the line went (the latest sign of life that is known), null while it is up. */
  async status() {
    const now = Date.now(), storage = this.state.storage;
    const paint = Boolean(await this.socket("paint"));
    if (await this.socket()) return { up: true, since: null, ...(paint && { paint }) };
    const seen = (await storage.get("seen")) ?? 0, lost = (await storage.get("lost")) ?? 0; // seen: the last time it was seen alive
    const since = Math.max(seen, lost, ...this.state.getWebSockets().filter((one) => roleOf(one) === "talk").map((one) => this.heard(one)));
    if (since) return { up: false, since, ...(paint && { paint }) };
    await storage.put("seen", now); // nothing is known of it yet: counted from now
    return { up: false, since: now, ...(paint && { paint }) };
  }

  async fetch(request) {
    if (request.headers.get("Upgrade") === "websocket") {
      const role = new URL(request.url).searchParams.get("role") === "paint" ? "paint" : "talk";
      for (const old of this.state.getWebSockets()) {
        if (roleOf(old) !== role) continue;
        try { old.close(1000, "another line"); } catch { /* already closed */ }
        this.release(old);
      }
      const { 0: theirs, 1: ours } = new WebSocketPair();
      this.state.acceptWebSocket(ours);
      const sure = request.headers.get("X-Own-Line") === "deadlines";
      ours.serializeAttachment({ at: Date.now(), line: crypto.randomUUID(), ...(role === "paint" && { role }), ...(sure && { sure }) });
      if (role === "talk") {
        await this.state.storage.delete("lost");
        await this.state.storage.put("seen", Date.now());
      }
      return new Response(null, { status: 101, webSocket: theirs });
    }
    const path = new URL(request.url).pathname;
    if (path === "/state") return Response.json(await this.status());
    if (path === "/watch") return Response.json(await this.watch());
    if (path === "/warm") {
      const socket = await this.socket();
      let sent = false;
      if (socket && Date.now() - ((await this.state.storage.get("warmed")) ?? 0) >= WARM) {
        await this.state.storage.put("warmed", Date.now());
        try { socket.send(JSON.stringify({ warm: true })); sent = true; } catch { /* closing */ }
      }
      return Response.json({ sent });
    }
    let body = null;
    try { body = await request.json(); } catch { /* answered below */ }
    const asked = Array.isArray(body) ? { messages: body } : body; // the old shape: the messages alone
    const kind = Object.hasOwn(WAIT, asked?.kind) ? asked.kind : "other";
    const draw = kind === "paint" && typeof asked?.draw?.prompt === "string"
      ? { prompt: asked.draw.prompt.slice(0, 1000), width: Number(asked.draw.width) || 768, height: Number(asked.draw.height) || 768 } : null;
    const socket = await this.socket(kind === "paint" ? "paint" : "talk");
    if (!socket) return new Response(null, { status: 503 });
    if (kind === "paint" ? !draw : !Array.isArray(asked?.messages)) return new Response(null, { status: 400 });
    const wait = Number.isFinite(asked.wait) ? Math.min(Math.max(asked.wait, 1000), 60_000) : WAIT[kind];
    const id = crypto.randomUUID(), { line, sure } = socket.deserializeAttachment() ?? {};
    const text = await new Promise((done) => {
      const timer = setTimeout(() => {
        this.waiting.delete(id); done(null);
        // A program that answers by its deadlines has not answered at all: GRACE more for the way, then the socket is dead.
        if (sure) this.overdue.set(id, setTimeout(() => { this.overdue.delete(id); this.bury(socket, "no answer").catch((error) => console.warn("own:", error.message)); }, this.grace));
      }, wait);
      this.waiting.set(id, { line, done: (said) => { clearTimeout(timer); done(said); } });
      try { socket.send(JSON.stringify(draw ? { id, kind, wait, draw } : { id, kind, wait, messages: asked.messages })); } catch { this.waiting.get(id)?.done(null); }
    });
    this.waiting.delete(id);
    return text ? new Response(text) : new Response(null, { status: 504 });
  }

  /** The cron's look at the line (see notice). The memory is written before the message goes, so a look meanwhile sends nothing. */
  async watch() {
    const storage = this.state.storage, now = Date.now(), state = await this.status();
    const memory = (await storage.get("alert")) ?? {}, { text, memory: next } = notice(memory, state, now);
    if (!text) { if (JSON.stringify(next) !== JSON.stringify(memory)) await storage.put("alert", next); return { ...state, said: null }; }
    if (!ready(this.env)) return { ...state, said: null };
    await storage.put("alert", next);
    // sendMessage only: the bot's token is shared with a program that reads its updates (worker/admin.js).
    // Quiet when it is good news, and at night: he cannot help it then, and the message is there in the morning.
    const answer = await telegram(this.env, "sendMessage", { text, link_preview_options: { is_disabled: true }, ...((state.up || isNight(now)) && { disable_notification: true }) });
    if (!answer.ok) await storage.put("alert", memory); // tried again on the next look
    return { ...state, said: answer.ok ? text : null };
  }

  webSocketMessage(socket, message) {
    let said = null;
    try { said = JSON.parse(message); } catch { return; }
    const late = this.overdue.get(said?.id);
    if (late !== undefined) { clearTimeout(late); this.overdue.delete(said.id); } // late, but the line lives
    const waiting = this.waiting.get(said?.id);
    if (!waiting) return;
    // A painting line answers with a picture: it goes on as JSON, the way paint() reads it.
    if (roleOf(socket) === "paint") {
      const good = typeof said.image === "string" && said.image.length <= PICTURE_MOST && /^image\/(?:jpeg|png|webp)$/.test(said.type ?? "");
      waiting.done(good ? JSON.stringify({ image: said.image, type: said.type }) : null);
      return;
    }
    waiting.done(typeof said.text === "string" ? said.text.slice(0, 4000) : null);
  }
  async webSocketClose(socket, code) {
    try { socket.close(code === 1006 ? 1011 : code); } catch { /* already closed */ }
    await this.gone(socket);
  }
  async webSocketError(socket) {
    try { socket.close(1011, "error"); } catch { /* already closed */ }
    await this.gone(socket);
  }
  /** A socket has closed: its questions get null now, and unless another line is alive, the time it went is kept. */
  async gone(socket) {
    this.release(socket);
    if (roleOf(socket) === "paint" || this.state.getWebSockets().some((one) => one !== socket && roleOf(one) === "talk" && this.alive(one))) return;
    const last = this.heard(socket);
    await this.lost(Date.now() - last < QUIET ? Date.now() : last);
  }
}
