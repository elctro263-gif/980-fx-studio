// 980 FX Studio — Kill Effect (timecycle_mods), live screen like the game — © 980
{
const { $, $$, el, hex2rgb, rgb2hex, toast, status, store, api, row, rng, colorIn } = U;
let tcText = '', tcMod = store.get('tcMod', 'hud_def_desat_cold_kill'), tcPath = store.get('tcPath', null); const tcOrig = {}; let live = {};
const params = () => Timecycle.params(tcText, tcMod) || {};
const has = (k) => live[k] !== undefined || params()[k] !== undefined;
const P = (k, d) => (live[k] !== undefined ? live[k] : params()[k] ? params()[k][0] : d);
function writeVals(vals) { live = {}; tcText = Timecycle.write(tcText, tcMod, vals); clearTimeout(writeVals.t); writeVals.t = setTimeout(() => store.set('tc', tcText), 400); $('#k-code').value = blockText(); $('#tc-state').textContent = 'Unsaved changes'; $('#tc-state').style.color = 'var(--warn)'; drawKill(); }
const blockText = () => { const m = tcText.match(new RegExp(`<modifier name="${tcMod}"[^>]*?(/>|>[\\s\\S]*?</modifier>)`)); return m ? m[0] : ''; };
// ---------- controls (each one is a real timecycle_mods value) ----------
const KCOL = [['postfx_correct_col', 'Screen colour', 'لون الشاشة كلها (يضرب في الألوان)'], ['postfx_vignetting_col', 'Edge colour', 'لون حواف الشاشة'], ['postfx_shift_col', 'Shadow colour', 'لون يندمج في الأماكن الغامقة'], ['postfx_grad_top_col', 'Top colour', 'لون أعلى الشاشة'], ['postfx_grad_bottom_col', 'Bottom colour', 'لون أسفل الشاشة']];
const KMAIN = [['postfx_desaturation', 'Colour strength', 'قوة الألوان - 0 أبيض وأسود، 1 عادي، أكثر = ألوان أقوى', 0, 3, 0.01, 1], ['postfx_exposure', 'Brightness', 'السطوع (exposure)', -3, 3, 0.05, 0], ['postfx_vignetting_intensity', 'Edge strength', 'قوة الحواف', 0, 1, 0.01, 0], ['postfx_intensity_bloom', 'Glow (bloom)', 'توهج الأماكن الفاتحة', 0, 5, 0.05, 0], ['postfx_noise', 'Noise', 'تشويش', 0, 1, 0.01, 0], ['screen_blur_intensity', 'Blur', 'تغبيش الشاشة', 0, 1, 0.01, 0]];
const KMORE = [['postfx_vignetting_radius', 'Edge size', 'حجم الحواف - أكبر يدخل أكثر', 0, 20, 0.1, 5], ['postfx_vignetting_contrast', 'Edge softness', 'حدة الحواف', 0, 1, 0.01, 0.2], ['postfx_correct_cutoff', 'Screen colour range', 'لين وين يوصل لون الشاشة', 0, 3, 0.01, 0], ['postfx_shift_cutoff', 'Shadow colour range', 'لين وين يوصل لون الظلال', 0, 3, 0.01, 1], ['postfx_bright_pass_thresh', 'Glow threshold', 'من أي سطوع يبدأ التوهج', 0, 3, 0.01, 1], ['postfx_scanlineintensity', 'Scanlines', 'خطوط', 0, 1, 0.01, 0], ['chrom_aberration_coeff', 'Colour split', 'انقسام الألوان على الأطراف', 0, 1, 0.01, 0], ['lens_dist_coeff', 'Lens bend', 'انحناء العدسة', -1, 1, 0.01, 0], ['blur_vignetting_intensity', 'Edge blur', 'تغبيش الحواف', 0, 1, 0.01, 0], ['postfx_noise_size', 'Noise size', 'حجم التشويش', 0, 5, 0.05, 1]];
function colorRow(prefix, label, t) {
  const p = params(); const on = p[prefix + '_r'] || p[prefix + '_g'] || p[prefix + '_b'];
  const r = P(prefix + '_r', 1), g = P(prefix + '_g', 1), b = P(prefix + '_b', 1); const mx = Math.max(r, g, b, 0.001);
  const col = colorIn(rgb2hex(r / mx * 255, g / mx * 255, b / mx * 255), () => set(false), () => set(true));
  const [si, sv] = rng(on ? mx : 1, 0, 3, 0.01, (v) => v.toFixed(2), () => set(false), () => set(true));
  const chk = el('input', { type: 'checkbox', ...(on ? { checked: '' } : {}), onchange: () => { if (chk.checked) set(true); else { writeVals({ [prefix + '_r']: null, [prefix + '_g']: null, [prefix + '_b']: null }); renderKill(); } } });
  function set(end) { chk.checked = true; $('#k-preset').value = ''; const [R, G, B] = hex2rgb(col.value); const s = +si.value; const vals = { [prefix + '_r']: R / 255 * s, [prefix + '_g']: G / 255 * s, [prefix + '_b']: B / 255 * s }; if (end) writeVals(vals); else { Object.assign(live, vals); drawKill(); } }
  return row(label, t + ' - الصح = مفعل', el('label', { class: 'chk' }, chk), col, si, sv);
}
function sliderRow([key, label, t, min, max, step, def]) { const [i, v] = rng(P(key, def), min, max, step, (x) => (+x).toFixed(2), (x) => { live[key] = x; drawKill(); }, (x) => { $('#k-preset').value = ''; writeVals({ [key]: x }); }); return row(label + (has(key) ? '' : ' ·'), t + (has(key) ? '' : ' (مو موجود في الفلتر - لو حركته ينضاف)'), i, v); }
function renderKill() {
  if (!tcText) return; tcOrig[tcMod] ||= params();
  const f = $('#k-form'); f.innerHTML = ''; KCOL.slice(0, 3).forEach(([k, l, t]) => f.append(colorRow(k, l, t))); KMAIN.forEach((s) => f.append(sliderRow(s)));
  const f2 = $('#k-form2'); f2.innerHTML = ''; KCOL.slice(3).forEach(([k, l, t]) => f2.append(colorRow(k, l, t))); KMORE.forEach((s) => f2.append(sliderRow(s)));
  $('#k-code').value = blockText(); drawKill();
}
async function loadTc(text, name, path) {
  tcText = Timecycle.clean(text); tcPath = path || null; store.set('tc', tcText); store.set('tcName', name); store.set('tcPath', tcPath); $('#tc-file').textContent = name;
  $('#tc-state').textContent = path ? 'Your file' : 'Built-in file'; $('#tc-state').style.color = '';
  const sel = $('#tc-mod'); sel.innerHTML = ''; const mods = Timecycle.list(tcText); if (!mods.includes(tcMod)) tcMod = mods.includes('hud_def_desat_cold_kill') ? 'hud_def_desat_cold_kill' : mods[0];
  mods.forEach((m) => { const o = el('option', { value: m }, m + (m === 'hud_def_desat_cold_kill' ? '  (kill)' : '')); if (m === tcMod) o.selected = true; sel.append(o); });
  for (const k in tcOrig) delete tcOrig[k]; renderKill();
}
$('#tc-mod').onchange = () => { tcMod = $('#tc-mod').value; store.set('tcMod', tcMod); live = {}; renderKill(); };
$('#tc-open').onclick = async () => { const f = await api.openFile({ title: 'Open timecycle_mods', filters: [{ name: 'XML', extensions: ['xml'] }] }); if (f) loadTc(new TextDecoder().decode(f.data), f.name, f.path); };
async function saveAs() { const p = await api.saveFile({ title: 'Save timecycle', defaultName: store.get('tcName', 'timecycle_mods_4.xml').replace(/ \(.*\)$/, ''), filters: [{ name: 'XML', extensions: ['xml'] }], data: new TextEncoder().encode(tcText) }); if (p) { tcPath = p; store.set('tcPath', p); $('#tc-state').textContent = 'Saved'; $('#tc-state').style.color = 'var(--ok)'; toast('Saved: ' + p); } }
$('#tc-save').onclick = async () => {
  if (!tcPath) return saveAs();
  await api.writeFile({ file: tcPath, text: tcText, backup: true }); const back = await api.readText(tcPath); const ok = back === tcText;
  $('#tc-state').textContent = ok ? 'Verified' : 'Mismatch'; $('#tc-state').style.color = ok ? 'var(--ok)' : '#ff6b73'; toast(ok ? 'Saved & verified: ' + tcPath : 'Saved, but the file on disk differs', ok ? 'success' : 'error');
};
$('#tc-saveas').onclick = saveAs;
$('#k-reset').onclick = () => { const o = tcOrig[tcMod]; if (!o) return; const vals = {}; for (const k in params()) vals[k] = null; for (const k in o) vals[k] = o[k][0]; writeVals(vals); $('#k-preset').value = ''; renderKill(); };
$('#k-showcode').onchange = (e) => ($('#k-codewrap').style.display = e.target.checked ? '' : 'none');
$('#k-code-apply').onclick = () => { const cur = blockText(); const nw = $('#k-code').value; if (!/^<modifier name="/.test(nw.trim())) return toast('Code must start with <modifier name="...">', 'error'); tcText = tcText.replace(cur, nw.trim()); store.set('tc', tcText); renderKill(); toast('Code applied'); };
// presets: real timecycle_mods values for the selected filter
const C = (p, r, g, b) => ({ [p + '_r']: r, [p + '_g']: g, [p + '_b']: b });
const KPRE = [
  ['980 · Blood Red', { ...C('postfx_correct_col', 1.35, 0.25, 0.25), ...C('postfx_vignetting_col', 0.45, 0, 0), postfx_vignetting_intensity: 0.55, postfx_desaturation: 0.55, postfx_exposure: 0.1, postfx_intensity_bloom: 0.6 }],
  ['980 · Black & White', { postfx_desaturation: 0, ...C('postfx_vignetting_col', 0, 0, 0), postfx_vignetting_intensity: 0.45, postfx_exposure: 0.12, postfx_intensity_bloom: 0.3 }],
  ['980 · Ice Blue', { ...C('postfx_correct_col', 0.55, 0.8, 1.35), ...C('postfx_vignetting_col', 0, 0.08, 0.3), postfx_vignetting_intensity: 0.45, postfx_desaturation: 0.5 }],
  ['980 · Gold', { ...C('postfx_correct_col', 1.3, 1.05, 0.45), ...C('postfx_vignetting_col', 0.25, 0.12, 0), postfx_vignetting_intensity: 0.4, postfx_desaturation: 0.8, postfx_intensity_bloom: 0.8 }],
  ['980 · Purple', { ...C('postfx_correct_col', 1.05, 0.5, 1.35), ...C('postfx_vignetting_col', 0.2, 0, 0.3), postfx_vignetting_intensity: 0.5, postfx_desaturation: 0.7 }],
  ['980 · Toxic Green', { ...C('postfx_correct_col', 0.5, 1.35, 0.5), ...C('postfx_vignetting_col', 0, 0.2, 0), postfx_vignetting_intensity: 0.45, postfx_desaturation: 0.6 }],
  ['980 · Dark Shock', { postfx_desaturation: 0.25, postfx_exposure: -0.35, ...C('postfx_vignetting_col', 0, 0, 0), postfx_vignetting_intensity: 0.85, postfx_noise: 0.15 }],
  ['980 · Clean (no colour)', { ...C('postfx_correct_col', null, null, null), ...C('postfx_vignetting_col', null, null, null), ...C('postfx_shift_col', null, null, null), postfx_vignetting_intensity: null, postfx_desaturation: 1, postfx_exposure: 0, postfx_intensity_bloom: null, postfx_noise: null }],
];
const kp = $('#k-preset'); kp.append(el('option', { value: '' }, 'Custom')); KPRE.forEach((p, i) => kp.append(el('option', { value: i }, p[0])));
kp.onchange = () => { const p = KPRE[kp.value]; if (!p || !tcText) return;
  const clean = { postfx_desaturation: 1, postfx_exposure: 0, postfx_vignetting_intensity: null, postfx_intensity_bloom: null, postfx_noise: null, screen_blur_intensity: null };
  KCOL.forEach(([k]) => Object.assign(clean, C(k, null, null, null))); writeVals({ ...clean, ...p[1] }); renderKill(); flash(); toast(p[0] + ' applied to ' + tcMod); };
// ---------- preview: same order as the game's post-processing ----------
let KW = 800, KH = 452; let srcHDR = null, base = null, kRaf = 0, kAmt = 1, scene = 'day', userShot = null, ksrc = 'game';
const BEF = el('canvas', { width: KW, height: KH }), AFT = el('canvas', { width: KW, height: KH });
// the preview keeps the picture's own shape (about 0.4 MP, sides divisible by 4 for the glow pass)
function setSize(a) { KW = Math.max(8, Math.round(Math.sqrt(400000 * a) / 4) * 4); KH = Math.max(8, Math.round(KW / a / 4) * 4); for (const c of [BEF, AFT]) { c.width = KW; c.height = KH; } blurCv.width = KW / 4; blurCv.height = KH / 4; }
// filmic (Uncharted 2 / GTA) curve
const filmic = (x, A, B, C, D, E, F) => ((x * (A * x + C * B) + D * E) / (x * (A * x + B) + D * F)) - E / F;
const DEF = { a: 0.22, b: 0.3, c: 0.1, d: 0.2, e: 0.01, f: 0.3, w: 4 }; // game default (unmodified) curve
const toLin = (v) => Math.pow(v, 2.2), toSrgb = (v) => Math.pow(Math.max(0, Math.min(1, v)), 1 / 2.2);
// screenshot is already tonemapped with the default curve -> undo it to get the scene light (HDR)
function invDefault() {
  const N = 4096, MAX = 24, ws = filmic(DEF.w, DEF.a, DEF.b, DEF.c, DEF.d, DEF.e, DEF.f); const xs = new Float32Array(N), ys = new Float32Array(N);
  for (let i = 0; i < N; i++) { xs[i] = (i / (N - 1)) * MAX; ys[i] = filmic(xs[i], DEF.a, DEF.b, DEF.c, DEF.d, DEF.e, DEF.f) / ws; }
  const lut = new Float32Array(256); let j = 0; for (let v = 0; v < 256; v++) { const y = toLin(v / 255) * 0.999; while (j < N - 1 && ys[j] < y) j++; lut[v] = xs[j]; } return lut;
}
const INV = invDefault();
function prepScene(img) {
  setSize((img.naturalWidth || img.width) / (img.naturalHeight || img.height));
  const c = el('canvas', { width: KW, height: KH }), x = c.getContext('2d');
  const k = Math.max(KW / img.width, KH / img.height); x.drawImage(img, (KW - img.width * k) / 2, (KH - img.height * k) / 2, img.width * k, img.height * k);
  if (ksrc === 'night') { x.globalCompositeOperation = 'multiply'; x.fillStyle = '#2a3354'; x.fillRect(0, 0, KW, KH); x.globalCompositeOperation = 'lighter'; const R = (s) => { s = Math.sin(s) * 43758.5; return s - Math.floor(s); }; for (let i = 0; i < 40; i++) { const g = x.createRadialGradient(R(i) * KW, KH * (0.3 + R(i + 9) * 0.5), 0, R(i) * KW, KH * (0.3 + R(i + 9) * 0.5), 18); g.addColorStop(0, 'rgba(255,210,140,.9)'); g.addColorStop(1, 'rgba(255,210,140,0)'); x.fillStyle = g; x.fillRect(0, 0, KW, KH); } x.globalCompositeOperation = 'source-over'; }
  base = x.getImageData(0, 0, KW, KH); const d = base.data; srcHDR = new Float32Array(KW * KH * 3);
  for (let p = 0, i = 0; p < KW * KH; p++, i += 4) { srcHDR[p * 3] = INV[d[i]]; srcHDR[p * 3 + 1] = INV[d[i + 1]]; srcHDR[p * 3 + 2] = INV[d[i + 2]]; }
  BEF.getContext('2d').putImageData(base, 0, 0);
}
function drawKill() { if (kRaf || !srcHDR) return; kRaf = requestAnimationFrame(() => { kRaf = 0; renderK(kAmt); present(); }); }
const blurCv = el('canvas', { width: KW / 4, height: KH / 4 });
function renderK(k) {
  const cv = AFT; const c = cv.getContext('2d', { willReadFrequently: true });
  const sat = P('postfx_desaturation', 1), exp = Math.pow(2, P('postfx_exposure', 0));
  const hasC = has('postfx_correct_col_r'), cc = [P('postfx_correct_col_r', 1), P('postfx_correct_col_g', 1), P('postfx_correct_col_b', 1)], ccut = P('postfx_correct_cutoff', 0);
  const hasS = has('postfx_shift_col_r'), sc = [P('postfx_shift_col_r', 0), P('postfx_shift_col_g', 0), P('postfx_shift_col_b', 0)], scut = Math.max(0.001, P('postfx_shift_cutoff', 1));
  const thr = P('postfx_bright_pass_thresh', 1), bloom = P('postfx_intensity_bloom', 0);
  const A = P('postfx_tonemap_filmic_a', DEF.a), Bf = P('postfx_tonemap_filmic_b', DEF.b), C = P('postfx_tonemap_filmic_c', DEF.c), D = P('postfx_tonemap_filmic_d', DEF.d), E = P('postfx_tonemap_filmic_e', DEF.e), F = P('postfx_tonemap_filmic_f', DEF.f), W = P('postfx_tonemap_filmic_w', DEF.w);
  const ws = filmic(W, A, Bf, C, D, E, F) || 1;
  const vi = P('postfx_vignetting_intensity', 0), vr = P('postfx_vignetting_radius', 5), vcon = P('postfx_vignetting_contrast', 0.2), vc = [P('postfx_vignetting_col_r', 0), P('postfx_vignetting_col_g', 0), P('postfx_vignetting_col_b', 0)];
  const gT = has('postfx_grad_top_col_r') ? [P('postfx_grad_top_col_r', 1), P('postfx_grad_top_col_g', 1), P('postfx_grad_top_col_b', 1)] : null, gB = has('postfx_grad_bottom_col_r') ? [P('postfx_grad_bottom_col_r', 1), P('postfx_grad_bottom_col_g', 1), P('postfx_grad_bottom_col_b', 1)] : null;
  const nz = P('postfx_noise', 0), nzs = Math.max(0.2, P('postfx_noise_size', 1)), scan = P('postfx_scanlineintensity', 0), ca = P('chrom_aberration_coeff', 0) + P('chrom_aberration_coeff2', 0), ld = P('lens_dist_coeff', 0);
  const sblur = P('screen_blur_intensity', 0), bvi = P('blur_vignetting_intensity', 0), bvr = P('blur_vignetting_radius', 5);
  // 1) colour + exposure in scene light
  const N = KW * KH, hdr = new Float32Array(N * 3);
  for (let p = 0; p < N; p++) {
    let r = srcHDR[p * 3], g = srcHDR[p * 3 + 1], b = srcHDR[p * 3 + 2]; const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    r = l + (r - l) * sat; g = l + (g - l) * sat; b = l + (b - l) * sat;
    if (hasC) { const w = ccut > 0 ? Math.min(1, l / ccut) : 1; r *= 1 + (cc[0] - 1) * w; g *= 1 + (cc[1] - 1) * w; b *= 1 + (cc[2] - 1) * w; }
    if (hasS) { const t = Math.max(0, 1 - l / scut); r += sc[0] * t * l * 0.5 + (sc[0] * 0.04) * t; g += sc[1] * t * l * 0.5 + (sc[1] * 0.04) * t; b += sc[2] * t * l * 0.5 + (sc[2] * 0.04) * t; }
    hdr[p * 3] = Math.max(0, r * exp); hdr[p * 3 + 1] = Math.max(0, g * exp); hdr[p * 3 + 2] = Math.max(0, b * exp);
  }
  // 2) bloom: bright pass, blurred at quarter size, added back
  let bl = null;
  if (bloom > 0) {
    const bw = KW / 4, bh = KH / 4, id = new ImageData(bw, bh);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const p = (y * 4 * KW + x * 4) * 3; const o = (y * bw + x) * 4; for (let q = 0; q < 3; q++) id.data[o + q] = Math.min(255, Math.max(0, hdr[p + q] - thr) * 60); id.data[o + 3] = 255; }
    const t = el('canvas', { width: bw, height: bh }); t.getContext('2d').putImageData(id, 0, 0); const bx = blurCv.getContext('2d'); bx.clearRect(0, 0, bw, bh); bx.filter = 'blur(6px)'; bx.drawImage(t, 0, 0); bx.filter = 'none'; bl = bx.getImageData(0, 0, bw, bh).data;
  }
  // 3) tonemap + vignette + gradient + lens, then blend with the original by k (kill flash)
  const out = c.createImageData(KW, KH), o = out.data, src = base.data;
  const vRad = 1 / (1 + vr * 0.08), vSoft = 0.15 + (1 - Math.min(1, vcon)) * 0.85;
  for (let y = 0; y < KH; y++) for (let x = 0; x < KW; x++) {
    let u = x / KW - 0.5, v = y / KH - 0.5; const r2 = u * u + v * v;
    if (ld) { const f = 1 + ld * r2 * 1.5; u *= f; v *= f; }
    const sx = Math.min(KW - 1, Math.max(0, Math.round((u + 0.5) * KW))), sy = Math.min(KH - 1, Math.max(0, Math.round((v + 0.5) * KH)));
    const off = Math.round(ca * 12 * u);
    const pR = (sy * KW + Math.min(KW - 1, Math.max(0, sx + off))) * 3, pG = (sy * KW + sx) * 3, pB = (sy * KW + Math.min(KW - 1, Math.max(0, sx - off))) * 3;
    let r = hdr[pR], g = hdr[pG + 1], b = hdr[pB + 2];
    if (bl) { const bi = ((sy >> 2) * (KW / 4) + (sx >> 2)) * 4; r += bl[bi] / 60 * bloom * 0.6; g += bl[bi + 1] / 60 * bloom * 0.6; b += bl[bi + 2] / 60 * bloom * 0.6; }
    r = filmic(r, A, Bf, C, D, E, F) / ws; g = filmic(g, A, Bf, C, D, E, F) / ws; b = filmic(b, A, Bf, C, D, E, F) / ws;
    let R = toSrgb(r), G = toSrgb(g), Bc = toSrgb(b);
    if (gT || gB) { const t = (v + 0.5); const top = gT || [1, 1, 1], bot = gB || [1, 1, 1]; const m = [top[0] + (bot[0] - top[0]) * t, top[1] + (bot[1] - top[1]) * t, top[2] + (bot[2] - top[2]) * t]; R *= m[0]; G *= m[1]; Bc *= m[2]; }
    if (vi) { const d = Math.sqrt(r2) * 1.41; const t = Math.min(1, Math.max(0, (d - vRad) / vSoft)) * vi; R += (vc[0] - R) * t; G += (vc[1] - G) * t; Bc += (vc[2] - Bc) * t; }
    if (nz) { const n = (Math.random() - 0.5) * nz * (nzs > 1 ? 1 : nzs); R += n; G += n; Bc += n; }
    if (scan && (y & 3) < 2) { R *= 1 - scan * 0.35; G *= 1 - scan * 0.35; Bc *= 1 - scan * 0.35; }
    const i = (y * KW + x) * 4;
    o[i] = src[i] * (1 - k) + Math.max(0, Math.min(255, R * 255)) * k; o[i + 1] = src[i + 1] * (1 - k) + Math.max(0, Math.min(255, G * 255)) * k; o[i + 2] = src[i + 2] * (1 - k) + Math.max(0, Math.min(255, Bc * 255)) * k; o[i + 3] = 255;
  }
  c.putImageData(out, 0, 0);
  const blurAmt = (sblur * 6 + bvi * 4) * k;
  if (blurAmt > 0.2) { const t = el('canvas', { width: KW, height: KH }); const tx = t.getContext('2d'); tx.filter = `blur(${blurAmt}px)`; tx.drawImage(cv, 0, 0); if (sblur > 0) c.drawImage(t, 0, 0); else { const g = c.createRadialGradient(KW / 2, KH / 2, KH * 0.2 * (1 + bvr * 0.05), KW / 2, KH / 2, KW * 0.6); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); tx.filter = 'none'; tx.globalCompositeOperation = 'destination-in'; tx.fillStyle = g; tx.fillRect(0, 0, KW, KH); c.drawImage(t, 0, 0); } }
}

// ---------- the live screen ----------
const cv = $('#k-cv'); let view = 'after', split = 0.5;
function present() {
  const W = Math.max(200, cv.clientWidth), H = Math.max(120, cv.clientHeight); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const x = cv.getContext('2d'); const k = Math.min(W / KW, H / KH), dw = KW * k, dh = KH * k, ox = (W - dw) / 2, oy = (H - dh) / 2;
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  if (view === 'before') x.drawImage(BEF, ox, oy, dw, dh); else x.drawImage(AFT, ox, oy, dw, dh);
  if (view === 'split') { const sx = Math.round(W * split); x.save(); x.beginPath(); x.rect(0, 0, sx, H); x.clip(); x.drawImage(BEF, ox, oy, dw, dh); x.restore(); x.fillStyle = '#fff'; x.fillRect(sx - 1, 0, 2, H); x.font = '800 12px Segoe UI'; x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(sx - 64, H - 34, 58, 22); x.fillRect(sx + 6, H - 34, 50, 22); x.fillStyle = '#fff'; x.fillText('BEFORE', sx - 58, H - 18); x.fillText('AFTER', sx + 12, H - 18); }
}
new ResizeObserver(() => present()).observe(cv);
U.seg($('#k-view'), (v) => { view = v; present(); });
let sd = false; cv.addEventListener('mousedown', (e) => { if (view !== 'split') return; sd = true; split = Math.max(0.02, Math.min(0.98, (e.offsetX) / cv.clientWidth)); present(); });
addEventListener('mousemove', (e) => { if (!sd) return; const r = cv.getBoundingClientRect(); split = Math.max(0.02, Math.min(0.98, (e.clientX - r.left) / r.width)); present(); });
addEventListener('mouseup', () => (sd = false));
function flash() { const t0 = performance.now(); const step = (t) => { const e = (t - t0) / 1000; kAmt = e < 0.12 ? e / 0.12 : e < 0.9 ? 1 : Math.max(0, 1 - (e - 0.9) / 0.6); renderK(kAmt); present(); if (e < 1.5) requestAnimationFrame(step); else { kAmt = 1; renderK(1); present(); } }; requestAnimationFrame(step); }
$('#k-flash').onclick = flash;
$('#k-full').onclick = () => { $('#k-vp').classList.toggle('full'); present(); };
const sceneImg = new Image();
function srcImg() { if (ksrc === 'mine' && userShot) return userShot; if (ksrc === 'live' && window.CitizenSky) return CitizenSky.snapshot(800, 452); return sceneImg; }
function refreshScene() { const im = srcImg(); if (im && (im.width || im.naturalWidth)) { prepScene(im); drawKill(); } }
const ksel = $('#k-src');
ksel.onchange = () => { if (ksel.value === 'mine') { const i = el('input', { type: 'file', accept: 'image/*' }); i.onchange = () => { const f = i.files[0]; if (!f) { ksel.value = ksrc; return; } const im = new Image(); im.onload = () => { userShot = im; ksrc = 'mine'; refreshScene(); toast('Your screenshot is the preview now'); }; im.src = URL.createObjectURL(f); }; i.click(); setTimeout(() => { if (!userShot) ksel.value = ksrc; }, 400); return; } ksrc = ksel.value; refreshScene(); };
window.KillShow = () => refreshScene();
U.onPage('kill', () => refreshScene());
// a citizen import that holds timecycle_mods loads it here too
addEventListener('citizen-loaded', async (e) => { const m = (e.detail.mods || []); if (!m.length || store.get('tcPath')) return; let pick = null; for (const f of m) { const t = await api.readText(f.path); if (/hud_def_desat_cold_kill/.test(t)) { pick = [t, f]; break; } } if (!pick) pick = [await api.readText(m[0].path), m[0]]; loadTc(pick[0], pick[1].rel.split(/[\\/]/).pop(), pick[1].path); });
window.KillBoot = async () => {
  const jpg = await api.dataFile('kill_scene.jpg'); sceneImg.src = URL.createObjectURL(new Blob([jpg], { type: 'image/jpeg' }));
  sceneImg.onload = () => refreshScene();
  const st = store.get('tc'); const p = store.get('tcPath');
  if (p && (await api.exists(p))) loadTc(await api.readText(p), p.split(/[\\/]/).pop(), p);
  else if (st) loadTc(st, store.get('tcName', 'timecycle_mods_4.xml'));
  else loadTc(await api.dataFile('timecycle_default.xml'), 'timecycle_mods_4.xml (default)');
};
}
