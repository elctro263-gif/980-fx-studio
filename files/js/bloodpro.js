// 980 FX Studio — BloodFX effect editor (any particle, layer by layer) — © 980
{
const { $, $$, el, hex2rgb, rgb2hex, toast, status, store, api, bindSlider, picker } = U;
let TEXLIST = [], PTFX = [], EFFECTS = null, bfx = null, coreReady = false;
const B = { fx: 'blood_headshot', size: 1, where: 'head', dcolor: '#320000', dsize: 1, dlife: 1, don: true, layers: {} }; // layers: effect -> [settings]
Object.assign(B, store.get('builder5', {}));
const saveB = () => { const L = {}; for (const k in B.layers) L[k] = B.layers[k].map(({ img, ...r }) => r); store.set('builder5', { ...B, layers: L }); };
const WHERE = {
  head: ['105', '505', '202', '702', '405', '805', '081', '581'],
  body: ['101', '501', '102', '502', '103', '503', '104', '504', '106', '506', '108', '508', '201', '701', '401', '801', '402', '802', '403', '803', '404', '804', '406', '806'],
};
WHERE.all = [...WHERE.head, ...WHERE.body];
const QUICKFX = ['blood_headshot', 'blood_entry_head_sniper', 'bang_blood', 'blood_mist', 'ent_sht_molten_liquid', 'blood_entry'];
const KNOWN_GRID = { ptfx_blood_spray: [7, 7], ptfx_blood_spurt: [8, 1], ptfx_blood_squibs: [8, 1] };
const TEX = {};  // name -> { rgba, w, h, grid, cv } (decoded original)
let KF = [];     // keyframe colour of each layer of the current effect: [{n, rgba, shared}]

// ---------------- bloodfx.dat ----------------
const FXK = ['fx', 'fxArmour', 'fxHeavy', 'fxWater'];
function setHeadshotFx(n) {
  const on = new Set(WHERE[B.where] || WHERE.head);
  for (const id of WHERE.all) { const r = BloodFx.find(bfx, 'BLOODFX_ENTRY_INFO', id); if (!r) continue; r.orig ||= FXK.map((k) => BloodFx.get(r, k)); if (r.origP === undefined) r.origP = BloodFx.get(r, 'fxProb'); FXK.forEach((k, i) => BloodFx.set(r, k, on.has(r.id) ? n : r.orig[i])); BloodFx.set(r, 'fxProb', on.has(r.id) ? '1.0' : r.origP); }
}
const SZ = ['sizeFirst', 21, 22, 23, 24, 25, 26, 'sizeLast'].map((k) => (typeof k === 'number' ? k : BloodFx.COL[k]));
const num = (x, k) => String(Math.round(parseFloat(x) * k * 1000) / 1000);
function setSplat(hex) {
  const [r, g, b] = hex2rgb(hex);
  for (const row of bfx.rows) {
    row.o ||= { sz: SZ.map((i) => row.tok[i]), life: [row.tok[BloodFx.COL.lifeMin], row.tok[BloodFx.COL.lifeMax]], sp: [row.tok[BloodFx.COL.splatNorm], row.tok[BloodFx.COL.splatSoak], row.tok[BloodFx.COL.sprayNorm], row.tok[BloodFx.COL.spraySoak]] };
    if (+row.o.sp[0] || +row.o.sp[2]) { BloodFx.set(row, 'r', r); BloodFx.set(row, 'g', g); BloodFx.set(row, 'b', b); }
    SZ.forEach((i, j) => { if (!isNaN(parseFloat(row.o.sz[j]))) { row.tok[i] = num(row.o.sz[j], B.dsize); row.dirty = true; } });
    if (!isNaN(parseFloat(row.o.life[0]))) { BloodFx.set(row, 'lifeMin', num(row.o.life[0], B.dlife)); BloodFx.set(row, 'lifeMax', num(row.o.life[1], B.dlife)); }
    ['splatNorm', 'splatSoak', 'sprayNorm', 'spraySoak'].forEach((k, j) => BloodFx.set(row, k, B.don ? row.o.sp[j] : '0'));
  }
}
function bfxText() { setHeadshotFx(B.fx); setSplat(B.dcolor); return BloodFx.serialize(bfx); }
function renderCode() { if (!bfx) return; $('#b-codebox').textContent = bfxText().split(/\r?\n/).filter((l) => new RegExp('^\\s*(' + WHERE[B.where].join('|') + ')\\s').test(l)).map((l) => l.replace(/\s+/g, ' ')).join('\n'); }
function loadBfx(text, name) { bfx = BloodFx.parse(text); $('#bfx-file').textContent = 'bloodfx: ' + name; store.set('bfx', text); store.set('bfxName', name); renderCode(); }
$('#bfx-open').onclick = async () => { const f = await api.openFile({ title: 'Open bloodfx.dat', filters: [{ name: 'bloodfx', extensions: ['dat', 'txt'] }] }); if (f) loadBfx(new TextDecoder().decode(f.data), f.name); };
$('#b-showcode').onchange = (e) => ($('#b-codebox').style.display = e.target.checked ? '' : 'none');

// ---------------- core ----------------
async function useCore(r, label) {
  EFFECTS = {}; for (const e of await api.yptEffects()) EFFECTS[e.name] = e.layers;
  TEXLIST = r.textures; for (const k in TEX) delete TEX[k];
  coreReady = true; $('#ypt-file').textContent = 'core: ' + label;
  if (!EFFECTS[B.fx]) B.fx = 'blood_headshot';
  await setFx(B.fx, true);
}
async function loadDefaultCore() { $('#ypt-file').textContent = 'Loading core.ypt...'; try { await useCore(await api.yptLoadDefault(), 'built-in (clean)'); } catch (e) { $('#ypt-file').textContent = 'Error: ' + e.message; } }
$('#ypt-open').onclick = async () => { const f = await api.openFile({ title: 'Open core.ypt or mods .rpf', filters: [{ name: 'Particles', extensions: ['ypt', 'rpf'] }] }); if (!f) return; try { await useCore(await api.yptLoad(f.data), f.name); toast('core loaded'); } catch (e) { toast('Error: ' + e.message); } };
const users = (tex) => Object.keys(EFFECTS).filter((n) => EFFECTS[n].some((l) => l.textures.includes(tex))).length;
async function decodeTex(name) {
  if (TEX[name] !== undefined) return TEX[name];
  const t = TEXLIST.find((x) => x.name === name); if (!t) return (TEX[name] = null);
  const rgba = DXT.decode(t.fmt, await api.yptTop(name), t.w, t.h); if (!rgba) return (TEX[name] = null);
  const grid = KNOWN_GRID[name] || detectGrid(rgba, t.w, t.h);
  return (TEX[name] = { rgba, w: t.w, h: t.h, grid, fmt: t.fmt });
}
function detectGrid(px, w, h) {
  const colFill = (x) => { let n = 0, k = 0; for (let y = 0; y < h; y += 2, k++) if (px[(y * w + x) * 4 + 3] > 8) n++; return n / k; };
  const rowFill = (y) => { let n = 0, k = 0; for (let x = 0; x < w; x += 2, k++) if (px[(y * w + x) * 4 + 3] > 8) n++; return n / k; };
  const best = (n, fill) => { for (const k of [8, 7, 6, 5, 4, 3, 2]) { let worst = 0; for (let i = 1; i < k; i++) { const p = Math.round(n * i / k); let m = 1; for (let d = -2; d <= 1; d++) m = Math.min(m, fill(Math.max(0, Math.min(n - 1, p + d)))); worst = Math.max(worst, m); } if (worst <= 0.04) { let mid = 0; for (let i = 0; i < k; i++) mid += fill(Math.min(n - 1, Math.round(n * (i + 0.5) / k))); if (mid / k > 0.02) return k; } } return 1; };
  return [best(w, colFill), best(h, rowFill)];
}

// ---------------- layers of the chosen effect ----------------
const NAMES = [[/seg|chunk|gib|bone|skull/, 'Chunks (3D)'], [/dust|drop/, 'Drops'], [/squib|spurt/, 'Spurt'], [/dir|spike|jet|string|stream/, 'Strings'], [/mist|cloud|splash|spray/, 'Mist / Splash'], [/smoke/, 'Smoke'], [/spark/, 'Sparks'], [/glow|flash|light/, 'Glow'], [/gloop|goo/, 'Gloop'], [/debris|rubble/, 'Debris']];
function layerName(l, i) { const base = layerBase(l, i); const E = EFFECTS[B.fx] || []; const same = E.map((x, j) => layerBase(x, j)).filter((x, j) => x === base && j < i).length; return same || E.some((x, j) => j > i && layerBase(x, j) === base) ? base + ' ' + (same + 1) : base; }
function layerBase(l, i) { if (!l.textures.length) return 'Model (3D)'; const n = l.particle.toLowerCase(); for (const [re, t] of NAMES) if (re.test(n)) return t; return 'Layer ' + (i + 1); }
const defL = () => ({ on: true, mode: 'keep', shape: 'confetti', color: '#c00000', amount: 6, psize: 1, glow: 0, tintOn: false, tint: '#ffffff', op: 1, size: 1 });
const LS = () => (B.layers[B.fx] ||= EFFECTS[B.fx].map(defL));
let SEL = 0; // selected layer index, or 'splat'
const IMGS = {}; // effect|index -> HTMLImageElement (not saved)
async function setFx(n, keep) {
  if (!EFFECTS || !EFFECTS[n]) return toast('This particle is not in the loaded core');
  B.fx = n; $('#fx-name').textContent = n; $$('#fx-quick .chip').forEach((c) => c.classList.toggle('on', c.textContent === n));
  const L = LS(); while (L.length < EFFECTS[n].length) L.push(defL());
  KF = await api.yptColours(n); if (!keep) SEL = 0; if (typeof SEL === 'number' && SEL >= EFFECTS[n].length) SEL = 0;
  await Promise.all(EFFECTS[n].flatMap((l) => l.textures.slice(0, 1).map(decodeTex)));
  saveB(); renderCode(); renderLayers(); rebuild();
}
function layerTex(i) { const l = EFFECTS[B.fx][i]; return l.textures[0] || null; }
// colour of a layer in game = texture x keyframe colour x emitter tint
function kfCol(i, edited) { const k = KF[i] && KF[i].n ? KF[i].rgba : [1, 1, 1, 1]; return edited ? [1, 1, 1, k[3]] : k; }
function tintCol(L) { const c = L.tintOn ? hex2rgb(L.tint).map((x) => x / 255) : [1, 1, 1]; return [...c, L.on ? L.op : 0]; }

// ---------------- image generation (the texture written into core.ypt) ----------------
function seeded(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function shadeHex(h, k) { const [r, g, b] = hex2rgb(h); return rgb2hex(r * k, g * k, b * k); }
function drawPiece(c, kind, x, y, s, ang, col, img) {
  c.save(); c.translate(x, y); c.rotate(ang);
  if (kind === 'confetti') { c.fillStyle = col; c.fillRect(-s * 0.5, -s * 0.28, s, s * 0.56); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(-s * 0.5, -s * 0.28, s, s * 0.14); }
  else if (kind === 'marbles') { const g = c.createRadialGradient(-s * 0.18, -s * 0.18, s * 0.05, 0, 0, s * 0.5); g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, col); g.addColorStop(1, shadeHex(col, 0.35)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, s * 0.5, 0, 7); c.fill(); }
  else if (kind === 'sparks') { const g = c.createLinearGradient(-s, 0, s * 0.6, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.7, col); g.addColorStop(1, '#ffffff'); c.strokeStyle = g; c.lineWidth = Math.max(1.5, s * 0.14); c.lineCap = 'round'; c.beginPath(); c.moveTo(-s, 0); c.lineTo(s * 0.6, 0); c.stroke(); }
  else if (kind === 'glitter') { c.fillStyle = col; c.beginPath(); for (let k = 0; k < 8; k++) { const r = k % 2 ? s * 0.12 : s * 0.5; const a = (k / 8) * Math.PI * 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, s * 0.08, 0, 7); c.fill(); }
  else if (kind === 'image' && img) { const k = s / Math.max(img.width, img.height); c.drawImage(img, -img.width * k / 2, -img.height * k / 2, img.width * k, img.height * k); }
  c.restore();
}
function genSheet(texName, L, img) {
  const base = TEX[texName]; if (!base) return null; const { w, h } = base; const [cols, rows] = base.grid;
  const cv = el('canvas', { width: w, height: h }); const c = cv.getContext('2d');
  if (L.mode === 'color') { c.putImageData(new ImageData(Recolor.recolor(base.rgba, L.color, 2.6, false), w, h), 0, 0); return cv; }
  if (L.mode === 'image' && !img) return null;
  const kind = L.mode === 'image' ? 'image' : L.shape;
  const cw = w / cols, ch = h / rows, N = cols * rows; const R = seeded(1234); const items = [];
  for (let k = 0; k < L.amount; k++) items.push({ a: R() * Math.PI * 2, d: 0.35 + R() * 0.65, rot: R() * 6.28, spin: (R() - 0.5) * 6, s: 0.6 + R() * 0.5, vy: R() });
  for (let f = 0; f < N; f++) {
    const t = N > 1 ? f / (N - 1) : 0.5; const cx = (f % cols) * cw + cw / 2, cy = Math.floor(f / cols) * ch + ch / 2;
    c.save(); c.beginPath(); c.rect((f % cols) * cw, Math.floor(f / cols) * ch, cw, ch); c.clip();
    const alpha = N > 1 ? Math.max(0, 1 - Math.pow(t, 1.6)) : 1; const spread = N > 1 ? 0.12 + 0.32 * t : 0.3; const ps = Math.min(cw, ch) * 0.22 * L.psize * (1 - 0.35 * t);
    for (const it of items) {
      const x = cx + Math.cos(it.a) * it.d * spread * cw, y = cy + Math.sin(it.a) * it.d * spread * ch + it.vy * t * ch * 0.12;
      if (L.glow > 0) { const gr = c.createRadialGradient(x, y, 0, x, y, ps * (1 + L.glow)); gr.addColorStop(0, L.color); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = alpha * 0.6 * Math.min(1, L.glow); c.fillStyle = gr; c.fillRect(x - ps * 3, y - ps * 3, ps * 6, ps * 6); }
      c.globalAlpha = alpha; drawPiece(c, kind, x, y, ps * it.s, it.rot + it.spin * t, L.color, img);
    }
    c.restore();
  }
  return cv;
}
let SHEETS = {}; // texture name -> canvas (edited)
function rebuild() {
  if (!coreReady || !EFFECTS[B.fx]) return; SHEETS = {}; const L = LS();
  EFFECTS[B.fx].forEach((l, i) => { const tx = layerTex(i); if (!tx || L[i].mode === 'keep' || !TEX[tx] || SHEETS[tx]) return; const s = genSheet(tx, L[i], IMGS[B.fx + '|' + i]); if (s) SHEETS[tx] = s; });
  const box = $('#sheets'); box.innerHTML = '';
  for (const [n, cv] of Object.entries(SHEETS)) { const v = el('canvas', { width: 300, height: Math.round(300 * cv.height / cv.width) }); v.getContext('2d').drawImage(cv, 0, 0, v.width, v.height); box.append(el('div', { class: 'sh', 'data-tip': n + ' — ' + cv.width + '×' + cv.height }, v, el('div', { class: 'nm' }, n))); }
  if (!box.children.length) box.append(el('div', { class: 'sub' }, 'No image changed — only colours / sizes are written.'));
  saveB(); renderCode(); drawPreview();
}
let rbRaf = 0; const later = () => { if (!rbRaf) rbRaf = requestAnimationFrame(() => { rbRaf = 0; rebuild(); }); };

// ---------------- layer list + editor ----------------
const thumbOf = (tx) => { const b = TEX[tx]; if (!b) return null; return (b.cv ||= (() => { const c = el('canvas', { width: b.w, height: b.h }); c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(b.rgba), b.w, b.h), 0, 0); return c; })()); };
function renderLayers() {
  const box = $('#bl-list'); box.innerHTML = ''; const L = LS(); const E = EFFECTS[B.fx];
  $('#ly-sub').textContent = E.length + ' layer' + (E.length === 1 ? '' : 's') + ' in ' + B.fx;
  E.forEach((l, i) => {
    const tx = l.textures[0]; const c = el('canvas', { width: 34, height: 34 }); const t = tx && thumbOf(tx); if (t) { const k = Math.min(34 / t.width, 34 / t.height); c.getContext('2d').drawImage(t, (34 - t.width * k) / 2, (34 - t.height * k) / 2, t.width * k, t.height * k); }
    const sw = el('label', { class: 'swl', 'data-tip': 'تشغيل / إطفاء هذي الطبقة في اللعبة', onclick: (e) => e.stopPropagation() }, el('input', { type: 'checkbox', ...(L[i].on ? { checked: '' } : {}), onchange: (e) => { L[i].on = e.target.checked; renderLayers(); rebuild(); } }), el('span'));
    const tag = !tx ? '3D model' : users(tx) > 1 ? 'shared ×' + users(tx) : 'own image';
    box.append(el('div', { class: 'bl' + (SEL === i ? ' on' : '') + (L[i].on ? '' : ' off'), onclick: () => { SEL = i; renderLayers(); drawPreview(); } }, c, el('div', { class: 'nm' }, el('b', {}, layerName(l, i)), el('small', {}, l.particle + (tx ? ' · ' + tx : ''))), el('span', { class: 'pill' + (tag === 'own image' ? ' ok' : '') }, tag), sw));
  });
  renderTabs(); renderEditor();
}
function renderEditor() {
  const box = $('#bl-edit'); box.innerHTML = ''; if (typeof SEL !== 'number') return;
  const i = SEL, l = EFFECTS[B.fx][i], L = LS()[i]; if (!l) return; const tx = l.textures[0]; const dec = tx && TEX[tx];
  const f = (label, tip, ...ctl) => el('div', { class: 'field', 'data-tip': tip }, el('label', {}, label), el('div', { class: 'ctl' }, ...ctl));
  const range = (k, min, max, step, fmt, img) => { const [r, v] = U.rng(L[k], min, max, step, fmt, (x) => { L[k] = x; img ? later() : (saveB(), drawPreview()); }); return [r, v]; };
  box.append(el('div', { class: 'h', style: 'font-size:12px;margin:4px 0' }, 'Edit · ' + layerName(l, i)));
  if (tx && dec) { // the image itself can be changed
    const modes = [['keep', 'Original', 'الصورة الأصلية بدون تغيير'], ['color', 'Colour', 'نفس الصورة بلونك'], ['shape', 'Shape', 'بدل الصورة: ورق / كرات / شرار / لمعة'], ['image', 'My image', 'صورتك في كل فريم']];
    const chips = el('div', { class: 'opt', style: 'margin-top:0' }); modes.forEach(([v, t, tip]) => chips.append(el('span', { class: 'chip' + (L.mode === v ? ' on' : ''), 'data-tip': tip, onclick: () => { L.mode = v; if (v === 'image' && !IMGS[B.fx + '|' + i]) pick.querySelector('input').click(); renderEditor(); later(); } }, t)));
    box.append(f('Image', 'الصورة داخل core.ypt', chips));
    const pick = el('label', { class: 'btn sm', style: L.mode === 'image' ? '' : 'display:none' }, 'Choose image', el('input', { type: 'file', accept: 'image/*', hidden: '', onchange: async (e) => { const fl = e.target.files[0]; e.target.value = ''; if (!fl) return; IMGS[B.fx + '|' + i] = await U.loadImg(fl); L.mode = 'image'; renderEditor(); later(); } }));
    box.append(pick);
    if (L.mode === 'shape') { const sc = el('div', { class: 'opt' }); [['confetti', 'Confetti'], ['marbles', 'Marbles'], ['sparks', 'Sparks'], ['glitter', 'Glitter']].forEach(([v, t]) => sc.append(el('span', { class: 'chip' + (L.shape === v ? ' on' : ''), onclick: () => { L.shape = v; renderEditor(); later(); } }, t))); box.append(sc); }
    if (L.mode !== 'keep') box.append(f('Image colour', 'لون الصورة نفسها', U.colorIn(L.color, (v) => { L.color = v; later(); })));
    if (L.mode === 'shape' || L.mode === 'image') { box.append(f('Amount', 'عدد القطع في كل فريم', ...range('amount', 1, 16, 1, (v) => v, true))); box.append(f('Piece size', 'حجم كل قطعة', ...range('psize', 0.3, 2.5, 0.05, (v) => v.toFixed(2) + 'x', true))); box.append(f('Glow', 'توهج حول القطع', ...range('glow', 0, 2, 0.05, (v) => v.toFixed(2), true))); }
    if (L.mode !== 'keep' && users(tx) > 1) box.append(el('div', { class: 'warn' }, `${tx} is used by ${users(tx)} effects in the game — changing the image changes all of them. Use Tint below if you only want to change this effect.`));
    if (KNOWN_GRID[tx] || dec.grid[0] * dec.grid[1] > 1) box.append(el('div', { class: 'sub', style: 'margin-top:6px' }, `${dec.w}×${dec.h} · ${dec.grid[0]}×${dec.grid[1]} frames`));
  } else if (tx) box.append(el('div', { class: 'sub' }, `${tx}: this image format (${(TEXLIST.find((x) => x.name === tx) || {}).fmt || '?'}) cannot be redrawn — colour / opacity / size still work.`));
  else box.append(el('div', { class: 'sub' }, '3D model layer — colour, opacity and size can be changed.'));
  const tchk = el('label', { class: 'chk' }, el('input', { type: 'checkbox', ...(L.tintOn ? { checked: '' } : {}), onchange: (e) => { L.tintOn = e.target.checked; saveB(); drawPreview(); } }), 'on');
  box.append(f('Tint (this effect only)', 'يلوّن هذي الطبقة في هذا الإيفكت بس — يضرب في لون الصورة (يشتغل أحسن على الصور البيضاء)', U.colorIn(L.tint, (v) => { L.tint = v; L.tintOn = true; tchk.querySelector('input').checked = true; saveB(); drawPreview(); }), tchk));
  box.append(f('Opacity', 'شفافية الطبقة', ...range('op', 0, 1, 0.05, (v) => Math.round(v * 100) + '%')));
  box.append(f('Layer size', 'حجم هذي الطبقة بس', ...range('size', 0.2, 4, 0.05, (v) => v.toFixed(2) + 'x')));
}

