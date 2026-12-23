import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";

const root = process.cwd();
const port = Number(process.env.PORT || 4173);

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
  ".ogg": "audio/ogg",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".mcmeta": "application/json; charset=utf-8",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf"
};

// The simple pages, llms.txt and sitemap.xml are files only in the built site (work/simple-site.mjs);
// here they are made anew for every request, so a change shows at once.
const MADE = { "/simple/": "simple/index.html", "/en/simple/": "en/simple/index.html", "/llms.txt": "llms.txt", "/llms-full.txt": "llms-full.txt", "/sitemap.xml": "sitemap.xml" };
let stageFiles = {}; // the code of the stage as it was bundled for the last page
async function made(path) {
  const { cracks, CUTS, pictureSource, simpleFiles, stageCode } = await import(`./work/simple-site.mjs?${Date.now()}`);
  const picture = (slug) => (pictureSource(slug) ? `/${pictureSource(slug)}` : "");
  // One size of every render, and a piece cut out of one (CUTS) is the whole of it here: the build makes the others.
  const island = (name) => `/work/simple-pictures/${CUTS[name]?.from ?? name}.webp`;
  const tex = (path) => `/assets/minecraft/textures/${path}.png`;
  const face = (name) => `/assets/fonts/${name}.woff2`;
  const { files, ...stage } = await stageCode();
  stageFiles = files;
  return simpleFiles({ font: "/assets/minecraft/font/minecraft.woff2", face, tex, picture, island, resume: "/assets/portfolio/resume.pdf", stage, crack: await cracks() })[path];
}

// The island's room (worker/room.js) for `npm start`: the same class, with the sockets of the ws package in place of a
// Durable Object's. The name others see comes from the page's own cookie, as there is no database here; ROOM=off turns it off.
let local = null;
async function localRoom() {
  if (local) return local;
  const [{ Room }, { WebSocketServer }, { shown, wrong }] = await Promise.all([import("./worker/room.js"), import("ws"), import("./worker/players.js")]);
  const sockets = new Set(), pinged = new WeakMap();
  const now = () => Math.round(performance.timeOrigin + performance.now()); // the clock on the wall of a virtual machine jumps back now and then, and the times of a round with it
  let alarm = 0;
  const room = new Room({
    acceptWebSocket: (socket) => sockets.add(socket), getWebSockets: () => [...sockets], setWebSocketAutoResponse() {},
    getWebSocketAutoResponseTimestamp: (socket) => pinged.get(socket) ?? null,
    storage: { get: async () => undefined, put: async () => {}, setAlarm: async (at) => { clearTimeout(alarm); alarm = setTimeout(() => room.alarm(), at - now()); } }
  }, {}, { now });
  local = { room, sockets, pinged, shown, wrong, server: new WebSocketServer({ noServer: true, maxPayload: 4096 }) };
  return local;
}
async function upgrade(request, socket, head) {
  const url = new URL(request.url || "/", `http://${request.headers.host}`);
  const refuse = (status) => { socket.end(`HTTP/1.1 ${status} No\r\nConnection: close\r\n\r\n`); };
  if (url.pathname !== "/api/room") return refuse(404);
  if (request.headers.origin !== `http://${request.headers.host}`) return refuse(403);
  if (process.env.ROOM === "off") return refuse(503);
  const { room, sockets, pinged, shown, wrong, server } = await localRoom();
  const name = decodeURIComponent(/(?:^|;\s*)voxelName=([^;]*)/.exec(request.headers.cookie ?? "")?.[1] ?? "");
  const id = createHash("sha256").update(name).digest("hex");
  const [nick, mask] = name && !wrong(name) ? shown({ id, name, rated: null }) : [null, null];
  server.handleUpgrade(request, socket, head, (ws) => {
    let kept = null;
    const one = { send: (text) => ws.send(text), close: (code, reason) => ws.close(code, reason), serializeAttachment: (value) => { kept = value; }, deserializeAttachment: () => kept, get readyState() { return ws.readyState; } };
    ws.on("message", (data, binary) => {
      const text = binary ? data : data.toString();
      if (text === "ping") { pinged.set(one, new Date(performance.timeOrigin + performance.now())); ws.send("pong"); return; } // as the runtime answers without waking the room
      room.webSocketMessage(one, text);
    });
    ws.on("close", (code) => { sockets.delete(one); room.webSocketClose(one, code); });
    ws.on("error", () => room.webSocketError(one));
    room.join(one, { nick, mask, who: name ? id.slice(0, 16) : null });
  });
}

createServer((request, response) => {
  const url = new URL(request.url || "/", `http://${request.headers.host}`);
  if (/^\/(en\/)?simple$/.test(url.pathname)) { response.writeHead(308, { Location: `${url.pathname}/` }); response.end(); return; }
  if (MADE[url.pathname]) {
    made(MADE[url.pathname]).then((text) => {
      response.writeHead(200, { "Content-Type": mimeTypes[extname(MADE[url.pathname])], "Cache-Control": "no-store" });
      response.end(text);
    }, (error) => { response.writeHead(500); response.end(String(error.stack)); });
    return;
  }
  if (stageFiles[url.pathname]) {
    response.writeHead(200, { "Content-Type": mimeTypes[extname(url.pathname)], "Cache-Control": "no-store" });
    response.end(stageFiles[url.pathname]);
    return;
  }
  const decodedPath = decodeURIComponent(url.pathname);
  const safePath = normalize(decodedPath).replace(/^(\.\.[/\\])+/, "");
  let filePath = join(root, safePath);

  if (!existsSync(filePath)) {
    if (extname(filePath)) {
      response.writeHead(404);
      response.end("Not found");
      return;
    }

    filePath = join(root, "index.html");
  }

  if (statSync(filePath).isDirectory()) {
    filePath = join(root, "index.html");
  }

  response.setHeader("Content-Type", mimeTypes[extname(filePath)] || "application/octet-stream");
  // Never cache during dev so the browser always runs the latest code
  // (stale cached modules caused "nothing changed" / infinite loading).
  response.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
  response.setHeader("Pragma", "no-cache");
  response.setHeader("Expires", "0");
  createReadStream(filePath).pipe(response);
}).on("upgrade", (request, socket, head) => { upgrade(request, socket, head).catch((error) => { console.error(error); socket.destroy(); }); }).listen(port, () => {
  console.log(`Voxel portfolio running at http://localhost:${port}`);
});
