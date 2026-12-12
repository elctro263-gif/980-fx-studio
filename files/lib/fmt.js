// 980 FX Studio — DDS + ZIP writers — © 980
'use strict';
const { levelSize } = require('./ypt');

/** DDS file from a texture's raw mip data */
function dds(fmt, w, h, levels, data) {
  const H = Buffer.alloc(128); H.write('DDS ', 0, 'latin1');
  H.writeUInt32LE(124, 4); H.writeUInt32LE(0x1 | 0x2 | 0x4 | 0x1000 | 0x20000 | 0x80000, 8);
  H.writeUInt32LE(h, 12); H.writeUInt32LE(w, 16); H.writeUInt32LE(levelSize(fmt, w, h) || 0, 20); H.writeUInt32LE(levels, 28);
  H.writeUInt32LE(32, 76);
  let dx10 = null;
  if (fmt === 'DXT1' || fmt === 'DXT3' || fmt === 'DXT5' || fmt === 'ATI1' || fmt === 'ATI2') { H.writeUInt32LE(0x4, 80); H.write(fmt, 84, 'latin1'); }
  else if (fmt === 'BC7 ') { H.writeUInt32LE(0x4, 80); H.write('DX10', 84, 'latin1'); dx10 = Buffer.alloc(20); dx10.writeUInt32LE(98, 0); dx10.writeUInt32LE(3, 4); dx10.writeUInt32LE(1, 12); }
  else if (fmt === 'D3D21' || fmt === 'D3D22' || fmt === 'D3D20') { H.writeUInt32LE(0x41, 80); H.writeUInt32LE(32, 88); H.writeUInt32LE(0xff0000, 92); H.writeUInt32LE(0xff00, 96); H.writeUInt32LE(0xff, 100); H.writeUInt32LE(0xff000000, 104); }
  else if (fmt === 'D3D50') { H.writeUInt32LE(0x20000, 80); H.writeUInt32LE(8, 88); H.writeUInt32LE(0xff, 92); }
  else if (fmt === 'D3D28') { H.writeUInt32LE(0x2, 80); H.writeUInt32LE(8, 88); H.writeUInt32LE(0xff, 104); }
  H.writeUInt32LE(0x1000 | 0x400000 | 0x8, 108);
  return Buffer.concat(dx10 ? [H, dx10, data] : [H, data]);
}

const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
function crc32(b) { let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }
/** store-only zip: files [{name, data}] */
function zip(files) {
  const parts = [], cen = []; let off = 0;
  for (const f of files) {
    const name = Buffer.from(f.name.replace(/\\/g, '/'), 'utf8'); const d = Buffer.from(f.data); const crc = crc32(d);
    const L = Buffer.alloc(30); L.writeUInt32LE(0x04034b50, 0); L.writeUInt16LE(20, 4); L.writeUInt16LE(0x800, 6); L.writeUInt32LE(crc, 14); L.writeUInt32LE(d.length, 18); L.writeUInt32LE(d.length, 22); L.writeUInt16LE(name.length, 26);
    parts.push(L, name, d);
    const C = Buffer.alloc(46); C.writeUInt32LE(0x02014b50, 0); C.writeUInt16LE(20, 4); C.writeUInt16LE(20, 6); C.writeUInt16LE(0x800, 8); C.writeUInt32LE(crc, 16); C.writeUInt32LE(d.length, 20); C.writeUInt32LE(d.length, 24); C.writeUInt16LE(name.length, 28); C.writeUInt32LE(off, 42);
    cen.push(C, name); off += 30 + name.length + d.length;
  }
  const cb = Buffer.concat(cen); const E = Buffer.alloc(22); E.writeUInt32LE(0x06054b50, 0); E.writeUInt16LE(files.length, 8); E.writeUInt16LE(files.length, 10); E.writeUInt32LE(cb.length, 12); E.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cb, E]);
}
/** read a zip: [{ name, data }] (stored / deflate) */
function unzip(buf) {
  const zlib = require('zlib'); let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--; if (e < 0) throw new Error('Not a zip file');
  const n = buf.readUInt16LE(e + 10); let o = buf.readUInt32LE(e + 16); const out = [];
  for (let i = 0; i < n; i++) {
    const method = buf.readUInt16LE(o + 10), cs = buf.readUInt32LE(o + 20), nl = buf.readUInt16LE(o + 28), xl = buf.readUInt16LE(o + 30), cl = buf.readUInt16LE(o + 32), lo = buf.readUInt32LE(o + 42);
    const name = buf.toString('utf8', o + 46, o + 46 + nl); o += 46 + nl + xl + cl;
    if (name.endsWith('/')) continue;
    const ds = lo + 30 + buf.readUInt16LE(lo + 26) + buf.readUInt16LE(lo + 28); const raw = buf.subarray(ds, ds + cs);
    out.push({ name, get data() { return method === 8 ? zlib.inflateRawSync(raw) : method === 0 ? raw : null; } });
  }
  return out;
}
module.exports = { dds, zip, unzip, crc32 };
