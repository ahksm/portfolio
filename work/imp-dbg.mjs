import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 800, height: 600 } });
const logs=[]; p.on("console",m=>logs.push(m.type()+": "+m.text())); p.on("pageerror",e=>logs.push("ERR "+e.message));
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(3500);
const r = await p.evaluate(()=>{
  const v=window.__voxel;
  let inst=0, mesh=0, planes=0, bigMesh=[];
  v.scene.traverse(o=>{ if(o.isInstancedMesh)inst++; else if(o.isMesh){ if(o.geometry.type==="PlaneGeometry")planes++; else { mesh++; const c=o.geometry.attributes?.position?.count||0; if(c>40){o.geometry.computeBoundingBox();const bb=o.geometry.boundingBox; bigMesh.push({verts:c, map: o.material&&o.material.map? (o.material.map.image? o.material.map.image.width+"x"+o.material.map.image.height : "no-img"):"no-map", min:[bb.min.x|0,bb.min.y|0,bb.min.z|0],max:[bb.max.x|0,bb.max.y|0,bb.max.z|0], vcol:!!o.material.vertexColors, trans:!!o.material.transparent}); } } } });
  return { inst, mesh, planes, bigMesh: bigMesh.slice(0,8) };
});
console.log(JSON.stringify({build: logs.filter(l=>l.includes("voxel")||l.includes("well")||l.includes("ERR")), scene:r},null,2));
await b.close();
