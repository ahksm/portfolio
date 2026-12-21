// Asks the real models what the villagers would say and do, without the site: node work/ask-villager.mjs [qwen|gemma] < questions
// One question a line: who|language|text. Costs a little of the day's free share.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { conversation, reply } from "../worker/talk.js";
import { written } from "../worker/deeds.js";

const only = process.argv[2];
const env = { AI: { async run(model, body) {
  if (only && !model.includes(only)) throw new Error("not asked");
  const out = JSON.parse(execFileSync("cf", ["ai", "run", model, "--body", JSON.stringify(body)], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
  return out.result ?? out;
} } };
for (const row of readFileSync(0, "utf8").split("\n").filter(Boolean)) {
  const [who, lang, text] = row.split("|");
  const said = await reply(env, conversation({ who, lang, messages: [{ me: true, text }], now: ["day", "snow", "home"] }), { patience: 60000, limit: 60000 }).catch((error) => ({ line: `! ${error.errors?.map((e) => e.message).join("; ") ?? error.message}`, deeds: [] }));
  console.log(`${who} < ${text}\n   > ${said.line}${written(said.deeds)}`);
}
