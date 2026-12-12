// 980 FX Studio — RPF7 archive as an editable tree (nested rpfs kept as trees) — © 980
'use strict';
const zlib = require('zlib');
const { buildRpf } = require('./rpf');

const OPEN = 0x4e45504f;
const ENC = { 0x4e45504f: 'OPEN', 0: 'NONE', 0x0ffffff9: 'AES', 0x0fefffff: 'NG' };

function isRpf(buf) { return buf && buf.length >= 16 && buf.readUInt32LE(0) === 0x52504637; }

/** parse an RPF7 buffer into { name, dir:true, children } ; files: { name, data, resource, sysFlags, gfxFlags, size, rpf? } */
function readTree(buf, name = '') {
  if (!isRpf(buf)) throw new Error('Not an RPF7 archive');
  const count = buf.readUInt32LE(4), enc = buf.readUInt32LE(12);
  const root = { name, dir: true, children: [], enc: ENC[enc] || 'ENCRYPTED' };
  if (enc !== OPEN && enc !== 0) { root.encrypted = true; return root; }
  const eBase = 16, nBase = eBase + count * 16;
  const nm = (o) => { const e = buf.indexOf(0, nBase + o); return buf.toString('latin1', nBase + o, e); };
  const E = [];
  for (let i = 0; i < count; i++) {
    const p = eBase + i * 16;
    if (buf.readUInt32LE(p + 4) === 0x7fffff00) E.push({ dir: true, name: nm(buf.readUInt32LE(p)), start: buf.readUInt32LE(p + 8), count: buf.readUInt32LE(p + 12) });
    else {
      const no = buf.readUInt16LE(p); const cs = buf[p + 2] | (buf[p + 3] << 8) | (buf[p + 4] << 16);
      let off = buf[p + 5] | (buf[p + 6] << 8) | (buf[p + 7] << 16); const res = !!(off & 0x800000); off &= 0x7fffff;
      E.push({ dir: false, name: nm(no), off: off * 512, cs, a: buf.readUInt32LE(p + 8), b: buf.readUInt32LE(p + 12), res });
    }
  }
  const make = (i) => {
    const e = E[i];
    if (e.dir) { const d = { name: e.name, dir: true, children: [] }; for (let j = e.start; j < e.start + e.count; j++) d.children.push(make(j)); return d; }
    let data;
    if (e.res) {
      let size = e.cs;
      if (size === 0xffffff) { const h = buf.subarray(e.off, e.off + 16); size = h[7] | (h[14] << 8) | (h[5] << 16) | (h[2] << 24); }
      data = buf.subarray(e.off, e.off + size);
    } else if (e.cs && e.cs !== e.a) data = zlib.inflateRawSync(buf.subarray(e.off, e.off + e.cs));
    else data = buf.subarray(e.off, e.off + (e.cs || e.a));
    const f = { name: e.name, dir: false, data, resource: e.res, sysFlags: e.a >>> 0, gfxFlags: e.b >>> 0, size: data.length };
    if (!e.res && e.name.toLowerCase().endsWith('.rpf') && isRpf(data)) { try { f.rpf = readTree(data, e.name); } catch (err) { f.bad = err.message; } }
    return f;
  };
  const top = make(0); root.children = top.children; return root;
}

/** find node by path "a/b/c.rpf/x/y.ypt" (nested rpfs are entered by name) */
function find(root, p) {
  const parts = p.split('/').filter(Boolean); let cur = root; const chain = [root];
  for (const part of parts) {
    const kids = cur.dir ? cur.children : cur.rpf ? cur.rpf.children : null; if (!kids) return null;
    cur = kids.find((k) => k.name.toLowerCase() === part.toLowerCase()); if (!cur) return null; chain.push(cur);
  }
  return { node: cur, chain };
}
/** replace a file's data; marks containing nested rpfs dirty */
function setFile(root, p, data, resource) {
  const r = find(root, p); if (!r) throw new Error('not found: ' + p);
  const f = r.node; f.data = data; f.size = data.length;
  if (resource) { f.resource = true; f.sysFlags = resource.sysFlags >>> 0; f.gfxFlags = resource.gfxFlags >>> 0; }
  for (const n of r.chain) if (n.rpf) n.dirty = true;
  return f;
}
/** walk all files: cb(node, path) */
function walk(root, cb, prefix = '') {
  const kids = root.dir ? root.children : root.rpf ? root.rpf.children : [];
  for (const k of kids) { const p = prefix ? prefix + '/' + k.name : k.name; if (k.dir) walk(k, cb, p); else { cb(k, p); if (k.rpf) walk(k, cb, p); } }
}
/** rebuild an rpf buffer from a tree */
function buildTree(root, rootName = '') {
  const conv = (n) => {
    if (n.dir) return { name: n.name, children: n.children.map(conv) };
    if (n.rpf && n.dirty) return { name: n.name, data: buildTree(n.rpf, n.name) };
    return n.resource ? { name: n.name, data: Buffer.from(n.data), resource: { sysFlags: n.sysFlags, gfxFlags: n.gfxFlags } } : { name: n.name, data: Buffer.from(n.data) };
  };
  return buildRpf(rootName, root.children.map(conv));
}
/** listing for the UI (no data) */
function listing(root) {
  const conv = (n) => (n.dir ? { name: n.name, dir: true, children: n.children.map(conv) } : { name: n.name, size: n.size, resource: !!n.resource, rpf: n.rpf ? { children: n.rpf.children.map(conv), encrypted: !!n.rpf.encrypted } : null });
  return { encrypted: !!root.encrypted, enc: root.enc, children: root.children.map(conv) };
}

/** children array of a folder / nested rpf at path ('' = root) + chain for dirty marking */
function holder(root, dirPath) {
  if (!dirPath) return { kids: root.children, chain: [root] };
  const r = find(root, dirPath); if (!r) throw new Error('not found: ' + dirPath);
  const n = r.node; if (n.dir) return { kids: n.children, chain: r.chain }; if (n.rpf) return { kids: n.rpf.children, chain: r.chain };
  throw new Error('not a folder: ' + dirPath);
}
const dirty = (chain) => { for (const n of chain) if (n.rpf) n.dirty = true; };
function rscFlags(data) { return data.length > 16 && data.readUInt32LE(0) === 0x37435352 ? { sysFlags: data.readUInt32LE(8), gfxFlags: data.readUInt32LE(12) } : null; }
function addFile(root, dirPath, name, data) {
  const h = holder(root, dirPath); const i = h.kids.findIndex((k) => k.name.toLowerCase() === name.toLowerCase()); const f = rscFlags(data);
  const node = { name, dir: false, data, size: data.length, resource: !!f, sysFlags: f ? f.sysFlags : 0, gfxFlags: f ? f.gfxFlags : 0 };
  if (!f && name.toLowerCase().endsWith('.rpf') && isRpf(data)) { try { node.rpf = readTree(data, name); } catch (e) {} }
  if (i >= 0) h.kids[i] = node; else h.kids.push(node); dirty(h.chain); return node;
}
function mkdir(root, dirPath, name) { const h = holder(root, dirPath); if (!h.kids.some((k) => k.name.toLowerCase() === name.toLowerCase())) h.kids.push({ name, dir: true, children: [] }); dirty(h.chain); }
function remove(root, p) { const parts = p.split('/'); const name = parts.pop(); const h = holder(root, parts.join('/')); const i = h.kids.findIndex((k) => k.name === name); if (i >= 0) h.kids.splice(i, 1); dirty(h.chain); }
module.exports = { readTree, find, setFile, walk, buildTree, listing, isRpf, addFile, mkdir, remove, rscFlags };
