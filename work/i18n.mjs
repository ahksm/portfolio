import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message)); p.on("console",m=>{if(m.type()==="error"&&!m.text().includes("404"))errs.push(m.text());});
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(3500);
const en = await p.evaluate(()=>({ eyebrow: document.querySelector("#start-screen .eyebrow").textContent, hint: document.querySelector("#hint").textContent.trim().slice(0,30), lang: document.querySelector("#lang-button").textContent }));
await p.evaluate(()=>{ document.querySelector("#start-screen").hidden=true; const ls=document.querySelector("#loading-screen"); if(ls)ls.hidden=true; window.__voxel.setDay(true); window.__voxel.openHologram("about"); });
await p.evaluate(()=>{ const sp=window.__voxel.importedInfo().spawn; window.__voxel.camera.position.set(sp.x, sp.y, sp.z+0.4); window.__voxel.camera.lookAt(sp.x, sp.y-0.1, sp.z-3); window.__voxel.camera.updateProjectionMatrix(); });
await p.waitForTimeout(300); await p.screenshot({path:"work/qa/i18n-en.png"});
// switch language
await p.click("#lang-button");
await p.waitForTimeout(300);
const ru = await p.evaluate(()=>({ eyebrow: document.querySelector("#start-screen .eyebrow").textContent, lang: document.querySelector("#lang-button").textContent }));
await p.screenshot({path:"work/qa/i18n-ru.png"});
// projects overflow check (RU, longest) — open projects + page to anilay
await p.evaluate(()=>window.__voxel.openHologram("projects"));
await p.waitForTimeout(300); await p.screenshot({path:"work/qa/i18n-proj-ru.png"});
console.log(JSON.stringify({ errs, en, ru }, null, 2));
await b.close();
