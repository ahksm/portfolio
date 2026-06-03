import { iterChunks } from "./mca.mjs";
import { legacyToModern } from "./legacy-blocks.mjs";
const nib=(a,i)=>(i&1)?((a[i>>1]>>4)&0xf):(a[i>>1]&0xf);
const solid=new Set();
for(const nbt of iterChunks("C:/Users/user/Downloads/world-e901/world")){const L=nbt.Level||nbt;
 for(const sec of (L.Sections||[])){const B=sec.Blocks;if(!B)continue;const A=sec.Add,D=sec.Data,Y=sec.Y;
  for(let i=0;i<4096;i++){let id=B[i]&0xff;if(A)id|=nib(A,i)<<8;if(!id)continue;const m=legacyToModern(id,D?nib(D,i):0);if(m.skip)continue;
   const ly=(i>>8)&15,lz=(i>>4)&15,lx=i&15;solid.add((L.xPos*16+lx)+","+(Y*16+ly)+","+(L.zPos*16+lz));}}}
const S=(x,y,z)=>solid.has(x+","+y+","+z);
// scan a window around center, find tallest enclosed-ish air run per column
const cx=-73,cz=-14,R=16;
const rows=[];
for(let z=cz-R;z<=cz+R;z++){let row="";
 for(let x=cx-R;x<=cx+R;x++){
   // find best vertical air run that has solid floor just below it
   let best=0,bestY0=null;let run=0,start=null;
   for(let y=0;y<=102;y++){const air=!S(x,y,z);
     // count as "shaft air" if at least 3 of 4 neighbors solid
     const ns=(S(x+1,y,z)?1:0)+(S(x-1,y,z)?1:0)+(S(x,y,z+1)?1:0)+(S(x,y,z-1)?1:0);
     if(air&&ns>=3){if(start===null)start=y;run++;}else{if(run>best){best=run;bestY0=start;}run=0;start=null;}}
   if(run>best){best=run;bestY0=start;}
   row += best>=6 ? "#" : (best>=3?"+":(S(x,40,z)?".":" "));
 }
 rows.push(row);}
console.log("window x:"+(cx-R)+".."+(cx+R)+"  z:"+(cz-R)+".."+(cz+R)+"  ('#'=tall shaft, '+'=short, '.'=solid@y40)");
rows.forEach((r,i)=>console.log((cz-R+i)+"\t"+r));
