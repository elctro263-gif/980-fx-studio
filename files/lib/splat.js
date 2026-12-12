// 980 FX Studio — procedural blood splatter generator — © 980
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hexRgb(h) { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function shade([r, g, b], k) { return `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`; }

// style: 'splat' | 'drip' | 'spray'
function drawSplat(size, color, seed, style = 'splat') {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const c = cv.getContext('2d');
  const R = rng(seed); const rgb = hexRgb(color); const cx = size / 2; const cy = size * (style === 'drip' ? 0.35 : 0.5);
  const base = size * (style === 'spray' ? 0.08 : 0.16);
  c.fillStyle = shade(rgb, 1); c.strokeStyle = shade(rgb, 1); c.lineCap = 'round';

  // main blob (noisy smooth polygon)
  const pts = []; const N = 26;
  for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; const r = base * (0.7 + R() * 0.6); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  c.beginPath(); c.moveTo((pts[0][0] + pts[N - 1][0]) / 2, (pts[0][1] + pts[N - 1][1]) / 2);
  for (let i = 0; i < N; i++) { const p = pts[i], q = pts[(i + 1) % N]; c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }
  c.fill();

  // spikes
  const spikes = style === 'spray' ? 34 : 14 + Math.floor(R() * 8);
  for (let i = 0; i < spikes; i++) {
    const a = R() * Math.PI * 2; const len = base * (1.1 + R() * (style === 'spray' ? 3.2 : 1.6)); const w = base * (0.08 + R() * 0.18);
    const ex = cx + Math.cos(a) * len, ey = cy + Math.sin(a) * len;
    c.lineWidth = w; c.beginPath(); c.moveTo(cx + Math.cos(a) * base * 0.5, cy + Math.sin(a) * base * 0.5); c.lineTo(ex, ey); c.stroke();
    c.beginPath(); c.arc(ex, ey, w * (0.7 + R() * 0.8), 0, Math.PI * 2); c.fill();
  }
  // droplets
  const drops = style === 'spray' ? 140 : 45;
  for (let i = 0; i < drops; i++) {
    const a = R() * Math.PI * 2; const d = base * (1.2 + Math.pow(R(), 0.7) * (style === 'spray' ? 4.5 : 2.6));
    const r = Math.max(1, base * 0.14 * (1 - d / (base * 5)) * (0.3 + R()));
    c.beginPath(); c.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r, 0, Math.PI * 2); c.fill();
  }
  // drips
  const drips = style === 'drip' ? 5 + Math.floor(R() * 3) : style === 'splat' ? 2 + Math.floor(R() * 2) : 0;
  for (let i = 0; i < drips; i++) {
    const x = cx + (R() - 0.5) * base * 1.6; const w = base * (0.12 + R() * 0.16); const len = base * (0.8 + R() * (style === 'drip' ? 3.2 : 1.4));
    const top = cy + base * 0.3; c.fillRect(x - w / 2, top, w, len);
    c.beginPath(); c.arc(x, top + len, w * 0.85, 0, Math.PI * 2); c.fill();
  }
  // wet shading
  c.globalCompositeOperation = 'source-atop';
  let g = c.createRadialGradient(cx, cy, base * 0.2, cx, cy, size * 0.5);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.45)'); c.fillStyle = g; c.fillRect(0, 0, size, size);
  g = c.createRadialGradient(cx - base * 0.35, cy - base * 0.35, 0, cx - base * 0.35, cy - base * 0.35, base * 0.9);
  g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, size, size);
  c.fillStyle = shade(rgb, 0.55); c.globalAlpha = 0.25; c.beginPath(); c.arc(cx + base * 0.2, cy + base * 0.25, base * 0.5, 0, Math.PI * 2); c.fill();
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  return cv;
}

function splatSet(cfg) {
  const out = []; const styles = cfg.overlayStyle === 'mix' ? ['splat', 'drip', 'spray'] : [cfg.overlayStyle];
  for (let i = 0; i < cfg.overlayCount; i++) out.push(drawSplat(512, cfg.color, cfg.seed * 97 + i * 13 + 1, styles[i % styles.length]));
  return out;
}
