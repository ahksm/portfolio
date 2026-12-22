// Pages for the owner under /admin/...: he gets them as URL buttons under the bot's messages. The bot takes no updates
// (another program of the owner reads them with getUpdates, and a webhook would break it), so every action is a link
// that only this Worker can sign: an HMAC over the action, its parameters and an expiry, with a key derived from
// TELEGRAM_TOKEN, so no other secret is needed. Opening a link only shows what would happen; the button on the page
// (a POST) does it, so link previews and prefetches never act by themselves.
//   await link(env, "rename", { p: id })   -> "https://akasymov.com/admin/rename?p=…&until=…&sig=…" (14 days; { days: 30 } for longer)
//   await opened(env, url)                 -> { action, params, until, url } or { error: "unsigned" | "forged" | "expired" }
//   admin(request, env, ctx, pages)        answers /admin/<action>; pages[action] = { show(env, signed, ctx), act(env, signed, form, ctx) },
//                                          both return { title, body (HTML), script?, module?, style?, status?, allow? (more of the page's policy) } or a Response of their own
//                                          or take(env, signed, request, ctx) -> a Response, for a page that reads the POST itself (uploads)
// Every page ends with a link to the owner's home page (/admin/home, worker/panel.js); a link that does not work offers to
// send a fresh one (the public page /admin).
const SITE = "https://akasymov.com";
const DAYS = 14;
const encode = (text) => new TextEncoder().encode(text);
const base64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const bytesOf = (text) => { try { return Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)); } catch { return null; } };

// The key is the token's HMAC of a fixed phrase: the token itself never signs anything that leaves the Worker.
const keys = new Map(); // token -> promise of the key
function key(token) {
  if (!keys.has(token)) {
    keys.set(token, (async () => {
      const base = await crypto.subtle.importKey("raw", encode(token), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const derived = await crypto.subtle.sign("HMAC", base, encode("akasymov.com admin links"));
      return crypto.subtle.importKey("raw", derived, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
    })());
  }
  return keys.get(token);
}
// What is signed: JSON leaves no doubt where one value ends and the next begins.
const signed = (action, params, until) => encode(JSON.stringify([action, Object.entries(params).sort(([a], [b]) => (a < b ? -1 : 1)), String(until)]));
const ACTION = /^[a-z][a-z-]{0,30}$/;

/** A signed address of /admin/<action>. until: seconds since 1970; by default `days` (14) on, rounded up to the hour so that a message edited again and again keeps the same buttons. */
export async function link(env, action, params = {}, { until, days = DAYS } = {}) {
  if (!env.TELEGRAM_TOKEN || !ACTION.test(action)) throw new Error("admin: cannot sign");
  const values = Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== null).map(([name, value]) => [name, String(value)]));
  until ??= Math.ceil((Date.now() / 1000 + days * 86400) / 3600) * 3600;
  const query = new URLSearchParams(Object.entries(values).sort(([a], [b]) => (a < b ? -1 : 1)));
  query.set("until", String(until));
  query.set("sig", base64(await crypto.subtle.sign("HMAC", await key(env.TELEGRAM_TOKEN), signed(action, values, until))));
  return `${SITE}/admin/${action}?${query}`;
}

/** What a signed address allows, or why it allows nothing. */
export async function opened(env, url) {
  const action = /^\/admin\/([a-z-]+)\/?$/.exec(url.pathname)?.[1], sig = url.searchParams.get("sig"), until = Number(url.searchParams.get("until"));
  if (!env.TELEGRAM_TOKEN || !action || !ACTION.test(action) || !sig || !Number.isSafeInteger(until)) return { error: "unsigned" };
  const entries = [...url.searchParams].filter(([name]) => name !== "sig" && name !== "until"), bytes = bytesOf(sig);
  // A name twice could be read one way here and another way by a page.
  if (new Set(entries.map(([name]) => name)).size !== entries.length || url.searchParams.getAll("sig").length > 1 || url.searchParams.getAll("until").length > 1) return { error: "forged" };
  const params = Object.fromEntries(entries);
  if (!bytes || !(await crypto.subtle.verify("HMAC", await key(env.TELEGRAM_TOKEN), bytes, signed(action, params, until)))) return { error: "forged" };
  if (until * 1000 < Date.now()) return { error: "expired" };
  return { action, params, until, url };
}

// ---------- The pages: small, Russian, for a phone ----------

