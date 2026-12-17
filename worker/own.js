// The line to a model of akasymov's own. The computer it runs on calls here (GET /api/own, WebSocket, with the key OWN_KEY)
// and gets the questions through that line, so nothing has to be open on it. One object holds the line: it hands a question
// on and waits for its answer. Without a line, or without the key, the models of Workers AI answer alone (worker/talk.js).
const PATIENCE = 14000; // ms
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

/** (messages) -> the raw text of the model; null if there is none to ask here. */
export const own = (env, ctx) => (env.OWN_KEY && object(ctx) ? async (messages) => {
  const answer = await object(ctx).fetch("https://line/ask", { method: "POST", body: JSON.stringify(messages) });
  if (!answer.ok) throw new Error(`own: ${answer.status === 503 ? "no line" : answer.status}`);
  return answer.text();
} : null);

export class OwnModel {
  constructor(state) {
    this.state = state;
    this.waiting = new Map(); // question -> the one who waits for it
    state.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  async fetch(request) {
    if (request.headers.get("Upgrade") === "websocket") {
      for (const old of this.state.getWebSockets()) old.close(1000, "another line");
      const { 0: theirs, 1: ours } = new WebSocketPair();
      this.state.acceptWebSocket(ours);
      return new Response(null, { status: 101, webSocket: theirs });
    }
    const socket = this.state.getWebSockets().find(({ readyState }) => readyState === 1);
    if (!socket) return new Response(null, { status: 503 });
    const id = crypto.randomUUID(), messages = await request.json();
    const text = await new Promise((done) => {
      this.waiting.set(id, done);
      setTimeout(() => done(null), PATIENCE);
      socket.send(JSON.stringify({ id, messages }));
    });
    this.waiting.delete(id);
    return text ? new Response(text) : new Response(null, { status: 504 });
  }

  webSocketMessage(socket, message) {
    let said = null;
    try { said = JSON.parse(message); } catch { return; }
    this.waiting.get(said?.id)?.(typeof said.text === "string" ? said.text.slice(0, 4000) : null);
  }
  webSocketClose(socket, code) { try { socket.close(code === 1006 ? 1011 : code); } catch { /* already closed */ } }
}
