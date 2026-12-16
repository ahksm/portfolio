import { bindings, defineConfig } from "cf/config";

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
    env: { ASSETS: bindings.assets() }
  }
});
