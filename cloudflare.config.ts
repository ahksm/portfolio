import { bindings, defineConfig, exports, triggers } from "cf/config";

// Static files plus a small Worker. `npm run build` writes both to .cloudflare/output/,
// `npm run deploy` uploads them.
export default defineConfig({
  accountId: "ecd219dcb042fdbf18c6d7987c5e1768",
  worker: {
    name: "akasymov-portfolio",
    compatibilityDate: "2026-12-01",
    // Without this flag a browser opening /api/github gets the 404 page.
    compatibilityFlags: ["assets_navigation_has_no_effect"],
    entrypoint: "./worker/index.js",
    domains: ["akasymov.com", "www.akasymov.com"],
    // Files first: the Worker runs only for addresses that have no file.
    assets: { htmlHandling: "auto-trailing-slash", notFoundHandling: "404-page" },
    env: {
      ASSETS: bindings.assets(),
      AI: bindings.ai(), // the residents answer (worker/talk.js)
      DB: bindings.d1({ name: "akasymov-portfolio", id: "6fc4c673-a4e5-4e35-b23c-a95b011b6ca3" }), // visits and talks (worker/visits.js)
      TALK_LIMIT: bindings.rateLimit({ namespace: "7001", simple: { limit: 10, period: 60 } }), // from one address
      VISIT_LIMIT: bindings.rateLimit({ namespace: "7002", simple: { limit: 20, period: 60 } }),
      PLAYER_LIMIT: bindings.rateLimit({ namespace: "7003", simple: { limit: 40, period: 60 } }), // names and results
      NICK_LIMIT: bindings.rateLimit({ namespace: "7020", simple: { limit: 8, period: 60 } }), // new names asked about to the AI (worker/players.js)
      BUILD_LIMIT: bindings.rateLimit({ namespace: "7010", simple: { limit: 6, period: 60 } }), // plans of the AI builder (worker/builds.js)
      SPEAK_LIMIT: bindings.rateLimit({ namespace: "7030", simple: { limit: 12, period: 60 } }), // new lines for the allay's voice (worker/speak.js)
      PICTURE_LIMIT: bindings.rateLimit({ namespace: "7040", simple: { limit: 3, period: 60 } }), // pictures asked for in the Montix house (worker/pictures.js)
      IMAGES: bindings.images(), // makes the pictures of worker/pictures.js smaller; the free plan transforms 5,000 a month and never bills
      ADMIN_LIMIT: bindings.rateLimit({ namespace: "7050", simple: { limit: 3, period: 60 } }), // "send me a link" on /admin (worker/panel.js)
      ROOM_LIMIT: bindings.rateLimit({ namespace: "7060", simple: { limit: 12, period: 60 } }) // sockets to the island's room from one address (worker/room.js)
    },
    exports: {
      OwnModel: exports.durableObject({ storage: "sqlite" }), // the line to a model of akasymov's own (worker/own.js)
      Room: exports.durableObject({ storage: "sqlite" }) // the visitors on the island at the same time (worker/room.js); ROOM=off in the variables turns it off
    },
    triggers: [triggers.scheduled({ schedule: "17 3 * * *" }), triggers.scheduled({ schedule: "*/20 * * * *" })] // old rows go; the playlist (worker/playlist.js)
  }
});
