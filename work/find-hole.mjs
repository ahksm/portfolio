import { iterChunks } from "./mca.mjs";
import { legacyToModern } from "./legacy-blocks.mjs";
const nib = (a,i)=> (i&1)?((a[i>>1]>>4)&0xf):(a[i>>1]&0xf);
const solid = new Set();
let lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
for (const nbt of iterChunks("C:/Users/user/Downloads/world-e901/world")){
  const L=nbt.Level||nbt;
  for(const sec of (L.Sections||[])){const B=sec.Blocks;if(!B)continue;const A=sec.Add,D=sec.Data,Y=sec.Y;
    for(let i=0;i<4096;i++){let id=B[i]&0xff;if(A)id|=nib(A,i)<<8;if(!id)continue;const m=legacyToModern(id,D?nib(D,i):0);if(m.skip)continue;
      const ly=(i>>8)&15,lz=(i>>4)&15,lx=i&15;const x=L.xPos*16+lx,y=Y*16+ly,z=L.zPos*16+lz;
      solid.add(x+","+y+","+z); lo=[Math.min(lo[0],x),Math.min(lo[1],y),Math.min(lo[2],z)];hi=[Math.max(hi[0],x),Math.max(hi[1],y),Math.max(hi[2],z)];}}
}
const center=[Math.round((lo[0]+hi[0])/2),Math.round((lo[2]+hi[2])/2)];
const S=(x,y,z)=>solid.has(x+","+y+","+z);
// find enclosed vertical air shafts near center: air column with N/E/S/W solid for a tall run
const cands=[];
for(let x=lo[0];x<=hi[0];x++)for(let z=lo[2];z<=hi[2];z++){
  let run=0,start=null;
  for(let y=lo[1];y<=hi[1];y++){
    const air=!S(x,y,z);
    const enclosed=air && S(x+1,y,z)&&S(x-1,y,z)&&S(x,y,z+1)&&S(x,y,z-1);
    if(enclosed){ if(start===null)start=y; run++; }
    else { if(run>=4){ const dc=Math.abs(x-center[0])+Math.abs(z-center[1]); cands.push({x,z,y0:start,y1:start+run-1,run,distCenter:dc}); } run=0;start=null; }
  }
  if(run>=4){const dc=Math.abs(x-center[0])+Math.abs(z-center[1]);cands.push({x,z,y0:start,y1:start+run-1,run,distCenter:dc});}
}
cands.sort((a,b)=>a.distCenter-b.distCenter);
console.log("bounds",lo,hi,"center(x,z)",center);
console.log("top enclosed shafts (nearest center):");
console.log(JSON.stringify(cands.slice(0,18),null,1));
