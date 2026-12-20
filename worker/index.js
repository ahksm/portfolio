// The Worker behind the static site. Files are served without it; it runs only
// for /api/..., for the owner's signed pages under /admin/... and for addresses that have no file.
import { admin } from "./admin.js";
import { builds, plan, sweep as sweepBuilds, pages as buildPages } from "./builds.js";
import { metered, sweepBudget } from "./budget.js";
import { collect, complete } from "./github.js";
import { music, pages as musicPages } from "./music.js";
import { name, score, scores, tidy } from "./players.js";
import { OwnModel, line } from "./own.js";
import { pictures, pages as picturePages, sweep as sweepPictures } from "./pictures.js";
import { pages as pictureList } from "./pictures-admin.js";
import { playlist, refresh } from "./playlist.js";
import { matchSome, preview, previews } from "./previews.js";
import { door, pages as panel } from "./panel.js";
export const PLAYLIST_CRON = "*/20 * * * *";
import { pages as renames } from "./rename.js";
import { talk } from "./talk.js";
import { forget, visit } from "./visits.js";
import { suggest, suggested, sweep, pages as watch } from "./watch.js";

const FRESH = 60 * 60 * 1000;
const RETRY = 10 * 60 * 1000; // after a failure

const answer = (data, { age = 600, headers } = {}) => Response.json(data, {
  headers: { "Cache-Control": `public, max-age=${age}`, "X-Content-Type-Options": "nosniff", ...headers }
});

// GitHub's answer is kept in the data centre's cache for a month and renewed in
// the background once an hour, so only the first visitor waits, and an outage or
// a rate limit leaves the last good answer in place.
async function github(request, env, ctx) {
  const key = new URL("/api/github", request.url).href;
  const cached = await caches.default.match(key);
  const last = cached ? await cached.json() : null;

  const renew = async (previous) => {
    const { data, problems } = await collect(fetch, { last: previous });
    if (problems.length) console.warn("github:", problems.join("; "));
    const good = complete(data) ? data : previous;
    if (good) {
      const due = Date.now() + (problems.length ? RETRY : FRESH);
      await caches.default.put(key, answer(good, { age: 30 * 24 * 3600, headers: { "X-Renew-After": String(due) } }));
    }
    return good;
  };

  if (last) {
    if (Date.now() > Number(cached.headers.get("X-Renew-After"))) ctx.waitUntil(renew(last));
    return answer(last);
  }
  const snapshot = await env.ASSETS.fetch(new URL("/assets/github.json", request.url)).then((r) => r.json()).catch(() => null);
  const renewal = renew(snapshot);
  ctx.waitUntil(renewal); // finish even if the visitor has stopped waiting
  const data = await renewal;
  return data ? answer(data) : Response.json({ error: "GitHub is unavailable" }, { status: 502, headers: { "Cache-Control": "no-store" } });
}

export { OwnModel };
export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    // Every call of Workers AI is counted against the day's free share, by what it is for (worker/budget.js).
    env = metered(env, ctx, pathname.startsWith("/api/pictures") ? "pictures" : pathname === "/api/talk" ? "talk" : pathname === "/api/plan" || pathname.startsWith("/api/builds") ? "builds" : "nick");
    if (pathname === "/api/github") {
      return request.method === "GET" ? github(request, env, ctx) : new Response(null, { status: 405, headers: { Allow: "GET" } });
    }
    if (pathname === "/api/playlist") {
      return request.method === "GET" ? playlist(request, env, ctx) : new Response(null, { status: 405, headers: { Allow: "GET" } });
    }
    if (pathname === "/api/playlist/previews") {
      return request.method === "GET" ? previews(request, env, ctx) : new Response(null, { status: 405, headers: { Allow: "GET" } });
    }
    if (pathname.startsWith("/api/playlist/preview/")) {
      return request.method === "GET" ? preview(request, env, ctx, pathname.slice("/api/playlist/preview/".length)) : new Response(null, { status: 405, headers: { Allow: "GET" } });
    }
    if (pathname === "/api/music" || pathname.startsWith("/api/music/")) return music(request, env, ctx);
    if (pathname === "/api/own") return line(request, env, ctx);
    if (pathname === "/api/scores") {
      return request.method === "GET" ? scores(request, env, ctx) : new Response(null, { status: 405, headers: { Allow: "GET" } });
    }
    if (pathname === "/api/watch/suggested") {
      return request.method === "GET" ? suggested(request, env, ctx) : new Response(null, { status: 405, headers: { Allow: "GET" } });
    }
    if (pathname === "/api/builds" || pathname.startsWith("/api/builds/")) return builds(request, env, ctx);
    if (pathname === "/api/pictures" || pathname.startsWith("/api/pictures/")) return pictures(request, env, ctx);
    const post = { "/api/talk": talk, "/api/visit": visit, "/api/player": name, "/api/score": score, "/api/watch/suggest": suggest, "/api/plan": plan }[pathname];
    if (post) {
      if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
      // Only from the pages of this site.
      if (request.headers.get("Origin") !== new URL(request.url).origin) return new Response(null, { status: 403 });
      return post(request, env, ctx);
    }
    if (pathname.startsWith("/api/")) return Response.json({ error: "Not found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
    if (pathname === "/admin" || pathname === "/admin/") return door(request, env, ctx); // the owner's way in (worker/panel.js)
    if (pathname.startsWith("/admin/")) return admin(request, env, ctx, { ...renames, ...watch, ...buildPages, ...picturePages, ...pictureList, ...panel, ...musicPages });
    // The 404 page, without the year-long caching that _headers gives to /a/ and /src/.
    const page = await env.ASSETS.fetch(request);
    const headers = new Headers(page.headers);
    headers.set("Cache-Control", "no-store");
    return new Response(page.body, { status: page.status, headers });
  },
  scheduled(controller, env, ctx) {
    // The playlist, then a few of its tracks that have no preview yet (worker/previews.js).
    if (controller.cron === PLAYLIST_CRON) { ctx.waitUntil(refresh(env).then(() => matchSome(env, fetch, 8))); return; }
    ctx.waitUntil(Promise.all([forget(env), tidy(env), sweep(env), sweepBuilds(env), sweepPictures(env), sweepBudget(env)]));
  }
};
