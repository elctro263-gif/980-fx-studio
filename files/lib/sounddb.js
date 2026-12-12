// 980 FX Studio — bundled original game audio (exported WAVs) -> rebuild .awc files — © 980
'use strict';
const fs = require('fs');
const path = require('path');
const { buildAwc, streamId } = require('./awc');

function readWav(buf) {
  if (buf.toString('latin1', 0, 4) !== 'RIFF') throw new Error('not a wav');
  let o = 12, fmt = null, data = null;
  while (o + 8 <= buf.length) {
    const id = buf.toString('latin1', o, o + 4), sz = buf.readUInt32LE(o + 4);
    if (id === 'fmt ') fmt = { ch: buf.readUInt16LE(o + 10), rate: buf.readUInt32LE(o + 12), bits: buf.readUInt16LE(o + 22) };
    else if (id === 'data') data = buf.subarray(o + 8, o + 8 + sz);
    o += 8 + sz + (sz & 1);
  }
  if (!fmt || !data || fmt.bits !== 16) throw new Error('unsupported wav');
  const all = new Int16Array(data.buffer.slice(data.byteOffset, data.byteOffset + (data.length & ~1)));
  const n = Math.floor(all.length / fmt.ch); const chans = [];
  for (let c = 0; c < fmt.ch; c++) { const a = new Int16Array(n); for (let i = 0; i < n; i++) a[i] = all[i * fmt.ch + c]; chans.push(a); }
  return { rate: fmt.rate, ch: fmt.ch, samples: n, chans };
}

class SoundDB {
  constructor(root) { this.root = root; this.awcs = null; this.ov = {}; }
  /** ids of a base entry (stereo exports = .L + .R streams) */
  ids(s) { if (/^0x[0-9a-f]{8}$/i.test(s.name)) return [parseInt(s.name, 16) & 0x1fffffff]; return s.ch === 2 ? [streamId(s.name + '.L'), streamId(s.name + '.R')] : [streamId(s.name)]; }
  /** override: { awcKey: Map(id -> { rate, pcm }) } — audio from an imported pack replaces the originals */
  setOverride(ov) { this.ov = ov || {}; }
  /** current audio of one entry: { rate, chans, from } */
  audio(awc, s) {
    const o = this.ov[awc];
    if (o) { const ids = this.ids(s); const got = ids.map((i) => o.get(i)); if (got.every(Boolean)) return { rate: got[0].rate, chans: got.map((g) => g.pcm), from: 'pack' }; }
    const w = readWav(fs.readFileSync(s.file)); return { rate: w.rate, chans: w.chans, from: 'original' };
  }
  /** { 'RESIDENT/weapons': [{ name, file, rate, ch, samples }] } */
  list() {
    if (this.awcs) return this.awcs;
    const out = {};
    for (const rpf of fs.readdirSync(this.root)) for (const awc of fs.readdirSync(path.join(this.root, rpf))) {
      const dir = path.join(this.root, rpf, awc); const list = [];
      for (const f of fs.readdirSync(dir)) {
        if (!f.toLowerCase().endsWith('.wav')) continue;
        const b = fs.readFileSync(path.join(dir, f)); // header only is enough, but files are small
        let o = 12, info = null, dsz = 0;
        while (o + 8 <= b.length) { const id = b.toString('latin1', o, o + 4), sz = b.readUInt32LE(o + 4); if (id === 'fmt ') info = { ch: b.readUInt16LE(o + 10), rate: b.readUInt32LE(o + 12) }; if (id === 'data') { dsz = sz; break; } o += 8 + sz + (sz & 1); }
        if (!info) continue;
        list.push({ name: f.slice(0, -4), file: path.join(dir, f), rate: info.rate, ch: info.ch, samples: Math.floor(dsz / 2 / info.ch) });
      }
      out[rpf + '/' + awc] = list;
    }
    return (this.awcs = out);
  }
  wav(awc, name) { const s = (this.list()[awc] || []).find((x) => x.name === name); if (!s) return null; if (!this.ov[awc]) return fs.readFileSync(s.file); const a = this.audio(awc, s); return writeWav(a.rate, a.chans); }
  info(awc, s) { const o = this.ov[awc]; if (o) { const g = o.get(this.ids(s)[0]); if (g) return { rate: g.rate, samples: g.pcm.length, from: 'pack' }; } return { rate: s.rate, samples: s.samples, from: 'original' }; }
  /** edits: { streamName: { pcm: [Int16Array per channel], rate } | 'mute' } -> AWC buffer */
  build(awc, edits = {}) {
    const streams = [];
    for (const s of this.list()[awc]) {
      const e = edits[s.name];
      let rate, chans;
      if (e === 'mute') { rate = s.rate; chans = Array.from({ length: s.ch }, () => new Int16Array(Math.max(64, Math.min(s.samples, rate >> 3)))); }
      else if (e && e.pcm) { rate = e.rate; chans = e.pcm; while (chans.length < s.ch) chans.push(chans[0]); }
      else { const a = this.audio(awc, s); rate = a.rate; chans = a.chans; }
      const loop = /_LP(\.[LR])?$/i.test(s.name);
      const hex = /^0x[0-9a-f]{8}$/i.test(s.name);
      if (s.ch === 2) { streams.push({ name: s.name + '.L', rate, pcm: chans[0], loop }); streams.push({ name: s.name + '.R', rate, pcm: chans[1], loop }); }
      else streams.push(hex ? { id: parseInt(s.name, 16) & 0x1fffffff, name: s.name, rate, pcm: chans[0], loop } : { name: s.name, rate, pcm: chans[0], loop });
    }
    // streams that exist only in the imported pack are kept as they are
    const o = this.ov[awc]; if (o) { const have = new Set(this.list()[awc].flatMap((x) => this.ids(x))); for (const [id, v] of o) if (!have.has(id)) streams.push({ id, name: '0x' + id.toString(16), rate: v.rate, pcm: v.pcm }); }
    return buildAwc(streams);
  }
}
function writeWav(rate, chans) {
  const ch = chans.length, n = chans[0].length; const b = Buffer.alloc(44 + n * ch * 2);
  b.write('RIFF', 0, 'latin1'); b.writeUInt32LE(36 + n * ch * 2, 4); b.write('WAVEfmt ', 8, 'latin1'); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(ch, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * ch * 2, 28); b.writeUInt16LE(ch * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36, 'latin1'); b.writeUInt32LE(n * ch * 2, 40);
  let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { b.writeInt16LE(chans[c][i] || 0, o); o += 2; }
  return b;
}
module.exports = { SoundDB, readWav, writeWav };
