// 980 FX Studio — RPF7 (OPEN) reader / writer — © 980
'use strict';
const zlib = require('zlib');

const OPEN = 0x4e45504f;

// ---------- reader (OPEN / unencrypted only) ----------
function readRpf(buf, base = 0, prefix = '', out = []) {
  if (buf.toString('latin1', base, base + 4) !== 'RPF7') {
    // magic is stored little-endian as "7FPR"
    if (buf.readUInt32LE(base) !== 0x52504637) throw new Error('ليس ملف RPF');
  }
  const count = buf.readUInt32LE(base + 4), nlen = buf.readUInt32LE(base + 8), enc = buf.readUInt32LE(base + 12);
  if (enc !== OPEN && enc !== 0) throw new Error('ملف RPF مشفّر — افتحه بـ OpenIV واحفظه أو طلّع الملف اللي داخله');
  const eBase = base + 16, nBase = eBase + count * 16;
  const name = (o) => { const e = buf.indexOf(0, nBase + o); return buf.toString('latin1', nBase + o, e); };
  const E = [];
  for (let i = 0; i < count; i++) {
    const p = eBase + i * 16;
    if (buf.readUInt32LE(p + 4) === 0x7fffff00) {
      E.push({ dir: true, name: name(buf.readUInt32LE(p)), start: buf.readUInt32LE(p + 8), count: buf.readUInt32LE(p + 12) });
    } else {
      const no = buf.readUInt16LE(p);
      const cs = buf[p + 2] | (buf[p + 3] << 8) | (buf[p + 4] << 16);
      let off = buf[p + 5] | (buf[p + 6] << 8) | (buf[p + 7] << 16);
      const res = !!(off & 0x800000); off &= 0x7fffff;
      E.push({ dir: false, name: name(no), off: off * 512, cs, a: buf.readUInt32LE(p + 8), b: buf.readUInt32LE(p + 12), res });
    }
  }
  const walk = (i, path) => {
    const e = E[i];
    if (e.dir) { for (let j = e.start; j < e.start + e.count; j++) walk(j, path ? path + '/' + E[j].name : E[j].name); return; }
    const abs = base + e.off;
    if (!e.res && e.name.toLowerCase().endsWith('.rpf')) { readRpf(buf, abs, prefix + path + '!/', out); return; }
    let data;
    if (e.res) {
      let size = e.cs;
      if (size === 0xffffff) { // real size is in the RSC7 header area
        const h = buf.subarray(abs, abs + 16);
        size = (h[7] << 0) | (h[14] << 8) | (h[5] << 16) | (h[2] << 24);
      }
      data = buf.subarray(abs, abs + size);
    } else if (e.cs && e.cs !== e.a) {
      data = zlib.inflateRawSync(buf.subarray(abs, abs + e.cs));
    } else data = buf.subarray(abs, abs + (e.cs || e.a));
    out.push({ path: prefix + path, name: e.name, data, resource: e.res, sysFlags: e.a, gfxFlags: e.b });
  };
  walk(0, '');
  return out;
}

// ---------- writer ----------
// node = { name, children: [...] } for folders, { name, data: Buffer, resource?: {sysFlags,gfxFlags} } for files
// a nested rpf is just a file whose data is another built rpf
function buildRpf(rootName, children) {
  const entries = []; const names = []; const nameOff = new Map();
  const addName = (n) => { if (!nameOff.has(n)) { const o = names.reduce((a, s) => a + Buffer.byteLength(s, 'latin1') + 1, 0); nameOff.set(n, o); names.push(n); } return nameOff.get(n); };
  addName(rootName);
  // breadth-first like CodeWalker: a directory's children are contiguous
  const root = { name: rootName, children };
  const queue = [root]; entries.push({ node: root });
  while (queue.length) {
    const d = queue.shift(); const ent = entries.find((e) => e.node === d);
    const kids = [...d.children].sort((a, b) => (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : a.name.toLowerCase() > b.name.toLowerCase() ? 1 : 0));
    ent.start = entries.length; ent.count = kids.length;
    for (const k of kids) { entries.push({ node: k }); if (k.children) queue.push(k); }
  }
  entries.forEach((e) => addName(e.node.name));
  let namesBuf = Buffer.concat(names.map((n) => Buffer.from(n + '\0', 'latin1')));
  const nlen = (namesBuf.length + 15) & ~15; namesBuf = Buffer.concat([namesBuf, Buffer.alloc(nlen - namesBuf.length)]);
  const headerLen = 16 + entries.length * 16 + nlen;
  let pos = Math.ceil(headerLen / 512) * 512;
  const blobs = [];
  for (const e of entries) {
    if (e.node.children) continue;
    e.off = pos; blobs.push({ pos, data: e.node.data }); pos += Math.ceil(e.node.data.length / 512) * 512;
  }
  if (pos / 512 > 0x7fffff) throw new Error('RPF too big');
  const out = Buffer.alloc(pos);
  out.writeUInt32LE(0x52504637, 0); out.writeUInt32LE(entries.length, 4); out.writeUInt32LE(nlen, 8); out.writeUInt32LE(OPEN, 12);
  entries.forEach((e, i) => {
    const p = 16 + i * 16; const n = e.node;
    if (n.children) {
      out.writeUInt32LE(nameOff.get(n.name), p); out.writeUInt32LE(0x7fffff00, p + 4); out.writeUInt32LE(e.start, p + 8); out.writeUInt32LE(e.count, p + 12);
    } else {
      out.writeUInt16LE(nameOff.get(n.name), p);
      const block = e.off / 512;
      if (n.resource) {
        const size = n.data.length;
        const cs = size >= 0xffffff ? 0xffffff : size;
        out[p + 2] = cs & 255; out[p + 3] = (cs >> 8) & 255; out[p + 4] = (cs >> 16) & 255;
        out[p + 5] = block & 255; out[p + 6] = (block >> 8) & 255; out[p + 7] = ((block >> 16) & 0x7f) | 0x80;
        out.writeUInt32LE(n.resource.sysFlags >>> 0, p + 8); out.writeUInt32LE(n.resource.gfxFlags >>> 0, p + 12);
      } else {
        // stored uncompressed: compressed-size field 0
        out[p + 5] = block & 255; out[p + 6] = (block >> 8) & 255; out[p + 7] = (block >> 16) & 0x7f;
        out.writeUInt32LE(n.data.length, p + 8); out.writeUInt32LE(0, p + 12);
      }
    }
  });
  namesBuf.copy(out, 16 + entries.length * 16);
  for (const b of blobs) b.data.copy(out, b.pos);
  return out;
}

module.exports = { readRpf, buildRpf };
