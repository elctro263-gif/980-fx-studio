// 980 FX Studio — particle dictionary (.ypt) texture access — © 980
'use strict';
const zlib = require('zlib');
const { readRpf } = require('./rpf');

function sysSize(flags) {
  const base = 0x2000 << (flags & 0xf);
  const s0 = (flags >>> 27) & 1, s1 = (flags >>> 26) & 1, s2 = (flags >>> 25) & 1, s3 = (flags >>> 24) & 1, s4 = (flags >>> 17) & 0x7f;
  const s5 = (flags >>> 11) & 0x3f, s6 = (flags >>> 7) & 0xf, s7 = (flags >>> 5) & 3, s8 = (flags >>> 4) & 1;
  return base * (s0 * 16 + s1 * 8 + s2 * 4 + s3 * 2 + s4) + s5 * (base >> 1) + s6 * (base >> 2) + s7 * (base >> 3) + s8 * (base >> 4);
}

const BLOCK = { DXT1: 8, DXT3: 16, DXT5: 16, 'BC7 ': 16, ATI1: 8, ATI2: 16, 'BC4 ': 8, 'BC5 ': 16 };
function fmtName(b) { const s = b.toString('latin1'); if (/^[A-Z0-9 ]{4}$/.test(s)) return s; return 'D3D' + b.readUInt32LE(0); }
function levelSize(fmt, w, h) {
  if (BLOCK[fmt]) return Math.max(1, (w + 3) >> 2) * Math.max(1, (h + 3) >> 2) * BLOCK[fmt];
  if (fmt === 'D3D21' || fmt === 'D3D20' || fmt === 'D3D22') return w * h * 4; // A8R8G8B8 / X8R8G8B8
  if (fmt === 'D3D50' || fmt === 'D3D28') return w * h; // L8 / A8
  return null;
}

