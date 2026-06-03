// Scope a pre-1.13 (numeric ID + metadata) world: block-ID histogram, tile
// entity types, banner designs, and whether modded (ID > 255) blocks are used.
import { iterChunks } from "./mca.mjs";

const world = process.argv[2] || "C:/Users/user/Downloads/world-e901/world";
const nib = (arr, i) => (i & 1) ? ((arr[i >> 1] >> 4) & 0xf) : (arr[i >> 1] & 0xf);

const idCount = new Map();      // (id<<4|meta) -> count
const baseIdCount = new Map();  // id -> count
const teTypes = new Map();
const banners = [];
let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
let maxId = 0, chunks = 0, total = 0;

for (const nbt of iterChunks(world)) {
  const L = nbt.Level || nbt;
  chunks++;
  const cx = L.xPos, cz = L.zPos;
  for (const sec of (L.Sections || [])) {
    const Blocks = sec.Blocks; if (!Blocks) continue;
    const Add = sec.Add, Data = sec.Data, secY = sec.Y;
    for (let i = 0; i < 4096; i++) {
      let id = Blocks[i] & 0xff;
      if (Add) id |= nib(Add, i) << 8;
      if (id === 0) continue;
      total++;
      const meta = Data ? nib(Data, i) : 0;
      if (id > maxId) maxId = id;
      baseIdCount.set(id, (baseIdCount.get(id) || 0) + 1);
      const k = (id << 4) | meta;
      idCount.set(k, (idCount.get(k) || 0) + 1);
      const ly = (i >> 8) & 15, lz = (i >> 4) & 15, lx = i & 15;
      const x = cx * 16 + lx, y = secY * 16 + ly, z = cz * 16 + lz;
      lo = [Math.min(lo[0], x), Math.min(lo[1], y), Math.min(lo[2], z)];
      hi = [Math.max(hi[0], x), Math.max(hi[1], y), Math.max(hi[2], z)];
    }
  }
  for (const te of (L.TileEntities || [])) {
    const id = te.id || "?";
    teTypes.set(id, (teTypes.get(id) || 0) + 1);
    if (String(id).toLowerCase().includes("banner")) {
      banners.push({ x: te.x, y: te.y, z: te.z, Base: te.Base, Patterns: te.Patterns });
    }
  }
}

const topBase = [...baseIdCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30);
console.log(JSON.stringify({
  chunks, total, maxBlockId: maxId, modded: maxId > 255,
  extent: { lo, hi },
  distinctIdMeta: idCount.size,
  topBaseIds: topBase,
  tileEntityTypes: [...teTypes.entries()].sort((a, b) => b[1] - a[1]),
  bannerCount: banners.length,
  sampleBanners: banners.slice(0, 6)
}, null, 2));