// ---------------- preview ----------------
const PVW = { play: true, t0: performance.now() };
function renderTabs() {
  const box = $('#bp-tabs'); box.innerHTML = ''; const E = EFFECTS[B.fx];
  E.forEach((l, i) => box.append(el('span', { class: SEL === i ? 'on' : '', 'data-tip': l.particle, onclick: () => { SEL = i; renderLayers(); drawPreview(); } }, layerName(l, i))));
  box.append(el('span', { class: SEL === 'splat' ? 'on' : '', 'data-tip': 'بقعة الدم على الجدار والأرض (bloodfx.dat)', onclick: () => { SEL = 'splat'; renderTabs(); renderEditor(); drawPreview(); } }, 'Splat'));
}
const toCv = (src, w, h) => { const c = el('canvas', { width: w, height: h }); c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(src), w, h), 0, 0); return c; };
function multiply(cv, col) { // image x colour (rgb 0..1, alpha 0..1)
  const c = el('canvas', { width: cv.width, height: cv.height }), x = c.getContext('2d'); x.drawImage(cv, 0, 0); const id = x.getImageData(0, 0, c.width, c.height), d = id.data;
  for (let i = 0; i < d.length; i += 4) { d[i] *= col[0]; d[i + 1] *= col[1]; d[i + 2] *= col[2]; d[i + 3] *= Math.min(1, col[3]); }
  x.putImageData(id, 0, 0); return c;
}
function modelImg(col) { const c = el('canvas', { width: 256, height: 256 }), x = c.getContext('2d'); const R = seeded(3); x.fillStyle = rgb2hex(col[0] * 255, col[1] * 255, col[2] * 255); x.globalAlpha = Math.min(1, col[3]); for (let k = 0; k < 9; k++) { x.beginPath(); const a = R() * 6.28, d = R() * 70; x.ellipse(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 14 + R() * 18, 10 + R() * 12, R() * 3, 0, 7); x.fill(); } x.globalAlpha = 1; x.fillStyle = 'rgba(255,255,255,.5)'; x.font = '15px Segoe UI'; x.textAlign = 'center'; x.fillText('3D model (colour only)', 128, 244); return c; }
function splatImg(hex) { const c = el('canvas', { width: 256, height: 256 }), x = c.getContext('2d'); const R = seeded(7); x.fillStyle = hex; x.beginPath(); x.ellipse(128, 128, 70, 62, 0, 0, 7); x.fill(); for (let i = 0; i < 14; i++) { const a = R() * 6.28, d = 70 + R() * 40, s = 6 + R() * 14; x.beginPath(); x.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, s, 0, 7); x.fill(); } return c; }
function fitDraw(cv, img) {
  const c = cv.getContext('2d'); const W = (cv.width = cv.clientWidth * 2), H = (cv.height = cv.clientHeight * 2); c.clearRect(0, 0, W, H); if (!img) return;
  const k = Math.min((W - 20) / img.width, (H - 20) / img.height); c.imageSmoothingEnabled = k < 1; c.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k);
}
let pRaf = 0; function drawPreview() { if (!pRaf) pRaf = requestAnimationFrame(() => { pRaf = 0; paintPreview(); }); }
let last = {};
function paintPreview() {
  if (!coreReady || !EFFECTS[B.fx]) return; let before = null, after = null, grid = null, name = '', size = 1;
  if (SEL === 'splat') { before = splatImg('#320000'); after = splatImg(B.dcolor); name = 'bloodfx.dat — splat colour'; }
  else {
    const i = SEL, l = EFFECTS[B.fx][i], L = LS()[i]; const tx = l.textures[0]; const t = tx && TEX[tx]; size = B.size * L.size;
    const tc = tintCol(L);
    if (t) { const orig = thumbOf(tx); const edited = SHEETS[tx]; before = multiply(orig, kfCol(i, false)); const src = edited || orig; const k = kfCol(i, !!edited); after = multiply(src, [k[0] * tc[0], k[1] * tc[1], k[2] * tc[2], k[3] * tc[3]]); grid = t.grid; name = l.particle + ' · ' + tx; }
    else { const k = kfCol(i, false); before = modelImg(k); after = modelImg([k[0] * tc[0], k[1] * tc[1], k[2] * tc[2], k[3] * tc[3]]); name = l.particle + (tx ? ' · ' + tx + ' (format cannot be shown)' : ' · 3D model'); }
  }
  fitDraw($('#bp-before'), before); fitDraw($('#bp-after'), after); last = { before, after, grid, size };
  $('#bp-name').textContent = name; $('#bp-info').textContent = after ? after.width + ' × ' + after.height + (grid && grid[0] * grid[1] > 1 ? ' · ' + grid[0] + '×' + grid[1] + ' frames' : '') : '';
}
(function frames(now) {
  if (U.active('bloodfx') && B.mode !== 'quick' && coreReady) {
    const { before, after, grid, size } = last;
    for (const [cv, img, sz] of [[$('#bp-fb'), before, 1], [$('#bp-fa'), after, size || 1]]) {
      const c = cv.getContext('2d'); const W = (cv.width = cv.clientWidth * 2), H = (cv.height = cv.clientHeight * 2); c.clearRect(0, 0, W, H); if (!img) continue;
      if (grid && grid[0] * grid[1] > 1) { const [cols, rows] = grid; const N = cols * rows; const fr = PVW.play ? Math.floor(((now - PVW.t0) / 1000) * 24) % (N + 8) : 0; if (fr >= N) continue; const cw = img.width / cols, ch = img.height / rows; const k = Math.min(W / cw, H / ch) * 0.6 * Math.min(1.6, sz); c.drawImage(img, (fr % cols) * cw, Math.floor(fr / cols) * ch, cw, ch, (W - cw * k) / 2, (H - ch * k) / 2, cw * k, ch * k); }
      else { const k = Math.min(W / img.width, H / img.height) * 0.6 * Math.min(1.6, sz); c.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k); }
    }
  }
  requestAnimationFrame(frames);
})(0);
$('#bp-play').onclick = () => { PVW.play = !PVW.play; $('#bp-play').textContent = PVW.play ? 'Pause' : '▶ Play'; };