class Ypt {
  /** buf: standalone RSC7 .ypt, or an .rpf that contains a .ypt */
  constructor(buf, preferName = 'core.ypt', kind) {
    let rsc = buf, sysF, gfxF; this.kind = kind || 'ypt';
    if (buf.readUInt32LE(0) === 0x52504637) {
      const files = readRpf(buf).filter((f) => f.name.toLowerCase().endsWith('.ypt'));
      if (!files.length) throw new Error('ما لقيت ملف .ypt داخل الـ RPF');
      const f = files.find((x) => x.name.toLowerCase() === preferName) || files[0]; this.kind = 'ypt';
      this.sourcePath = f.path; rsc = f.data; sysF = f.sysFlags; gfxF = f.gfxFlags;
    }
    if (rsc.toString('latin1', 0, 4) === 'RSC7') { sysF = rsc.readUInt32LE(8); gfxF = rsc.readUInt32LE(12); rsc = rsc.subarray(16); }
    if (sysF === undefined) throw new Error('الملف مو .ypt صحيح');
    this.sysFlags = sysF >>> 0; this.gfxFlags = gfxF >>> 0;
    this.data = zlib.inflateRawSync(rsc);
    this.sys = sysSize(this.sysFlags);
    this.textures = this._readTextures();
  }
  off(p) { if (p >= 0x50000000 && p < 0x60000000) return p - 0x50000000; if (p >= 0x60000000 && p < 0x70000000) return this.sys + (p - 0x60000000); throw new Error('bad pointer ' + p.toString(16)); }
  ptr(o) { return Number(this.data.readBigUInt64LE(o)); }
  cstr(p) { const o = this.off(p); return this.data.toString('latin1', o, this.data.indexOf(0, o)); }
  _readTextures() {
    let tdo;
    if (this.kind === 'ytd') tdo = this.off(0x50000000);
    else { const td = this.ptr(this.off(0x50000000) + 0x20); if (!td) return []; tdo = this.off(td); } const tp = this.ptr(tdo + 0x30); const n = this.data.readUInt16LE(tdo + 0x38);
    const list = [];
    for (let i = 0; i < n; i++) {
      const t = this.ptr(this.off(tp) + i * 8); const to = this.off(t);
      const name = this.cstr(this.ptr(to + 0x28));
      const w = this.data.readUInt16LE(to + 0x50), h = this.data.readUInt16LE(to + 0x52);
      const fmt = fmtName(this.data.subarray(to + 0x58, to + 0x5c)); const levels = this.data[to + 0x5d];
      const dataOff = this.off(this.ptr(to + 0x70));
      const sizes = []; let ww = w, hh = h, total = 0;
      for (let l = 0; l < levels; l++) { const s = levelSize(fmt, ww, hh); sizes.push(s); total += s || 0; ww = Math.max(1, ww >> 1); hh = Math.max(1, hh >> 1); }
      list.push({ index: i, name, w, h, fmt, levels, structOff: to, dataOff, sizes, total, supported: sizes.every((s) => s) });
    }
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }
  get(name) { return this.textures.find((t) => t.name === name); }
  _p(off) { const v = this.ptr(off); return v && v >= 0x50000000 && v < 0x60000000 ? this.off(v) : -1; }
  /** effect rules with their emitter layers (colour tint / size / speed / textures) */
  effects() {
    if (this._effects) return this._effects;
    const texByStruct = new Map(this.textures.map((t) => [t.structOff, t.name]));
    const d = this._p(0x20 + 0x28); // root +0x48 -> effect rule dictionary
    const out = [];
    if (d < 0) return (this._effects = out);
    const items = this._p(d + 0x30), n = this.data.readUInt16LE(d + 0x38);
    for (let i = 0; i < n; i++) {
      const e = this._p(items + i * 8); if (e < 0) continue;
      const name = this.cstr(this.ptr(e + 0x20));
      const lst = this._p(e + 0x38), c = this.data.readUInt16LE(e + 0x40); const layers = [];
      for (let k = 0; k < c && lst >= 0; k++) {
        const ev = this._p(lst + k * 8); if (ev < 0) continue;
        const nm = (o) => { const p = this.ptr(ev + o); return p ? this.cstr(p) : ''; };
        const L = { off: ev, emitter: nm(0x30), particle: nm(0x38), textures: [],
          rate: [this.data.readFloatLE(ev + 0x50), this.data.readFloatLE(ev + 0x54)],
          zoom: [this.data.readFloatLE(ev + 0x58), this.data.readFloatLE(ev + 0x5c)],
          tint: [this.data.readUInt32LE(ev + 0x60), this.data.readUInt32LE(ev + 0x64)] };
        const pr = this._p(ev + 0x48); L.rule = pr;
        if (pr >= 0) {
          const vl = this._p(pr + 0x1f0), vc = this.data.readUInt16LE(pr + 0x1f8);
          for (let j = 0; j < vc && vl >= 0; j++) {
            const v = this._p(vl + j * 8); if (v < 0) continue;
            if (this.data.readUInt32LE(v + 0x14) !== 6) continue;
            const tp = this._p(v + 0x28); if (tp >= 0 && texByStruct.has(tp)) { const tn = texByStruct.get(tp); if (!L.textures.includes(tn)) L.textures.push(tn); }
          }
        }
        layers.push(L);
      }
      out.push({ name, layers });
    }
    return (this._effects = out);
  }
  effect(name) { return this.effects().find((e) => e.name === name); }
  /** colour keyframes (ptxu_Colour RGBA min / max) of every layer of an effect */
  colours(effectName) {
    const COLOUR = 0x164aea72; // joaat("ptxu_Colour")
    const E = this.effect(effectName); if (!E) return [];
    const users = new Map(); for (const e of this.effects()) for (const l of e.layers) if (l.rule >= 0) users.set(l.rule, (users.get(l.rule) || new Set()).add(e.name));
    return E.layers.map((l) => {
      const out = { particle: l.particle, users: l.rule >= 0 ? [...(users.get(l.rule) || [])] : [], min: [], max: [] };
      if (l.rule < 0) return out;
      const lst = this._p(l.rule + 0x128), n = this.data.readUInt16LE(l.rule + 0x130);
      for (let i = 0; i < n && lst >= 0; i++) {
        const b = this._p(lst + i * 8); if (b < 0 || this.data.readUInt32LE(b + 8) !== COLOUR) continue;
        const pl = this._p(b + 0x10), pc = this.data.readUInt16LE(b + 0x18);
        ['min', 'max'].forEach((key, k) => {
          if (k >= pc) return; const prop = this._p(pl + k * 8); if (prop < 0) return;
          const d = this._p(prop + 0x70), c = this.data.readUInt16LE(prop + 0x78);
          for (let j = 0; j < c && d >= 0; j++) { const o = d + j * 32; out[key].push({ off: o, t: this.data.readFloatLE(o), rgba: [0, 1, 2, 3].map((q) => this.data.readFloatLE(o + 16 + q * 4)) }); }
        });
        break;
      }
      return out;
    });
  }
  setKeyframes(list) { for (const k of list) k.rgba.forEach((v, q) => this.data.writeFloatLE(v, k.off + 16 + q * 4)); }
  /** which effects use a texture */
  textureUsers(tex) { return this.effects().filter((e) => e.layers.some((l) => l.textures.includes(tex))).map((e) => e.name); }
  /** set layer values: { tint:[u32,u32], zoom:[f,f], rate:[f,f] } */
  setLayer(effectName, idx, v) {
    const L = this.effect(effectName).layers[idx];
    if (v.tint) { this.data.writeUInt32LE(v.tint[0] >>> 0, L.off + 0x60); this.data.writeUInt32LE(v.tint[1] >>> 0, L.off + 0x64); L.tint = v.tint.map((x) => x >>> 0); }
    if (v.zoom) { this.data.writeFloatLE(v.zoom[0], L.off + 0x58); this.data.writeFloatLE(v.zoom[1], L.off + 0x5c); L.zoom = v.zoom; }
    if (v.rate) { this.data.writeFloatLE(v.rate[0], L.off + 0x50); this.data.writeFloatLE(v.rate[1], L.off + 0x54); L.rate = v.rate; }
  }
  topLevel(name) { const t = this.get(name); return this.data.subarray(t.dataOff, t.dataOff + t.sizes[0]); }
  allLevels(name) { const t = this.get(name); return this.data.subarray(t.dataOff, t.dataOff + t.total); }
  /** replace all mip levels; bytes must be exactly the same total size. newFmt optional (e.g. BC7 -> DXT5, same block size) */
  setTexture(name, bytes, newFmt) {
    const t = this.get(name);
    if (bytes.length !== t.total) throw new Error(`حجم الصورة غلط (${bytes.length} بدل ${t.total})`);
    Buffer.from(bytes.buffer ? bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) : bytes).copy(this.data, t.dataOff);
    if (newFmt && newFmt !== t.fmt) {
      if (!BLOCK[newFmt] || BLOCK[newFmt] !== BLOCK[t.fmt]) throw new Error('format change not size-compatible');
      this.data.write(newFmt, t.structOff + 0x58, 'latin1'); t.fmt = newFmt;
    }
  }
  /** RSC7 file (header + deflate) */
  toRsc7() {
    const comp = zlib.deflateRawSync(this.data, { level: 9 });
    const h = Buffer.alloc(16);
    h.write('RSC7', 0, 'latin1');
    h.writeUInt32LE((((this.sysFlags >>> 28) & 0xf) << 4) | ((this.gfxFlags >>> 28) & 0xf), 4);
    h.writeUInt32LE(this.sysFlags, 8); h.writeUInt32LE(this.gfxFlags, 12);
    return Buffer.concat([h, comp]);
  }
}

module.exports = { Ypt, sysSize, levelSize };
