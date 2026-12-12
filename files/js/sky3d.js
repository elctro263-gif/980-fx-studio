// 980 FX Studio — live sky dome, built on the GTA V sky shader (sky normal all VS/PS) — © 980
// Sky colour: same gradient as the game vertex shader (azimuth east/transition/west -> zenith transition -> zenith, x hdr).
// Sun: same mie phase term as the game pixel shader + the sun disc.
// Clouds: the clouds texture mapped over the dome from above (centre = straight up, edge = horizon), coloured with
// cloud mid / base / shadow like the game does (density -> base, thin -> mid, shading -> shadow).
(function () {
  const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const STARS = Array.from({ length: 700 }, (_, i) => { const a = Math.sin(i * 12.9898) * 43758.5453, b = Math.sin(i * 78.233) * 12543.21; const u = a - Math.floor(a), v = b - Math.floor(b); const th = u * Math.PI * 2, e = Math.asin(0.04 + v * 0.95); return [Math.cos(e) * Math.sin(th), Math.cos(e) * Math.cos(th), Math.sin(e), 0.35 + ((a * 7) % 1) * 0.65]; });
  let NOISE = null;
  // stand-in for the game clouds texture until the player's own skydome.ytd is loaded
  function noiseClouds() {
    if (NOISE) return NOISE; const N = 512; const d = new Uint8ClampedArray(N * N * 4); const R = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
    const vn = (x, y, p) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const m = (a) => ((a % p) + p) % p; const a = R(m(xi), m(yi)), b = R(m(xi + 1), m(yi)), c = R(m(xi), m(yi + 1)), e = R(m(xi + 1), m(yi + 1)); const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v; };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let v = 0, a = 0.55, f = 8, s = 0; for (let o = 0; o < 6; o++) { v += a * vn(x / N * f, y / N * f, f); s += a; a *= 0.5; f *= 2; } v /= s;
      let w = 0; a = 0.5; f = 16; s = 0; for (let o = 0; o < 3; o++) { w += a * vn(x / N * f + 7, y / N * f + 3, f); s += a; a *= 0.5; f *= 2; } w /= s;
      const k = sat((v - 0.38) * 2.4); const i = (y * N + x) * 4; d[i] = k * 255; d[i + 1] = sat(w * 1.2 - 0.1) * 255; d[i + 2] = 200; d[i + 3] = 255;
    }
    return (NOISE = { w: N, h: N, d });
  }
  /** texture for the preview from a canvas / image (max 1024) */
  function texFrom(src) { const k = Math.min(1, 1024 / Math.max(src.width, src.height)); const w = Math.max(1, Math.round(src.width * k)), h = Math.max(1, Math.round(src.height * k)); const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.drawImage(src, 0, 0, w, h); return { w, h, d: x.getImageData(0, 0, w, h).data }; }
  function sample(T, u, v, out) {
    const px = u * T.w - 0.5, py = v * T.h - 0.5; const x0 = Math.floor(px), y0 = Math.floor(py), fx = px - x0, fy = py - y0;
    const X0 = ((x0 % T.w) + T.w) % T.w, X1 = (X0 + 1) % T.w, Y0 = ((y0 % T.h) + T.h) % T.h, Y1 = (Y0 + 1) % T.h; const d = T.d;
    const i00 = (Y0 * T.w + X0) * 4, i10 = (Y0 * T.w + X1) * 4, i01 = (Y1 * T.w + X0) * 4, i11 = (Y1 * T.w + X1) * 4;
    const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
    for (let o = 0; o < 3; o++) out[o] = (d[i00 + o] * w00 + d[i10 + o] * w10 + d[i01 + o] * w01 + d[i11 + o] * w11) / 255;
    return out;
  }
  /**
   * S (all colours linear 0..n, already x intensity):
   *  east, west, azT, azTPos, zenT, zen, zc:[blendStart, eastBlend, westBlend, transPos], hdr,
   *  sunDir:[x,y,z] (z up), sunCol, sunHdr, mie:[phase, scatter, intensityMult], sunInfluence, discCol, discSize,
   *  stars, cloudMid, cloudBase, cloudShadow, shadowStrength, cloudHdr, cloudAmount (0..2), smallCol, fog
   * V: { yaw, pitch, fov, clouds, stars, tex }
   */
  function render(cv, S, V, W, H) {
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const cx = cv.getContext('2d'); const img = cx.createImageData(W, H), o = img.data;
    const fov = V.fov || 1.35, asp = W / H; const cy = Math.cos(V.yaw), sy = Math.sin(V.yaw), cp = Math.cos(V.pitch), sp = Math.sin(V.pitch);
    const zc = S.zc, atp = Math.min(0.999, Math.max(0.001, S.azTPos)); const sd = S.sunDir;
    const sunHdrCol = [S.sunCol[0] * S.sunHdr, S.sunCol[1] * S.sunHdr, S.sunCol[2] * S.sunHdr];
    const g = S.mie[0], sc = S.mie[1]; const c1x = g * sc, c1y = sc, c1z = 0.00003 * S.sunInfluence, c1w = S.mie[2];
    const discCos = Math.cos((S.discSize || 2) * Math.PI / 180 * 0.6);
    const T = V.clouds ? V.tex || noiseClouds() : null; const tmp = [0, 0, 0];
    const amount = S.cloudAmount; const shadowK = S.shadowStrength;
    const night = sat(1 - (S.zen[0] * 0.3 + S.zen[1] * 0.59 + S.zen[2] * 0.11) * 3);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      // view ray -> world direction (x east, y north, z up)
      const u = ((i + 0.5) / W * 2 - 1) * Math.tan(fov / 2) * asp, v = (1 - (j + 0.5) / H * 2) * Math.tan(fov / 2);
      let fx = u, fz = v * cp + sp, fy = cp - v * sp; const ln = Math.hypot(fx, fy, fz); fx /= ln; fy /= ln; fz /= ln;
      const dx = fx * cy + fy * sy, dy = fy * cy - fx * sy, dz = fz; let col; const k = (j * W + i) * 4;
      if (dz < 0) { // ground below the horizon (dark, with grid like the viewer floor)
        const t = -2 / dz; const gx = dx * t, gy = dy * t; const ax = Math.abs(gx / 4 - Math.round(gx / 4)), ay = Math.abs(gy / 4 - Math.round(gy / 4));
        const line = Math.max(0, 1 - Math.min(ax, ay) * 40) * Math.max(0, 1 - t / 120); const fog = Math.min(1, t / 160);
        const base = 0.006 + line * 0.022; const h = S.fog || lerp3(S.east, S.west, 0.5);
        col = lerp3([base, base, base * 1.04], [h[0] * 0.35, h[1] * 0.35, h[2] * 0.35], fog * 0.55);
      } else {
        // --- game sky gradient (vertex shader) ---
        const az = Math.sqrt(sat(dx * -0.5 + 0.5));
        const azc = az < atp ? lerp3(S.east, S.azT, az / atp) : lerp3(S.azT, S.west, (az - atp) / (1 - atp));
        const zb = az * (zc[2] - zc[1]) + zc[1];
        const r3 = [S.zenT[0] - azc[0], S.zenT[1] - azc[1], S.zenT[2] - azc[2]];
        const r4 = [azc[0] + r3[0] * zb, azc[1] + r3[1] * zb, azc[2] + r3[2] * zb];
        const up = Math.abs(dz);
        if (up < zc[0]) { const t = up / zc[0]; col = [azc[0] + r3[0] * zb * t, azc[1] + r3[1] * zb * t, azc[2] + r3[2] * zb * t]; }
        else { const t = sat(sat((up - zc[0]) / (1 - zc[0])) / Math.max(0.001, zc[3])); col = lerp3(r4, S.zen, t); }
        col = [col[0] * S.hdr, col[1] * S.hdr, col[2] * S.hdr];
        // --- sun (mie phase, pixel shader) ---
        const c = dx * sd[0] + dy * sd[1] + dz * sd[2];
        let ph = Math.pow(Math.abs(-c1x * c + c1y), 1.5); ph = (c * c + 1) / Math.max(1e-4, ph); const m = ph * c1z;
        const keep = sat(1 - m), add = sat(m) * c1w;
        col = [col[0] * keep + sunHdrCol[0] * add, col[1] * keep + sunHdrCol[1] * add, col[2] * keep + sunHdrCol[2] * add];
        if (c > discCos && sd[2] > -0.05) { const e = sat((c - discCos) / (1 - discCos) * 6); col = lerp3(col, [S.discCol[0] * S.sunHdr, S.discCol[1] * S.sunHdr, S.discCol[2] * S.sunHdr], e); }
        // --- clouds texture over the dome ---
        let cover = 0;
        if (T && dz > 0.002) {
          sample(T, 0.5 + 0.5 * dx, 0.5 - 0.5 * dy, tmp); const R = tmp[0], G = tmp[1];
          const dens = R * R;
          let cc = lerp3(S.cloudMid, S.cloudBase, sat(dens * 1.6));
          cc = lerp3(cc, S.cloudShadow, sat((1 - R) * shadowK) * 0.85 + sat(G - 0.5) * shadowK * 0.3);
          cc = [cc[0] * S.cloudHdr, cc[1] * S.cloudHdr, cc[2] * S.cloudHdr];
          const fade = sat(dz * 5 + 0.04);
          cover = sat(Math.pow(sat(R * 1.35 - 0.08), 1.6) * amount) * fade;
          col = lerp3(col, cc, cover);
        }
        // --- stars (only where the sky is dark and no cloud covers them) ---
        if (V.stars && S.stars > 0 && night > 0.02) { /* drawn after */ }
        o[k + 3] = 255 - Math.round(cover * 255); // remember cover for the star pass
        o[k] = Math.min(255, Math.sqrt(Math.max(0, col[0])) * 255); o[k + 1] = Math.min(255, Math.sqrt(Math.max(0, col[1])) * 255); o[k + 2] = Math.min(255, Math.sqrt(Math.max(0, col[2])) * 255);
        continue;
      }
      o[k] = Math.min(255, Math.sqrt(Math.max(0, col[0])) * 255); o[k + 1] = Math.min(255, Math.sqrt(Math.max(0, col[1])) * 255); o[k + 2] = Math.min(255, Math.sqrt(Math.max(0, col[2])) * 255); o[k + 3] = 255;
    }
    // stars: sky_stars_iten, hidden by clouds and by a bright sky (as in game)
    if (V.stars && S.stars > 0 && night > 0.02) {
      const tf = Math.tan(fov / 2);
      for (const [sx, sy2, sz, b] of STARS) {
        const rx = sx * cy - sy2 * sy, ry = sy2 * cy + sx * sy; // world -> camera yaw
        const vz = ry * cp + sz * sp, vy = sz * cp - ry * sp; if (vz <= 0.05) continue;
        const px = Math.round((rx / vz / (tf * asp) + 1) / 2 * W), py = Math.round((1 - vy / vz / tf) / 2 * H); if (px < 0 || py < 0 || px >= W || py >= H) continue;
        const k = (py * W + px) * 4; const vis = (o[k + 3] / 255) * night * Math.min(1.5, S.stars * 0.25) * b; if (vis <= 0.01) continue;
        o[k] = Math.min(255, o[k] + 255 * vis); o[k + 1] = Math.min(255, o[k + 1] + 255 * vis); o[k + 2] = Math.min(255, o[k + 2] + 255 * vis);
      }
    }
    for (let k = 3; k < o.length; k += 4) o[k] = 255;
    cx.putImageData(img, 0, 0);
  }
  window.Sky3D = { render, texFrom, noiseClouds };
})();