// ---------------- effect picker / global ----------------
picker($('#fx-pick'), $('#fx-menu'), $('#fx-search'), (q) => { const names = (EFFECTS ? Object.keys(EFFECTS) : PTFX).filter((n) => !q || n.toLowerCase().includes(q)); names.sort((a, b) => (/blood/.test(b) - /blood/.test(a)) || a.localeCompare(b)); return names.map((n) => [n, n, EFFECTS && EFFECTS[n] ? EFFECTS[n].length + ' layers' : '', n === B.fx]); }, (n) => setFx(n));
QUICKFX.forEach((n) => $('#fx-quick').append(el('span', { class: 'chip', onclick: () => setFx(n) }, n)));
U.seg($('#b-where'), (v) => { B.where = v; saveB(); renderCode(); toast(v === 'head' ? 'Your particle → headshots only' : v === 'body' ? 'Your particle → body hits' : 'Your particle → every hit (head + body)'); });
U.seg($('#b-where'), () => {}).set(B.where);
bindSlider('b-size', 0.3, 4, 0.05, B.size, (v) => v.toFixed(2) + 'x', (v) => { B.size = v; saveB(); drawPreview(); });
$('#d-color').value = B.dcolor; $('#d-color').oninput = () => { B.dcolor = $('#d-color').value; saveB(); renderCode(); drawPreview(); };
bindSlider('d-size', 0.2, 4, 0.05, B.dsize, (v) => v.toFixed(2) + 'x', (v) => { B.dsize = v; saveB(); renderCode(); });
bindSlider('d-life', 0.1, 5, 0.05, B.dlife, (v) => v.toFixed(2) + 'x', (v) => { B.dlife = v; saveB(); renderCode(); });
$('#d-on').checked = B.don; $('#d-on').onchange = (e) => { B.don = e.target.checked; saveB(); renderCode(); };
U.seg($('#bx-mode'), (v) => { B.mode = v; $('#bx-pro').style.display = v === 'pro' ? '' : 'none'; $('#bx-quick').style.display = v === 'quick' ? '' : 'none'; if (v === 'pro') drawPreview(); });

