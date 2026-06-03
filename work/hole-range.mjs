import { iterChunks } from "./mca.mjs";
import { legacyToModern } from "./legacy-blocks.mjs";
const nib=(a,i)=>(i&1)?((a[i>>1]>>4)&0xf):(a[i>>1]&0xf);
const solid=new Set();
for(const nbt of iterChunks("C:/Users/user/Downloads/world-e901/world")){const L=nbt.Level||nbt;
 for(const sec of (L.Sections||[])){const B=sec.Blocks;if(!B)continue;const A=sec.Add,D=sec.Data,Y=sec.Y;
  for(let i=0;i<4096;i++){let id=B[i]&0xff;if(A)id|=nib(A,i)<<8;if(!id)continue;const m=legacyToModern(id,D?nib(D,i):0);if(m.skip)continue;
   const ly=(i>>8)&15,lz=(i>>4)&15,lx=i&15;solid.add((L.xPos*16+lx)+","+(Y*16+ly)+","+(L.zPos*16+lz));}}}
const S=(x,y,z)=>solid.has(x+","+y+","+z);
// For the central region, report each column's lowest solid floor and the air run above it within the well.
const cx=-72,cz=-10,R=5;
console.log("col(x,z): floorY (top of solid below well) .. ceilY (first solid above), runHeight");
for(let z=cz-R;z<=cz+R;z++){for(let x=cx-R;x<=cx+R;x++){
  // find a vertical air gap that is enclosed-ish (>=2 horiz neighbors solid), report bottom & top
  let runs=[];let start=null;
  for(let y=0;y<=80;y++){const air=!S(x,y,z);const ns=(S(x+1,y,z)?1:0)+(S(x-1,y,z)?1:0)+(S(x,y,z+1)?1:0)+(S(x,y,z-1)?1:0);
    if(air&&ns>=2){if(start===null)start=y;}else{if(start!==null&&y-start>=3)runs.push([start,y-1]);start=null;}}
  if(runs.length){const r=runs.sort((a,b)=>(b[1]-b[0])-(a[1]-a[0]))[0];console.log(`(${x},${z}) y ${r[0]}..${r[1]} h=${r[1]-r[0]+1} floorBelow=${S(x,r[0]-1,z)}`);}
}}
