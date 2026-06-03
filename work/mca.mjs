// Minimal Anvil (.mca) region reader + NBT parser (Java Edition, MC 1.18+ chunk
// format). Pure Node, uses built-in zlib. Exports readRegionBlocks().
import { readFileSync, readdirSync } from "node:fs";
import { inflateSync, gunzipSync } from "node:zlib";

// ---------- NBT parser ----------
class Reader {
  constructor(buf) { this.b = buf; this.o = 0; }
  u8() { return this.b.readUInt8(this.o++); }
  i8() { const v = this.b.readInt8(this.o); this.o += 1; return v; }
  i16() { const v = this.b.readInt16BE(this.o); this.o += 2; return v; }
  i32() { const v = this.b.readInt32BE(this.o); this.o += 4; return v; }
  i64() { const v = this.b.readBigInt64BE(this.o); this.o += 8; return v; }
  f32() { const v = this.b.readFloatBE(this.o); this.o += 4; return v; }
  f64() { const v = this.b.readDoubleBE(this.o); this.o += 8; return v; }
  str() { const len = this.b.readUInt16BE(this.o); this.o += 2; const s = this.b.toString("utf8", this.o, this.o + len); this.o += len; return s; }
}

function readPayload(r, type) {
  switch (type) {
    case 1: return r.i8();
    case 2: return r.i16();
    case 3: return r.i32();
    case 4: return r.i64();
    case 5: return r.f32();
    case 6: return r.f64();
    case 7: { const n = r.i32(); const a = new Int8Array(n); for (let i = 0; i < n; i++) a[i] = r.i8(); return a; }
    case 8: return r.str();
    case 9: { const et = r.u8(); const n = r.i32(); const a = []; for (let i = 0; i < n; i++) a.push(readPayload(r, et)); return a; }
    case 10: { const o = {}; for (;;) { const t = r.u8(); if (t === 0) break; const name = r.str(); o[name] = readPayload(r, t); } return o; }
    case 11: { const n = r.i32(); const a = new Int32Array(n); for (let i = 0; i < n; i++) a[i] = r.i32(); return a; }
    case 12: { const n = r.i32(); const a = new BigInt64Array(n); for (let i = 0; i < n; i++) a[i] = r.i64(); return a; }
    default: throw new Error("unknown NBT tag " + type);
  }
}

export function parseNBT(buf) {
  const r = new Reader(buf);
  const type = r.u8();
  if (type !== 10) throw new Error("root not compound");
  r.str(); // root name (usually empty in 1.18+)
  return readPayload(r, 10);
}

// ---------- Region reader ----------
function decompressChunk(buf) {
  const comp = buf[0];
  const data = buf.subarray(1);
  if (comp === 1) return gunzipSync(data);
  if (comp === 2) return inflateSync(data);
  if (comp === 3) return Buffer.from(data);
  throw new Error("unsupported compression " + comp);
}

// Iterate every stored chunk's parsed NBT across a world's region files.
export function* iterChunks(worldDir) {
  let files;
  try { files = readdirSync(`${worldDir}/region`).filter((f) => f.endsWith(".mca")); }
  catch { return; }
  for (const f of files) {
    let region;
    try { region = readFileSync(`${worldDir}/region/${f}`); } catch { continue; }
    for (let li = 0; li < 1024; li++) {
      const off = li * 4;
      const sector = (region[off] << 16) | (region[off + 1] << 8) | region[off + 2];
      const count = region[off + 3];
      if (sector === 0 || count === 0) continue;
      const start = sector * 4096;
      const len = region.readUInt32BE(start);
      try { yield parseNBT(decompressChunk(region.subarray(start + 4, start + 4 + len))); }
      catch { /* skip bad chunk */ }
    }
  }
}

// Read every block (skipping air) in [bounds] from a world's region files.
// bounds = {minX,minY,minZ,maxX,maxY,maxZ}. Returns {palette:[name], props:[obj|null], blocks:[[x,y,z,idx]]}.
export function readRegionBlocks(worldDir, bounds, opts = {}) {
  const skip = new Set(opts.skip || ["minecraft:air", "minecraft:cave_air", "minecraft:void_air"]);
  const palette = [];
  const props = [];
  const paletteIndex = new Map(); // key -> index
  const blocks = [];

  const rMinX = Math.floor(bounds.minX / 512), rMaxX = Math.floor(bounds.maxX / 512);
  const rMinZ = Math.floor(bounds.minZ / 512), rMaxZ = Math.floor(bounds.maxZ / 512);

  for (let rx = rMinX; rx <= rMaxX; rx++) {
    for (let rz = rMinZ; rz <= rMaxZ; rz++) {
      const file = `${worldDir}/region/r.${rx}.${rz}.mca`;
      let region;
      try { region = readFileSync(file); } catch { continue; }
      for (let li = 0; li < 1024; li++) {
        const off = li * 4;
        const sector = (region[off] << 16) | (region[off + 1] << 8) | region[off + 2];
        const count = region[off + 3];
        if (sector === 0 || count === 0) continue;
        const start = sector * 4096;
        const len = region.readUInt32BE(start);
        const chunkBuf = region.subarray(start + 4, start + 4 + len);
        let nbt;
        try { nbt = parseNBT(decompressChunk(chunkBuf)); } catch { continue; }
        const cx = nbt.xPos, cz = nbt.zPos;
        if (cx === undefined) continue;
        const baseX = cx * 16, baseZ = cz * 16;
        // quick reject chunk outside bounds
        if (baseX + 15 < bounds.minX || baseX > bounds.maxX || baseZ + 15 < bounds.minZ || baseZ > bounds.maxZ) continue;
        const sections = nbt.sections || [];
        for (const sec of sections) {
          const bs = sec.block_states;
          if (!bs || !bs.palette) continue;
          const secY = sec.Y;
          const pal = bs.palette;
          if (pal.length === 1 && skip.has(pal[0].Name)) continue;
          const data = bs.data;
          const bits = Math.max(4, 32 - Math.clz32(pal.length - 1 || 1));
          const perLong = Math.floor(64 / bits);
          const mask = (1n << BigInt(bits)) - 1n;
          for (let i = 0; i < 4096; i++) {
            let pidx = 0;
            if (data) {
              const longIdx = Math.floor(i / perLong);
              const within = i % perLong;
              const val = (data[longIdx] >> BigInt(within * bits)) & mask;
              pidx = Number(val);
            }
            const entry = pal[pidx];
            if (!entry || skip.has(entry.Name)) continue;
            const ly = (i >> 8) & 15, lz = (i >> 4) & 15, lx = i & 15;
            const x = baseX + lx, y = secY * 16 + ly, z = baseZ + lz;
            if (x < bounds.minX || x > bounds.maxX || y < bounds.minY || y > bounds.maxY || z < bounds.minZ || z > bounds.maxZ) continue;
            // intern palette by name+props
            const key = entry.Name + (entry.Properties ? JSON.stringify(entry.Properties) : "");
            let gi = paletteIndex.get(key);
            if (gi === undefined) {
              gi = palette.length;
              paletteIndex.set(key, gi);
              palette.push(entry.Name);
              props.push(entry.Properties || null);
            }
            blocks.push([x, y, z, gi]);
          }
        }
      }
    }
  }
  return { palette, props, blocks };
}