// ---------------- build ----------------
U.onPage('bloodfx', drawPreview); addEventListener('resize', drawPreview);
U.progressFns.add((d) => { if (U.active('bloodfx')) status('#pk-status', `Working... ${d.i}/${d.n} — ${d.name}`); });
const TESTCOL = ['#ff0000', '#00ff00', '#0060ff', '#ffff00', '#ff00ff', '#00ffff', '#ff8000', '#ffffff'];
async function build(test) {
  if (!coreReady) return toast('core.ypt is still loading');
  const dir = await api.pickFolder('Save the pack to...'); if (!dir) return;
  const E = EFFECTS[B.fx]; let L = LS(); let sheets = SHEETS; let dcol = B.dcolor;
  if (test) { // every layer its own colour so you can see which is which in game
    L = E.map((l, i) => ({ ...defL(), mode: l.textures[0] && TEX[l.textures[0]] ? 'color' : 'keep', color: TESTCOL[i % TESTCOL.length], tintOn: !(l.textures[0] && TEX[l.textures[0]]), tint: TESTCOL[i % TESTCOL.length] }));
    sheets = {}; E.forEach((l, i) => { const tx = l.textures[0]; if (L[i].mode === 'color' && !sheets[tx]) sheets[tx] = genSheet(tx, L[i]); }); dcol = '#ffff00';
  }
  try {
    $('#pk-build').disabled = $('#pk-test').disabled = true;
    const textures = Object.entries(sheets).filter(([, cv]) => cv).map(([name, cv]) => ({ name, rgba: new Uint8Array(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data.buffer) }));
    const layers = [], tints = [], zooms = [];
    E.forEach((l, i) => {
      const s = L[i]; const tx = l.textures[0];
      if (tx && sheets[tx]) layers.push({ effect: B.fx, index: i, rgb: [1, 1, 1] }); // image now carries the colour
      const c = s.tintOn ? hex2rgb(s.tint).map((x) => x / 255) : [1, 1, 1]; const a = s.on ? s.op : 0;
      if (s.tintOn || a !== 1) tints.push({ effect: B.fx, index: i, rgb: c, a });
      if (s.size !== 1 || B.size !== 1) zooms.push({ effect: B.fx, index: i, mul: s.size * B.size });
    });
    const keepD = B.dcolor; B.dcolor = dcol; const text = bfxText(); B.dcolor = keepD;
    const r = await api.packBuild({ dir, name: test ? '980-Test' : $('#pk-name').value, textures, layers, tints, zooms, bloodfx: text });
    status('#pk-status', `${r.out.map((p) => p.split(/[\\/]/).pop()).join(' + ')} — ${r.textures} image(s), ${tints.length} tint(s), ${zooms.length} size(s)`, 'ok'); api.openPath(r.out[0]);
    if (test) toast('Test pack: ' + E.map((l, i) => layerName(l, i) + ' = ' + ['red', 'green', 'blue', 'yellow', 'magenta', 'cyan', 'orange', 'white'][i % 8]).join(' · ') + ' · splat = yellow');
  } catch (e) { status('#pk-status', 'Error: ' + e.message, 'err'); }
  $('#pk-build').disabled = $('#pk-test').disabled = false;
  renderCode();
}
$('#pk-build').onclick = () => build(false);
$('#pk-test').onclick = () => build(true);

window.BloodBoot = async () => {
  B.mode = 'quick';
  PTFX = JSON.parse(await api.dataFile('ptfx_core.json'));
  const sb = store.get('bfx'); if (sb) loadBfx(sb, store.get('bfxName', 'bloodfx.dat')); else loadBfx(await api.dataFile('bloodfx_default.dat'), 'bloodfx.dat (default)');
  loadDefaultCore();
};
}
