// The line to the own model in the real runtime, without the network: node work/check-line.mjs (after npm run build).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Miniflare } from "miniflare";

const built = ".cloudflare/output/v1/workers/default", { name, compatibilityDate, compatibilityFlags, exports } = JSON.parse(readFileSync(`${built}/worker.config.json`, "utf8"));
const mf = new Miniflare({ workers: [{ config: {
  name, compatibilityDate, compatibilityFlags, exports, manifest: { mainModule: "index.js", modules: { "index.js": { type: "esm", contents: readFileSync(`${built}/bundle/index.js`, "utf8") } } }, env: { OWN_KEY: { type: "text", value: "k" } }
} }] });
const call = (key) => mf.dispatchFetch("https://akasymov.com/api/own", { headers: { Upgrade: "websocket", Authorization: `Bearer ${key}` } });
const talk = () => mf.dispatchFetch("https://akasymov.com/api/talk", {
  method: "POST", headers: { Origin: "https://akasymov.com", "Content-Type": "application/json" }, body: JSON.stringify({ who: "smari", lang: "ru", messages: [{ me: true, text: "сделай ночь" }] })
});
try {
  assert.equal((await call("wrong")).status, 403);
  assert.equal((await talk()).status, 503); // no line, no Workers AI
  const { status, webSocket } = await call("k");
  assert.equal(status, 101);
  webSocket.accept();
  let asked = null;
  webSocket.addEventListener("message", ({ data }) => { if (data === "pong") return; asked = JSON.parse(data); webSocket.send(JSON.stringify({ id: asked.id, text: "Темно. Довольны? [night]" })); });
  const answer = await talk();
  assert.deepEqual([answer.status, await answer.json()], [200, { text: "Темно. Довольны?", deeds: [["night"]] }]);
  assert.equal(asked.messages[0].role, "system"); assert.match(asked.messages.at(-1).content, /сделай ночь/);
  console.log("ok   the line: wrong key refused, question out, answer and deed back");
} finally { await mf.dispose(); }
