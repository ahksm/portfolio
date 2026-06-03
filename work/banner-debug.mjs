import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message));
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(3000);
const r = await p.evaluate(()=>{
  const v=window.__voxel; const planes=[];
  v.scene.traverse(o=>{ if(o.isMesh && o.geometry && o.geometry.type==="PlaneGeometry"){ const m=o.material; planes.push({pos:[o.position.x.toFixed(1),o.position.y.toFixed(1),o.position.z.toFixed(1)], ry:(o.rotation.y).toFixed(2), hasMap:!!(m&&m.map), vis:o.visible}); } });
  // sample one banner texture's pixels: draw to canvas and count opaque + average color
  let texInfo=null;
  const first=planes[0];
  return { count:planes.length, sample:planes.slice(0,4), texInfo };
});
// Also: composite a banner texture in-page and read alpha/colors
const tex = await p.evaluate(async ()=>{
  const base = "./assets/minecraft/textures/entity/banner";
  function load(src){return new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=src;});}
  const bb = await load("./assets/minecraft/textures/entity/banner_base.png").catch(()=>null);
  const bo = await load(base+"/border.png").catch(()=>null);
  const sc = await load(base+"/straight_cross.png").catch(()=>null);
  const info={};
  if(bb){info.baseSize=[bb.width,bb.height];}
  if(bo){info.borderSize=[bo.width,bo.height];}
  if(sc){info.crossSize=[sc.width,sc.height];}
  // sample base front region (1,1,20,40) alpha coverage
  if(bb){const c=document.createElement("canvas");c.width=bb.width;c.height=bb.height;const x=c.getContext("2d");x.drawImage(bb,0,0);const d=x.getImageData(1,1,20,40).data;let opaque=0,sumR=0;for(let i=0;i<d.length;i+=4){if(d[i+3]>10){opaque++;sumR+=d[i];}}info.baseFrontOpaquePx=opaque; info.baseFrontAvgR=opaque?Math.round(sumR/opaque):0;}
  return info;
});
console.log(JSON.stringify({errs, planes:r, tex},null,2));
await b.close();
