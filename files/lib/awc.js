// 980 FX Studio — GTA V AWC (audio wave container) writer — © 980
'use strict';

function joaat(str) {
  let h = 0;
  const s = String(str).toLowerCase();
  for (let i = 0; i < s.length; i++) {
    h = (h + s.charCodeAt(i)) >>> 0;
    h = (h + (h << 10)) >>> 0;
    h = (h ^ (h >>> 6)) >>> 0;
  }
  h = (h + (h << 3)) >>> 0;
  h = (h ^ (h >>> 11)) >>> 0;
  h = (h + (h << 15)) >>> 0;
  return h >>> 0;
}
const streamId = (name) => joaat(name) & 0x1fffffff;

function blockPeaks(pcm) {
  // pcm: Int16Array. one peak per full 4096-sample block, value = min(65535, 2*maxabs)
  const full = Math.floor(pcm.length / 4096);
  const peaks = [];
  for (let b = 0; b < full; b++) {
    let m = 0;
    for (let i = b * 4096; i < (b + 1) * 4096; i++) { const v = Math.abs(pcm[i]); if (v > m) m = v; }
    peaks.push(Math.min(65535, m * 2));
  }
  if (!full) { // short sound: first-peak from whatever exists
    let m = 0; for (let i = 0; i < pcm.length; i++) { const v = Math.abs(pcm[i]); if (v > m) m = v; }
    peaks.push(Math.min(65535, m * 2));
  }
  return peaks;
}

const align = (n, a) => (n + a - 1) & ~(a - 1);

/**
 * streams: [{ name: 'PTL_PISTOL_SHOT.L', rate: 32000, pcm: Int16Array, headroom?: -200 }]
 * Builds an unencrypted single-format PCM AWC like the ones shipped in WEAPONS_PLAYER.rpf
 */
function buildAwc(streams) {
  const ss = streams.map((s) => {
    const peaks = blockPeaks(s.pcm);
    return { ...s, id: s.id != null ? s.id : streamId(s.name), peak0: peaks[0], peaks: peaks.slice(1, Math.max(1, peaks.length - 0)) };
  });
  // peak chunk holds blocks 1..full-1 (first lives in the format chunk)
  for (const s of ss) { const full = Math.floor(s.pcm.length / 4096); s.peaks = full > 1 ? s.peaks.slice(0, full - 1) : []; }
  ss.sort((a, b) => a.id - b.id);
  const n = ss.length;
  let chunkTotal = 0; const counts = ss.map((s) => { const c = s.peaks.length ? 3 : 2; chunkTotal += c; return c; });
  const headerSize = 16 + 2 * n + 4 * n + 8 * chunkTotal;
  let p = headerSize;
  const fmtOff = ss.map(() => { const o = p; p += 24; return o; });
  const peakOff = ss.map((s) => { const o = p; p += s.peaks.length * 2; return o; });
  const dataOff = ss.map((s) => { p = align(p, 16); const o = p; p += s.pcm.length * 2; return o; });
  const total = p;
  const buf = Buffer.alloc(total);
  buf.write('ADAT', 0, 'latin1');
  buf.writeUInt16LE(1, 4); buf.writeUInt16LE(0xff01, 6); buf.writeUInt32LE(n, 8); buf.writeUInt32LE(headerSize, 12);
  let o = 16, ci = 0;
  for (let i = 0; i < n; i++) { buf.writeUInt16LE(ci, o); o += 2; ci += counts[i]; }
  for (let i = 0; i < n; i++) { buf.writeUInt32LE(((counts[i] << 29) | ss[i].id) >>> 0, o); o += 4; }
  const chunk = (type, size, off) => {
    const v = (BigInt(type) << 56n) | (BigInt(size) << 28n) | BigInt(off);
    buf.writeBigUInt64LE(v, o); o += 8;
  };
  for (let i = 0; i < n; i++) {
    const s = ss[i];
    if (s.peaks.length) chunk(0x36, s.peaks.length * 2, peakOff[i]);
    chunk(0x55, s.pcm.length * 2, dataOff[i]);
    chunk(0xfa, 24, fmtOff[i]);
  }
  for (let i = 0; i < n; i++) {
    const s = ss[i]; let f = fmtOff[i];
    buf.writeUInt32LE(s.pcm.length, f); buf.writeInt32LE(s.loop ? 0 : -1, f + 4);
    buf.writeUInt16LE(Math.min(65535, Math.round(s.rate)), f + 8); buf.writeInt16LE(s.headroom ?? -200, f + 10);
    // loop begin/end, play end = 0, play begin = 0, codec 0 = PCM
    buf.writeUInt16LE(s.peak0, f + 20); buf.writeUInt16LE(0, f + 22);
    s.peaks.forEach((v, k) => buf.writeUInt16LE(v, peakOff[i] + k * 2));
    Buffer.from(s.pcm.buffer, s.pcm.byteOffset, s.pcm.byteLength).copy(buf, dataOff[i]);
  }
  return buf;
}

function parseAwc(buf) {
  if (buf.toString('latin1', 0, 4) !== 'ADAT') throw new Error('encrypted or not an AWC');
  const flags = buf.readUInt16LE(6), n = buf.readUInt32LE(8);
  let o = 16; if (flags & 1) o += 2 * n;
  const infos = []; for (let i = 0; i < n; i++) { infos.push(buf.readUInt32LE(o)); o += 4; }
  return infos.map((inf) => {
    const id = inf & 0x1fffffff, cc = inf >>> 29; const chunks = {};
    for (let c = 0; c < cc; c++) { const v = buf.readBigUInt64LE(o); o += 8; chunks[Number(v >> 56n)] = { size: Number((v >> 28n) & 0xfffffffn), off: Number(v & 0xfffffffn) }; }
    const f = chunks[0xfa]; const d = chunks[0x55];
    return { id, samples: buf.readUInt32LE(f.off), rate: buf.readUInt16LE(f.off + 8), headroom: buf.readInt16LE(f.off + 10),
      codec: buf[f.off + 19], pcm: new Int16Array(buf.buffer.slice(buf.byteOffset + d.off, buf.byteOffset + d.off + d.size)) };
  });
}

module.exports = { joaat, streamId, buildAwc, parseAwc };
