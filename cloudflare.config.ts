import { defineConfig } from "cf/config";

// Static site: `npm run deploy` builds dist/ and uploads it as Worker assets.
export default defineConfig({
  accountId: "ecd219dcb042fdbf18c6d7987c5e1768",
  worker: {
    name: "akasymov-portfolio",
    compatibilityDate: "2026-12-01",
    domains: ["akasymov.com", "www.akasymov.com"]
  }
});
