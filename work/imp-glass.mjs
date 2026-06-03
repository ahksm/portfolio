import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message));
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(3000);
const info = await p.evaluate(()=>{
  const v=window.__voxel; v.setDay(true);
  const s=document.querySelector("#start-screen"); if(s)s.hidden=true; const ls=document.querySelector("#loading-screen"); if(ls)ls.hidden=true;
  v.camera.far=900; v.camera.updateProjectionMatrix();
  // find big glass-like meshes: non-instanced Mesh with many verts + transparent material with a canvas map
  const out=[];
  v.scene.traverse(o=>{ if(o.isMesh && !o.isInstancedMesh && o.geometry.attributes && o.geometry.attributes.position && o.geometry.attributes.position.count>40){ const m=o.material; if(m&&m.transparent&&m.map&&m.map.image&&m.map.image.width===64&&m.map.image.height===64){ o.geometry.computeBoundingBox(); const bb=o.geometry.boundingBox; out.push({min:[bb.min.x.toFixed(1),bb.min.y.toFixed(1),bb.min.z.toFixed(1)],max:[bb.max.x.toFixed(1),bb.max.y.toFixed(1),bb.max.z.toFixed(1)],verts:o.geometry.attributes.position.count}); } } });
  return out;
});
console.log(JSON.stringify({errs, glassMeshes:info},null,2));
async function shot(name,cam,look){await p.evaluate(([cam,look])=>{const v=window.__voxel;v.camera.position.set(...cam);v.camera.lookAt(...look);v.camera.updateProjectionMatrix();},[cam,look]);await p.waitForTimeout(200);await p.screenshot({path:`work/qa/${name}.png`});}
// aim using discovered bbox center if available
if(info.length){const g=info.sort((a,b)=>b.verts-a.verts)[0];const cxm=(+g.min[0]+ +g.max[0])/2,cym=(+g.min[1]+ +g.max[1])/2,czm=(+g.min[2]+ +g.max[2])/2;
  await shot("imp-glassA",[cxm, +g.max[1]+6, czm+0.2],[cxm,cym,czm]); // from just above looking down
  await shot("imp-glassB",[cxm, cym, czm],[cxm+0.3,cym-3,czm]); // inside looking down a layer
}
console.log("done");
await b.close();