export const escape = (text) => String(text ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const STYLE = `
:root { color-scheme: light dark; --fg: #1d1d1f; --bg: #f5f5f7; --card: #fff; --muted: #6e6e73; --line: #d2d2d7; --accent: #2f7d32; --bad: #b3261e; }
@media (prefers-color-scheme: dark) { :root { --fg: #f5f5f7; --bg: #111; --card: #1c1c1e; --muted: #a1a1a6; --line: #3a3a3c; --accent: #66bb6a; --bad: #ff8a80; } }
* { box-sizing: border-box; }
body { margin: 0; font: 17px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: var(--fg); background: var(--bg); }
main { max-width: 34rem; margin: 0 auto; padding: 20px 16px 40px; }
h1 { font-size: 22px; margin: 4px 0 16px; }
.card { background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: 14px 16px; margin: 0 0 14px; overflow-wrap: anywhere; }
.card > :first-child { margin-top: 0; }
.card > :last-child { margin-bottom: 0; }
.muted { color: var(--muted); font-size: 15px; }
.bad { color: var(--bad); }
.good { color: var(--accent); }
label { display: block; font-size: 15px; color: var(--muted); margin-bottom: 6px; }
input { width: 100%; font: inherit; padding: 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--card); color: var(--fg); }
button { width: 100%; font: inherit; font-weight: 600; padding: 13px; margin-top: 12px; border: 0; border-radius: 12px; background: #2e7d32; color: #fff; cursor: pointer; }
button.bad { background: #c62828; color: #fff; }
a.button { display: block; text-align: center; text-decoration: none; font-weight: 600; padding: 13px; margin: 0 0 14px; border-radius: 12px; background: #2e7d32; color: #fff; }
a { color: inherit; }
ul { list-style: none; margin: 0; padding: 0; }
li { padding: 10px 0; border-top: 1px solid var(--line); display: flex; gap: 12px; align-items: baseline; justify-content: space-between; }
li:first-child { border-top: 0; }
li[hidden] { display: none; }
li a { flex: none; }
li .muted { text-align: right; min-width: 0; }
`;

/** A whole page. script: a few lines of JS that the page's policy lets run; module: the address of a JS module of the site to run; style: CSS of this page only; allow: more of the page's policy. */
export function page({ title, body, script = "", module = "", style = "", status = 200, allow = "" }) {
  const nonce = base64(crypto.getRandomValues(new Uint8Array(12)));
  const html = `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>${escape(title)}</title><style>${STYLE}${style}</style></head><body><main><h1>${escape(title)}</h1>${body}</main>${script ? `<script nonce="${nonce}">${script}</script>` : ""}${module ? `<script type="module" nonce="${nonce}" src="${escape(module)}"></script>` : ""}</body></html>`;
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "X-Content-Type-Options": "nosniff",
      // The signature is in the address: it must not leave the site. "no-referrer" kept it in, but it also made browsers send
      // "Origin: null" with every form of these pages, and the check of the origin below turned the owner's own buttons away.
      "Referrer-Policy": "same-origin",
      "Content-Security-Policy": `default-src 'none'; style-src 'unsafe-inline';${/(^|;)\s*img-src\b/.test(allow) ? "" : " img-src 'self';"} script-src 'nonce-${nonce}'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'${allow ? `; ${allow}` : ""}`
    }
  });
}

// The owner lives in Tashkent.
const TIME = new Intl.DateTimeFormat("ru", { timeZone: "Asia/Tashkent", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const when = (ms) => (ms ? TIME.format(ms) : "");

/** A form that posts back to the signed address it was opened with. */
export const form = (signed, inner, button, { danger = false } = {}) => `<form method="post" action="${escape(signed.url.pathname + signed.url.search)}">${inner}<button type="submit"${danger ? ' class="bad"' : ""}>${escape(button)}</button></form>`;

/** The button of the public page /admin (worker/panel.js): the Worker sends a fresh link to the owner's Telegram. */
export const DOOR = '<form method="post" action="/admin"><button type="submit">Прислать ссылку в Telegram</button></form>';
const BROKEN = {
  unsigned: "Эта ссылка ничего не открывает.",
  forged: "Подпись ссылки не сходится. Откройте кнопку из сообщения бота ещё раз.",
  expired: "Ссылка устарела."
};

export async function admin(request, env, ctx, pages) {
  if (!["GET", "HEAD", "POST"].includes(request.method)) return new Response(null, { status: 405, headers: { Allow: "GET, POST" } });
  const url = new URL(request.url), signed = await opened(env, url);
  if (signed.error) return page({ title: "Ссылка не работает", body: `<p class="card">${escape(BROKEN[signed.error])} Бот может прислать владельцу сайта новую.</p>${DOOR}`, status: signed.error === "expired" ? 410 : 403 });
  const handler = Object.hasOwn(pages, signed.action) ? pages[signed.action] : null;
  if (!handler) return page({ title: "Нет такой страницы", body: "", status: 404 });
  // Every page leads back to the owner's home page, with the same expiry as the link it was opened with.
  const done = async (shown) => {
    if (shown instanceof Response) return shown;
    if (signed.action === "home" || !Object.hasOwn(pages, "home")) return page(shown);
    return page({ ...shown, body: `${shown.body}<p class="muted"><a href="${escape(await link(env, "home", {}, { until: signed.until }))}">Админка</a></p>` });
  };
  if (request.method !== "POST") return done(await handler.show(env, signed, ctx));
  if (!handler.act && !handler.take) return new Response(null, { status: 405, headers: { Allow: "GET" } });
  const origin = request.headers.get("Origin");
  if (origin && origin !== url.origin) return new Response(null, { status: 403 });
  if (handler.take) return handler.take(env, signed, request, ctx); // the body is read only now, after the signature
  const data = await request.formData().catch(() => new FormData());
  return done(await handler.act(env, signed, data, ctx));
}

// ---------- Shared by the parts that write to the owner ----------

export const ready = (env) => Boolean(env.TELEGRAM_TOKEN && env.TELEGRAM_CHAT);

/** One call of the Bot API to the owner's chat; the answer of Telegram, { ok: false } on failure. */
export async function telegram(env, method, data) {
  const answer = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/${method}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT, ...data })
  }).then((response) => response.json()).catch((error) => ({ ok: false, description: error.message }));
  if (!answer.ok && !/not modified/.test(answer.description ?? "")) console.warn(`telegram ${method}:`, answer.description);
  return answer;
}

// Tables that came after the first migrations are made by the Worker itself, once per database and isolate.
const made = new WeakMap(); // database -> Map(sql -> promise)
export function tables(env, statements) {
  if (!made.has(env.DB)) made.set(env.DB, new Map());
  const done = made.get(env.DB), sql = statements.join(";\n");
  if (!done.has(sql)) done.set(sql, env.DB.batch(statements.map((statement) => env.DB.prepare(statement))).catch((error) => { done.delete(sql); throw error; }));
  return done.get(sql);
}
