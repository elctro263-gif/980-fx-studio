// 980 FX Studio — DXT1 / DXT5 / ARGB texture codec — © 980
(function (root) {
  'use strict';
  function c565(c) { return [((c >> 11) & 31) * 255 / 31 | 0, ((c >> 5) & 63) * 255 / 63 | 0, (c & 31) * 255 / 31 | 0]; }

  function decodeColorBlock(src, o, out, w, h, bx, by, dxt1) {
    const c0 = src[o] | (src[o + 1] << 8), c1 = src[o + 2] | (src[o + 3] << 8);
    const a = c565(c0), b = c565(c1); const pal = [a, b];
    if (c0 > c1 || !dxt1) { pal.push(a.map((v, i) => (2 * v + b[i]) / 3 | 0), a.map((v, i) => (v + 2 * b[i]) / 3 | 0)); }
    else { pal.push(a.map((v, i) => (v + b[i]) >> 1), [0, 0, 0, 0]); }
    const bits = src[o + 4] | (src[o + 5] << 8) | (src[o + 6] << 16) | (src[o + 7] << 24);
    for (let i = 0; i < 16; i++) {
      const x = bx + (i & 3), y = by + (i >> 2); if (x >= w || y >= h) continue;
      const idx = (bits >>> (2 * i)) & 3; const p = pal[idx]; const d = (y * w + x) * 4;
      out[d] = p[0]; out[d + 1] = p[1]; out[d + 2] = p[2];
      if (dxt1) out[d + 3] = (idx === 3 && c0 <= c1) ? 0 : 255;
    }
  }
  function decodeAlphaBlock(src, o, out, w, h, bx, by) {
    const a0 = src[o], a1 = src[o + 1]; const pal = [a0, a1];
    if (a0 > a1) for (let i = 1; i < 7; i++) pal.push(((7 - i) * a0 + i * a1) / 7 | 0);
    else { for (let i = 1; i < 5; i++) pal.push(((5 - i) * a0 + i * a1) / 5 | 0); pal.push(0, 255); }
    let bits = 0n; for (let i = 0; i < 6; i++) bits |= BigInt(src[o + 2 + i]) << BigInt(8 * i);
    for (let i = 0; i < 16; i++) {
      const x = bx + (i & 3), y = by + (i >> 2); if (x >= w || y >= h) continue;
      out[(y * w + x) * 4 + 3] = pal[Number((bits >> BigInt(3 * i)) & 7n)];
    }
  }
  /** returns Uint8ClampedArray RGBA */
  function decode(fmt, src, w, h) {
    const out = new Uint8ClampedArray(w * h * 4);
    if (fmt === 'DXT1' || fmt === 'DXT5' || fmt === 'DXT3') {
      const bs = fmt === 'DXT1' ? 8 : 16; let o = 0;
      for (let by = 0; by < h; by += 4) for (let bx = 0; bx < w; bx += 4) {
        if (fmt === 'DXT5') { decodeAlphaBlock(src, o, out, w, h, bx, by); decodeColorBlock(src, o + 8, out, w, h, bx, by, false); }
        else if (fmt === 'DXT3') {
          for (let i = 0; i < 16; i++) { const x = bx + (i & 3), y = by + (i >> 2); if (x < w && y < h) out[(y * w + x) * 4 + 3] = ((src[o + (i >> 1)] >> ((i & 1) * 4)) & 15) * 17; }
          decodeColorBlock(src, o + 8, out, w, h, bx, by, false);
        } else decodeColorBlock(src, o, out, w, h, bx, by, true);
        o += bs;
      }
      return out;
    }
    if (fmt === 'D3D21' || fmt === 'D3D22') { // BGRA
      for (let i = 0; i < w * h; i++) { out[i * 4] = src[i * 4 + 2]; out[i * 4 + 1] = src[i * 4 + 1]; out[i * 4 + 2] = src[i * 4]; out[i * 4 + 3] = fmt === 'D3D22' ? 255 : src[i * 4 + 3]; }
      return out;
    }
    if (fmt === 'D3D50') { for (let i = 0; i < w * h; i++) { out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = src[i]; out[i * 4 + 3] = 255; } return out; }
    if (fmt === 'D3D28') { for (let i = 0; i < w * h; i++) { out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = 255; out[i * 4 + 3] = src[i]; } return out; }
    return null; // BC7 etc. not previewable
  }

  // ---------- encoder ----------
  const to565 = (r, g, b) => ((Math.round(r * 31 / 255) << 11) | (Math.round(g * 63 / 255) << 5) | Math.round(b * 31 / 255)) & 0xffff;
  function encodeColor(px, dst, o, dxt1) {
    // px: 16 * [r,g,b,a]
    let mn = [255, 255, 255], mx = [0, 0, 0], mean = [0, 0, 0], n = 0;
    for (let i = 0; i < 16; i++) { const p = px[i]; if (dxt1 && p[3] < 128) continue; n++; for (let k = 0; k < 3; k++) { mean[k] += p[k]; } }
    if (!n) { dst[o] = 0; dst[o + 1] = 0; dst[o + 2] = 0; dst[o + 3] = 0; dst[o + 4] = dst[o + 5] = dst[o + 6] = dst[o + 7] = 255; return; }
    mean = mean.map((v) => v / n);
    // principal axis (power iteration on covariance)
    const cov = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 16; i++) { const p = px[i]; if (dxt1 && p[3] < 128) continue; const r = p[0] - mean[0], g = p[1] - mean[1], b = p[2] - mean[2];
      cov[0] += r * r; cov[1] += r * g; cov[2] += r * b; cov[3] += g * g; cov[4] += g * b; cov[5] += b * b; }
    let v = [1, 1, 1];
    for (let it = 0; it < 6; it++) { const nv = [cov[0] * v[0] + cov[1] * v[1] + cov[2] * v[2], cov[1] * v[0] + cov[3] * v[1] + cov[4] * v[2], cov[2] * v[0] + cov[4] * v[1] + cov[5] * v[2]];
      const l = Math.hypot(...nv) || 1; v = nv.map((x) => x / l); }
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < 16; i++) { const p = px[i]; if (dxt1 && p[3] < 128) continue; const d = (p[0] - mean[0]) * v[0] + (p[1] - mean[1]) * v[1] + (p[2] - mean[2]) * v[2]; if (d < lo) lo = d; if (d > hi) hi = d; }
    mx = mean.map((m, k) => Math.max(0, Math.min(255, m + v[k] * hi))); mn = mean.map((m, k) => Math.max(0, Math.min(255, m + v[k] * lo)));
    let c0 = to565(...mx), c1 = to565(...mn);
    const hasAlpha = dxt1 && px.some((p) => p[3] < 128);
    if (hasAlpha) { if (c0 > c1) [c0, c1] = [c1, c0]; } else { if (c0 < c1) [c0, c1] = [c1, c0]; if (c0 === c1) { if (c1 > 0) c1--; else c0++; } }
    const a = c565(c0), b = c565(c1);
    const pal = (c0 > c1) ? [a, b, a.map((x, i) => (2 * x + b[i]) / 3), a.map((x, i) => (x + 2 * b[i]) / 3)] : [a, b, a.map((x, i) => (x + b[i]) / 2)];
    let bits = 0;
    for (let i = 0; i < 16; i++) {
      const p = px[i]; let best = 0, bd = Infinity;
      if (hasAlpha && p[3] < 128) best = 3;
      else for (let k = 0; k < pal.length; k++) { const q = pal[k]; const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (d < bd) { bd = d; best = k; } }
      bits |= best << (2 * i);
    }
    dst[o] = c0 & 255; dst[o + 1] = c0 >> 8; dst[o + 2] = c1 & 255; dst[o + 3] = c1 >> 8;
    dst[o + 4] = bits & 255; dst[o + 5] = (bits >>> 8) & 255; dst[o + 6] = (bits >>> 16) & 255; dst[o + 7] = (bits >>> 24) & 255;
  }
  function encodeAlpha(px, dst, o) {
    let a0 = 0, a1 = 255; for (const p of px) { if (p[3] > a0) a0 = p[3]; if (p[3] < a1) a1 = p[3]; }
    if (a0 === a1) { if (a0 < 255) a0++; else a1--; }
    const pal = [a0, a1]; for (let i = 1; i < 7; i++) pal.push(((7 - i) * a0 + i * a1) / 7);
    dst[o] = a0; dst[o + 1] = a1; let bits = 0n;
    for (let i = 0; i < 16; i++) { let best = 0, bd = 1e9; for (let k = 0; k < 8; k++) { const d = Math.abs(px[i][3] - pal[k]); if (d < bd) { bd = d; best = k; } } bits |= BigInt(best) << BigInt(3 * i); }
    for (let i = 0; i < 6; i++) dst[o + 2 + i] = Number((bits >> BigInt(8 * i)) & 255n);
  }
  function encode(fmt, rgba, w, h) {
    if (fmt === 'D3D21' || fmt === 'D3D22') { const out = new Uint8Array(w * h * 4); for (let i = 0; i < w * h; i++) { out[i * 4] = rgba[i * 4 + 2]; out[i * 4 + 1] = rgba[i * 4 + 1]; out[i * 4 + 2] = rgba[i * 4]; out[i * 4 + 3] = rgba[i * 4 + 3]; } return out; }
    if (fmt === 'D3D50') { const out = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) out[i] = (rgba[i * 4] * 0.3 + rgba[i * 4 + 1] * 0.59 + rgba[i * 4 + 2] * 0.11) | 0; return out; }
    if (fmt === 'D3D28') { const out = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) out[i] = rgba[i * 4 + 3]; return out; }
    const bs = fmt === 'DXT1' ? 8 : 16; const bw = Math.max(1, (w + 3) >> 2), bh = Math.max(1, (h + 3) >> 2);
    const out = new Uint8Array(bw * bh * bs); let o = 0;
    for (let by = 0; by < bh * 4; by += 4) for (let bx = 0; bx < bw * 4; bx += 4) {
      const px = [];
      for (let i = 0; i < 16; i++) { const x = Math.min(w - 1, bx + (i & 3)), y = Math.min(h - 1, by + (i >> 2)); const d = (y * w + x) * 4; px.push([rgba[d], rgba[d + 1], rgba[d + 2], rgba[d + 3]]); }
      if (fmt === 'DXT5') { encodeAlpha(px, out, o); encodeColor(px, out, o + 8, false); } else encodeColor(px, out, o, true);
      o += bs;
    }
    return out;
  }
  function downsample(rgba, w, h) {
    const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1); const out = new Uint8ClampedArray(nw * nh * 4);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) for (let k = 0; k < 4; k++) {
      let s = 0, c = 0; for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { const sx = Math.min(w - 1, x * 2 + dx), sy = Math.min(h - 1, y * 2 + dy); s += rgba[(sy * w + sx) * 4 + k]; c++; }
      out[(y * nw + x) * 4 + k] = s / c;
    }
    return { rgba: out, w: nw, h: nh };
  }
  /** encode full mip chain; returns Uint8Array of all levels concatenated */
  function encodeMips(fmt, rgba, w, h, levels) {
    const parts = []; let cur = { rgba, w, h };
    for (let l = 0; l < levels; l++) { parts.push(encode(fmt, cur.rgba, cur.w, cur.h)); if (l < levels - 1) cur = downsample(cur.rgba, cur.w, cur.h); }
    const total = parts.reduce((a, p) => a + p.length, 0); const out = new Uint8Array(total); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  }
  const api = { decode, encode, encodeMips, downsample };
  if (typeof module !== 'undefined') module.exports = api; else root.DXT = api;
})(this);
