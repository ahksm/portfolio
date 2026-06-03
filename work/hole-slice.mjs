import { iterChunks } from "./mca.mjs";
import { legacyToModern } from "./legacy-blocks.mjs";
const nib=(a,i)=>(i&1)?((a[i>>1]>>4)&0xf):(a[i>>1]&0xf);
const solid=new Set();
for(const nbt of iterChunks("C:/Users/user/Downloads/world-e901/world")){const L=nbt.Level||nbt;
 for(const sec of (L.Sections||[])){const B=sec.Blocks;if(!B)continue;const A=sec.Add,D=sec.Data,Y=sec.Y;
  for(let i=0;i<4096;i++){let id=B[i]&0xff;if(A)id|=nib(A,i)<<8;if(!id)continue;const m=legacyToModern(id,D?nib(D,i):0);if(m.skip)continue;
   const ly=(i>>8)&15,lz=(i>>4)&15,lx=i&15;solid.add((L.xPos*16+lx)+","+(Y*16+ly)+","+(L.zPos*16+lz));}}}
const S=(x,y,z)=>solid.has(x+","+y+","+z);
const cx=-72,cz=-11,R=9;
for(const y of [25,35,45]){
  console.log("\n=== y="+y+"  ('#'=solid, '.'=air)   x:"+(cx-R)+".."+(cx+R));
  for(let z=cz-R;z<=cz+R;z++){let row=(""+z).padStart(4)+" ";
    for(let x=cx-R;x<=cx+R;x++) row += S(x,y,z)?"#":".";
    console.log(row);}
}
