// 980 FX Studio — Citizen Studio (sky colours + clouds texture, live 3D like the game) — © 980
{
  const { $, $$, el, hex2rgb, rgb2hex, toast, store, api, seg } = U;
  // ===================== DATA =====================
  // files: weather timecycle xml of the imported citizen { path, rel, text, orig, cycles }
  const CZ = { base: null, files: [], fi: -1, cycle: null, region: 'GLOBAL', sample: 0, all: false, n: 0 };
  const LIVE = {}; // values shown while a colour picker is still open
  const SW = [
    ['Sky Zenith', ['sky_zenith_col']], ['Zenith Transition', ['sky_zenith_transition_col']], ['East Horizon', ['sky_azimuth_east_col', 'sky_east_horizon_col']],
    ['Horizon Transition', ['sky_azimuth_transition_col']], ['West Horizon', ['sky_azimuth_west_col', 'sky_west_horizon_col']], ['Cloud Mid', ['sky_cloud_mid_col']],
    ['Cloud Base', ['sky_cloud_base_col']], ['Cloud Shadow', ['sky_cloud_shadow_col']], ['Small Clouds', ['sky_small_cloud_col']],
  ];
  const DENS = ['sky_cloud_density_mult', 'sky_cloud_overall_strength'];
  const cur = () => CZ.files[CZ.fi];
  const regions = () => { const f = cur(); const c = f && Weather.cycles(f.text).find((x) => x.name === CZ.cycle); return c ? c.regions.map((r) => r.name) : []; };
  const P = (reg = CZ.region) => (cur() ? Weather.params(cur().text, CZ.cycle, reg) : {});
  function val(tag, def, reg = CZ.region) {
    if (LIVE[tag] !== undefined) return LIVE[tag]; const a = P(reg)[tag];
    return a ? a[Math.min(CZ.sample, a.length - 1)] : def;
  }
  const has = (tag) => !!P()[tag];
  const baseOf = (cands) => cands.find((b) => has(b + '_r')) || cands[0];
  // write values: selected time (Manual) or every time (All) — in this region, or both regions when synced
  function writeVals(vals) {
    const f = cur(); if (!f) return toast('Import Citizen first', 'error');
    const regs = $('#cz-sync').checked ? regions() : [CZ.region];
    for (const reg of regs) {
      const p = Weather.params(f.text, CZ.cycle, reg); const n = Math.max(1, CZ.n); const upd = {}, add = {};
      for (const k in vals) { if (p[k]) { const a = p[k].slice(); if (CZ.all) a.fill(vals[k]); else a[Math.min(CZ.sample, a.length - 1)] = vals[k]; upd[k] = a; } else add[k] = Array(n).fill(vals[k]); }
      f.text = Weather.write(f.text, CZ.cycle, reg, upd); if (Object.keys(add).length) f.text = addTags(f.text, CZ.cycle, reg, add);
    }
    for (const k in LIVE) delete LIVE[k];
    f.changed = f.text !== f.orig; SKY.dirty = true; renderAtmos(); renderTable();
  }
  function addTags(text, cycle, reg, add) {
    const cyc = Weather.cycles(text).find((c) => c.name === cycle); const r = cyc && cyc.regions.find((x) => x.name === reg); if (!r) return text;
    const block = text.slice(r.start, r.end); const i = block.lastIndexOf('</region>'); const ind = (block.match(/\n([ \t]+)</) || [, '\t\t\t'])[1];
    const lines = Object.entries(add).map(([k, a]) => `${ind}<${k}>${a.map((v) => (+v).toFixed(6)).join(' ')}</${k}>\r\n`).join('');
    return text.slice(0, r.start) + block.slice(0, i) + lines + block.slice(i) + text.slice(r.end);
  }
  const toHex = (a) => rgb2hex(Math.min(1, a[0]) * 255, Math.min(1, a[1]) * 255, Math.min(1, a[2]) * 255).toUpperCase();
  const colAt = (b, def) => [val(b + '_r', def[0]), val(b + '_g', def[1]), val(b + '_b', def[2])].map((x) => Math.max(0, +x || 0));

  // ===================== HEADER =====================
  function fillCycles(prefer) {
    const s = $('#cz-cycle'); s.innerHTML = '';
    if (!CZ.files.length) { s.append(el('option', { value: '' }, 'No citizen loaded')); return; }
    CZ.files.forEach((f, i) => f.cycles.forEach((c) => s.append(el('option', { value: i + '|' + c }, f.rel.split(/[\\/]/).pop() + '  →  ' + c))));
    const all = [...s.options]; const pick = (prefer && all.find((o) => o.value === prefer)) || all.find((o) => /extrasunny/i.test(o.textContent)) || all[0];
    s.value = pick.value; pickCycle(pick.value);
  }
  function pickCycle(v) {
    if (!v) return; const [i, c] = v.split('|'); CZ.fi = +i; CZ.cycle = c; store.set('czCycle', v);
    const rs = regions(); if (!rs.includes(CZ.region)) CZ.region = rs[0] || 'GLOBAL';
    const r = $('#cz-region'); r.innerHTML = ''; rs.forEach((x) => r.append(el('option', { value: x }, x))); r.value = CZ.region;
    const p = P(); CZ.n = Math.max(0, ...Object.values(p).map((a) => a.length)); $('#cz-samples').textContent = CZ.n + ' SAMPLES';
    const s = $('#cz-sample'); s.innerHTML = ''; for (let k = 0; k < CZ.n; k++) s.append(el('option', { value: k }, 'Sample ' + String(k + 1).padStart(2, '0')));
    CZ.sample = Math.min(CZ.sample, Math.max(0, CZ.n - 1)); s.value = CZ.sample;
    $('#cz-empty').style.display = 'none'; SKY.dirty = true; renderAtmos(); renderTable();
  }
  $('#cz-cycle').onchange = (e) => pickCycle(e.target.value);
  $('#cz-region').onchange = (e) => { CZ.region = e.target.value; SKY.dirty = true; renderAtmos(); renderTable(); };
  $('#cz-sample').onchange = (e) => { CZ.sample = +e.target.value; SKY.dirty = true; renderAtmos(); renderTable(); };
  $('#cz-mode').onclick = () => { CZ.all = !CZ.all; $('#cz-mode').textContent = CZ.all ? 'All' : 'Manual'; $('#cz-mode').classList.toggle('on', CZ.all); toast(CZ.all ? 'Edits go to every time of day' : 'Edits go to the selected sample only', 'info'); };
  seg($('#cz-view'), (v) => { $('#cz-live').style.display = v === 'live' ? '' : 'none'; $('#cz-table').style.display = v === 'table' ? '' : 'none'; SKY.dirty = true; renderTable(); });

  // presets: sky + cloud colours for every time of day, both regions
  const PRESETS = [
    ['980 1 · Blood Sky', ['#2a0000', '#4a0404', '#ff2a1a', '#a01010', '#600000', '#ff4a3a', '#8a1010', '#200000', '#ff6050'], 0.9],
    ['980 2 · Black Night', ['#000000', '#000000', '#0a0a0a', '#050505', '#050505', '#2a2a2a', '#151515', '#000000', '#202020'], 0.7],
    ['980 3 · Purple Night', ['#07021a', '#1d0b3d', '#6b2bbd', '#3a1670', '#1a0838', '#8a60d0', '#4a3070', '#0e0620', '#a080e0'], 0.85],
    ['980 4 · Sunset', ['#1b2a56', '#5a4a8a', '#ff9a3a', '#e05a40', '#ff7a50', '#ffcf9a', '#d08060', '#503040', '#ffe0b0'], 0.85],
    ['980 5 · Ice', ['#0a2a4a', '#3a7ab0', '#d8f0ff', '#8fc8ee', '#5a9ccc', '#ffffff', '#a8cde8', '#40607a', '#e0f2ff'], 0.8],
    ['980 6 · Mono', ['#000000', '#101010', '#4a4a4a', '#2a2a2a', '#202020', '#c0c0c0', '#8a8a8a', '#151515', '#a0a0a0'], 0.85],
    ['980 7 · Toxic', ['#001a08', '#00401a', '#5aff7a', '#1aa040', '#0a6020', '#c0ffc8', '#30a050', '#00200a', '#80ff90'], 0.85],
    ['980 8 · Pink Dream', ['#2a0a2a', '#6a2a5a', '#ff9ad0', '#d070a0', '#a05080', '#ffe0f0', '#e0a0c0', '#402030', '#ffd0e8'], 0.85],
    ['980 9 · Golden', ['#2a1a05', '#6a4a10', '#ffc040', '#e09a30', '#b07020', '#fff0c0', '#e0b060', '#4a3010', '#ffe0a0'], 0.85],
    ['980 10 · Clear Blue', ['#0a2a6a', '#3a6ab0', '#a0c8f0', '#7aa8d8', '#5a8ac0', '#ffffff', '#d0dcea', '#7a8a9a', '#f0f4ff'], 0.6],
  ];
  const pre = $('#cz-preset'); pre.append(el('option', { value: '' }, 'Custom')); PRESETS.forEach((p, i) => pre.append(el('option', { value: i }, p[0])));
  pre.onchange = () => {
    const p = PRESETS[pre.value]; if (!p) return; if (!cur()) { pre.value = ''; return toast('Import Citizen first', 'error'); }
    const keepAll = CZ.all, keepSync = $('#cz-sync').checked; CZ.all = true; $('#cz-sync').checked = true; const v = {};
    SW.forEach(([, cands], i) => { const b = baseOf(cands); const [r, g, bb] = hex2rgb(p[1][i]).map((x) => +(x / 255).toFixed(4)); Object.assign(v, { [b + '_r']: r, [b + '_g']: g, [b + '_b']: bb }); });
    const dk = DENS.find(has) || DENS[0]; v[dk] = p[2]; writeVals(v); CZ.all = keepAll; $('#cz-sync').checked = keepSync;
    toast('Preset ' + p[0] + ' applied to every time of day');
  };

  // ===================== ATMOSPHERE =====================
  function renderAtmos() {
    const box = $('#cz-sw'); box.innerHTML = '';
    for (const [label, cands] of SW) {
      const b = baseOf(cands); const present = has(b + '_r'); const c = colAt(b, [0, 0, 0]); const hx = el('small', {}, present ? toHex(c) : cur() ? 'not in file' : '-');
      const sq = el('span', { class: 'sq', style: 'background:' + toHex(c) }); const inp = el('input', { type: 'color' }); inp.value = toHex(c).toLowerCase();
      inp.oninput = () => { const a = hex2rgb(inp.value).map((x) => +(x / 255).toFixed(4)); LIVE[b + '_r'] = a[0]; LIVE[b + '_g'] = a[1]; LIVE[b + '_b'] = a[2]; sq.style.background = inp.value; hx.textContent = inp.value.toUpperCase(); SKY.dirty = true; };
      inp.onchange = () => { const a = hex2rgb(inp.value).map((x) => +(x / 255).toFixed(4)); pre.value = ''; writeVals({ [b + '_r']: a[0], [b + '_g']: a[1], [b + '_b']: a[2] }); };
      box.append(el('label', { class: 'swt' + (present ? '' : ' miss'), 'data-tip': b + '_r / _g / _b' + (present ? '' : ' — مو موجود بالملف، لو غيرته ينضاف') }, el('div', {}, el('b', {}, label), hx), sq, inp));
    }
    const dk = DENS.find(has); const d = $('#cz-dens');
    if (dk) { const v = +val(dk, 1); d.disabled = false; d.value = v; $('#cz-dens-v').textContent = Math.round(v * 100) + '%'; d.oninput = () => { LIVE[dk] = +d.value; $('#cz-dens-v').textContent = Math.round(d.value * 100) + '%'; SKY.dirty = true; }; d.onchange = () => writeVals({ [dk]: +d.value }); }
    else { d.disabled = !cur(); d.value = 1; $('#cz-dens-v').textContent = cur() ? '100%' : '-'; d.oninput = () => { LIVE[DENS[0]] = +d.value; $('#cz-dens-v').textContent = Math.round(d.value * 100) + '%'; SKY.dirty = true; }; d.onchange = () => writeVals({ [DENS[0]]: +d.value }); }
  }

  // ===================== LIVE 3D SKY (game sky shader) =====================
  const SKY = { dirty: true };
  const V = { yaw: Math.PI * 0.5, pitch: 0.32, fov: 1.35, clouds: true, stars: true, layers: true, tex: null };
  function skyState() {
    const n = Math.max(1, CZ.n); const hour = (CZ.sample / n) * 24; const a = (hour - 6) / 12 * Math.PI;
    const sd = [Math.cos(a), 0.3, Math.sin(a)]; const l = Math.hypot(...sd); sd[0] /= l; sd[1] /= l; sd[2] /= l;
    const ci = (b, def) => { const c = colAt(b, def); const k = has(b + '_inten') ? +val(b + '_inten', 1) : 1; return [c[0] * k, c[1] * k, c[2] * k]; };
    const lit = cur() ? 1 : 0;
    return {
      east: ci(baseOf(['sky_azimuth_east_col', 'sky_east_horizon_col']), [0.78, 0.6, 0.42]), west: ci(baseOf(['sky_azimuth_west_col', 'sky_west_horizon_col']), [0.45, 0.55, 0.72]),
      azT: ci('sky_azimuth_transition_col', [0.55, 0.6, 0.72]), azTPos: +val('sky_azimuth_transition_position', 0.5),
      zenT: ci('sky_zenith_transition_col', [0.25, 0.4, 0.68]), zen: ci('sky_zenith_col', [0.08, 0.2, 0.5]),
      zc: [+val('sky_zenith_blend_start', 0.12), +val('sky_zenith_transition_east_blend', 0.5), +val('sky_zenith_transition_west_blend', 0.5), +val('sky_zenith_transition_position', 0.7)].map((x) => (isFinite(x) ? x : 0.5)),
      hdr: lit ? Math.max(0.05, Math.min(3, +val('sky_hdr', 1))) : 1,
      sunDir: sd, sunCol: colAt('sky_sun_col', [1, 0.9, 0.72]), sunHdr: Math.min(3, +val('sky_sun_hdr', 1)), discCol: colAt('sky_sun_disc_col', [1, 0.95, 0.8]), discSize: +val('sky_sun_disc_size', 2.5),
      mie: [+val('sky_sun_miephase', 0.75), +val('sky_sun_miescatter', 1.55), +val('sky_sun_mie_intensity_mult', 1)], sunInfluence: +val('sky_sun_influence_radius', 120),
      stars: +val('sky_stars_iten', 1.5),
      cloudMid: colAt('sky_cloud_mid_col', [0.92, 0.92, 0.95]), cloudBase: colAt('sky_cloud_base_col', [0.62, 0.64, 0.7]), cloudShadow: colAt(baseOf(['sky_cloud_shadow_col']), [0.25, 0.27, 0.32]),
      shadowStrength: +val('sky_cloud_shadow_strength', 0.6), cloudHdr: Math.min(3, +val('sky_cloud_hdr', val('sky_hdr', 1))),
      cloudAmount: Math.max(0, +val(DENS.find(has) || DENS[0], 0.85)) * 1.15, fog: has('fog_col_r') ? colAt('fog_col', [0.5, 0.5, 0.5]) : null,
    };
  }
  const sky = $('#cz-sky');
  for (const [id, k] of [['#cv-clouds', 'clouds'], ['#cv-stars', 'stars'], ['#cv-layers', 'layers']]) $(id).onclick = (e) => { V[k] = !V[k]; e.currentTarget.classList.toggle('on', V[k]); if (k === 'layers') pushTex(); SKY.dirty = true; };
  $('#cv-reset').onclick = () => { V.yaw = Math.PI * 0.5; V.pitch = 0.32; SKY.dirty = true; };
  $('#cv-full').onclick = () => { $('#cz-vp').classList.toggle('full'); SKY.dirty = true; };
  $('#cv-green').onchange = () => pushTex();
  let vd = null; sky.addEventListener('mousedown', (e) => (vd = { x: e.clientX, y: e.clientY, yaw: V.yaw, pitch: V.pitch }));
  addEventListener('mousemove', (e) => { if (!vd) return; V.yaw = vd.yaw + (e.clientX - vd.x) * 0.006; V.pitch = Math.max(-0.3, Math.min(1.5, vd.pitch + (e.clientY - vd.y) * 0.005)); SKY.dirty = true; });
  addEventListener('mouseup', () => (vd = null));
  sky.addEventListener('wheel', (e) => { e.preventDefault(); V.fov = Math.max(0.6, Math.min(2.2, V.fov * (e.deltaY > 0 ? 1.06 : 1 / 1.06))); SKY.dirty = true; }, { passive: false });
  (function loop() {
    if (U.active('citizen') && $('#cz-live').style.display !== 'none' && SKY.dirty) {
      SKY.dirty = false; const k = $('#cz-vp').classList.contains('full') ? 0.5 : 0.62;
      try { Sky3D.render(sky, skyState(), V, Math.max(240, Math.round(sky.clientWidth * k)), Math.max(140, Math.round(sky.clientHeight * k))); } catch (e) { console.error(e); }
    }
    requestAnimationFrame(loop);
  })();
  new ResizeObserver(() => (SKY.dirty = true)).observe(sky);
  // the Kill Effect page can show this same sky
  window.CitizenSky = { snapshot(W, H) { const c = document.createElement('canvas'); Sky3D.render(c, skyState(), { ...V, pitch: 0.12, fov: 1.2 }, W, H); return c; } };

  // ===================== TEXTURE EDITOR (skydome.ytd) =====================
  const TXE = { file: null, list: [], name: null, t: null, w: 0, h: 0, work: null, layers: [], sel: -1, undo: [], redo: [], tool: 'move', touched: false };
  const tc = $('#ct-cv'), tx = tc.getContext('2d'); const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const NICE = (n) => (/noise16_p/i.test(n) ? 'Sky / Clouds Texture' : /^starfield/i.test(n) ? 'Stars (starfield)' : /moon/i.test(n) ? 'Moon (' + n + ')' : n);
  async function openYtd(p, quiet) {
    try {
      const r = await api.txOpen({ slot: 'citizen', file: p }); TXE.file = p; TXE.list = r.textures; const s = $('#ct-tex'); s.innerHTML = '';
      r.textures.forEach((t) => s.append(el('option', { value: t.name }, NICE(t.name) + '  ' + t.w + 'x' + t.h)));
      const best = r.textures.find((t) => /noise16_p/i.test(t.name)) || r.textures.find((t) => /cloud/i.test(t.name)) || r.textures.find((t) => /noise/i.test(t.name)) || r.textures[0];
      if (best) { s.value = best.name; await loadTex(best.name); }
      store.set('czYtd', p); if (!quiet) toast('Opened ' + r.name + ' - ' + r.textures.length + ' textures');
    } catch (e) { toast(e.message, 'error'); }
  }
  $('#ct-open').onclick = async () => { const p = await api.pickPath({ title: 'Open skydome.ytd (citizen/platform/textures)', filters: [{ name: 'Texture dictionary', extensions: ['ytd'] }] }); if (p) openYtd(p); };
  $('#ct-tex').onchange = (e) => e.target.value && loadTex(e.target.value);
  async function loadTex(name) {
    const t = TXE.list.find((x) => x.name === name); if (!t) return; let l = 0, w = t.w, h = t.h; while (l < t.levels - 1 && Math.max(w, h) > 1024) { l++; w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); }
    const rgba = DXT.decode(t.fmt, await api.txLevel({ slot: 'citizen', name, level: l }), w, h); if (!rgba) return toast('This texture format cannot be edited (' + t.fmt.trim() + ')', 'error');
    Object.assign(TXE, { name, t, w, h, work: mk(w, h), layers: [], sel: -1, undo: [], redo: [], touched: false }); TXE.work.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba), w, h), 0, 0);
    tc.width = 512; tc.height = Math.round(512 * h / w); $('#ct-dim').textContent = t.w + ' x ' + t.h + ' px'; $('#ct-empty').style.display = 'none';
    $('#ct-replace-l').textContent = 'Replace Texture (' + (NICE(name) === name ? name : NICE(name).replace(/ \(.*/, '')) + ')';
    $('#ct-note').textContent = t.fmt.trim(); renderLayers(); drawEd(); pushTex();
  }
  function composite(withLayers = true) {
    const c = mk(TXE.w, TXE.h), x = c.getContext('2d'); x.drawImage(TXE.work, 0, 0);
    if (withLayers) for (const L of TXE.layers) if (L.on) { const lw = L.img.width * L.s, lh = L.img.height * L.s; x.drawImage(L.img, L.x - lw / 2, L.y - lh / 2, lw, lh); }
    return c;
  }
  const isClouds = () => /noise16_p|cloud|noise/i.test(TXE.name || '') || (/skydome/i.test(TXE.file || '') && !/star|moon|dither|sun|stencil/i.test(TXE.name || ''));
  // what the game reads: R = cloud amount, G = shading, B = detail. Green Fix turns a normal picture into that.
  function greenFixOn() { if (TXE.t && /^D3D(50|28)$/.test(TXE.t.fmt)) return false; /* one-channel texture: the game reads the brightness itself */ const g = $('#cv-green').value; return g === 'on' || (g === 'auto' && isClouds() && TXE.touched); }
  function finalCanvas(w = TXE.w, h = TXE.h) {
    const src = composite(true); const c = mk(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.drawImage(src, 0, 0, w, h);
    if (greenFixOn()) { const id = x.getImageData(0, 0, w, h), d = id.data; for (let i = 0; i < d.length; i += 4) { const L = Math.round(d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114); d[i] = L; d[i + 1] = 0; d[i + 2] = 255; d[i + 3] = 255; } x.putImageData(id, 0, 0); }
    return c;
  }
  let ptm = 0;
  function pushTex() { clearTimeout(ptm); ptm = setTimeout(() => { if (TXE.work && isClouds()) { const c = V.layers ? finalCanvas(Math.min(1024, TXE.w), Math.min(1024, TXE.h)) : (() => { const k = TXE.layers; TXE.layers = []; const r = finalCanvas(Math.min(1024, TXE.w), Math.min(1024, TXE.h)); TXE.layers = k; return r; })(); V.tex = Sky3D.texFrom(c); } else if (!TXE.work) V.tex = null; SKY.dirty = true; }, 50); }
  let crop = null;
  function drawEd() {
    tx.clearRect(0, 0, tc.width, tc.height); if (!TXE.work) return; tx.drawImage(composite(true), 0, 0, tc.width, tc.height);
    const L = TXE.layers[TXE.sel]; if (L && L.on) { const k = tc.width / TXE.w; const lw = L.img.width * L.s * k, lh = L.img.height * L.s * k; tx.strokeStyle = '#ff3b45'; tx.lineWidth = 1.5; tx.strokeRect(L.x * k - lw / 2, L.y * k - lh / 2, lw, lh); }
    if (crop) { tx.strokeStyle = '#ff4b55'; tx.setLineDash([5, 4]); tx.strokeRect(crop.x0, crop.y0, crop.x1 - crop.x0, crop.y1 - crop.y0); tx.setLineDash([]); }
  }
  function renderLayers() {
    const box = $('#ct-layers'); box.innerHTML = ''; if (!TXE.layers.length) return;
    TXE.layers.forEach((L, i) => box.append(el('div', { class: 'lyr' + (i === TXE.sel ? ' on' : ''), onclick: () => { TXE.sel = i; renderLayers(); drawEd(); } },
      el('span', { class: 'eye' + (L.on ? '' : ' off'), onclick: (e) => { e.stopPropagation(); L.on = !L.on; renderLayers(); drawEd(); pushTex(); } }, L.on ? 'ON' : 'OFF'), el('b', {}, L.name), el('span', { class: 'grow' }),
      el('button', { class: 'btn xs', 'data-tip': 'دمج الصورة مع السحب', onclick: (e) => { e.stopPropagation(); snap(); TXE.work.getContext('2d').drawImage(composite(true), 0, 0); TXE.layers = []; TXE.sel = -1; renderLayers(); drawEd(); pushTex(); } }, 'Merge'),
      el('button', { class: 'btn xs danger', onclick: (e) => { e.stopPropagation(); TXE.layers.splice(i, 1); TXE.sel = Math.min(TXE.sel, TXE.layers.length - 1); renderLayers(); drawEd(); pushTex(); } }, '×'))));
  }
  const snap = () => { TXE.undo.push(TXE.work.getContext('2d').getImageData(0, 0, TXE.w, TXE.h)); if (TXE.undo.length > 25) TXE.undo.shift(); TXE.redo = []; };
  $('#ct-undo').onclick = () => { if (!TXE.undo.length) return; const c = TXE.work.getContext('2d'); TXE.redo.push(c.getImageData(0, 0, TXE.w, TXE.h)); c.putImageData(TXE.undo.pop(), 0, 0); drawEd(); pushTex(); };
  $('#ct-redo').onclick = () => { if (!TXE.redo.length) return; const c = TXE.work.getContext('2d'); TXE.undo.push(c.getImageData(0, 0, TXE.w, TXE.h)); c.putImageData(TXE.redo.pop(), 0, 0); drawEd(); pushTex(); };
  const toolSeg = seg($('#ct-tool'), (v) => (TXE.tool = v));
  const toTex = (e) => { const r = tc.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * TXE.w, (e.clientY - r.top) / r.height * TXE.h, (e.clientX - r.left) / r.width * tc.width, (e.clientY - r.top) / r.height * tc.height]; };
  let drag = null;
  tc.addEventListener('mousedown', (e) => {
    if (!TXE.work) return; const [x, y, cx, cy] = toTex(e);
    if (TXE.tool === 'move') {
      let i = TXE.layers.length - 1; for (; i >= 0; i--) { const L = TXE.layers[i]; if (!L.on) continue; const lw = L.img.width * L.s / 2, lh = L.img.height * L.s / 2; if (Math.abs(x - L.x) <= lw && Math.abs(y - L.y) <= lh) break; }
      if (i < 0) { if (TXE.sel < 0) return toast('Add an image layer first, then move it here', 'info'); i = TXE.sel; }
      TXE.sel = i; renderLayers(); const L = TXE.layers[i]; drag = { x, y, lx: L.x, ly: L.y }; return;
    }
    if (TXE.tool === 'crop') { crop = { x0: cx, y0: cy, x1: cx, y1: cy }; drag = { crop: true }; return; }
    snap(); TXE.touched = true; drag = { paint: true, px: x, py: y }; stroke(x, y, x, y);
  });
  addEventListener('mousemove', (e) => {
    if (!drag || !U.active('citizen')) return; const [x, y, cx, cy] = toTex(e);
    if (drag.crop) { crop.x1 = cx; crop.y1 = cy; return drawEd(); }
    if (drag.paint) { stroke(drag.px, drag.py, x, y); drag.px = x; drag.py = y; return; }
    const L = TXE.layers[TXE.sel]; if (!L) return; L.x = drag.lx + (x - drag.x); L.y = drag.ly + (y - drag.y); drawEd(); pushTex();
  });
  addEventListener('mouseup', () => {
    if (drag && drag.crop && crop) { const k = TXE.w / tc.width; const x0 = Math.min(crop.x0, crop.x1) * k, y0 = Math.min(crop.y0, crop.y1) * k, w = Math.abs(crop.x1 - crop.x0) * k, h = Math.abs(crop.y1 - crop.y0) * k;
      if (w > 4 && h > 4) { snap(); TXE.touched = true; const c = composite(true); TXE.layers = []; TXE.sel = -1; const x = TXE.work.getContext('2d'); x.clearRect(0, 0, TXE.w, TXE.h); x.drawImage(c, x0, y0, w, h, 0, 0, TXE.w, TXE.h); renderLayers(); }
      crop = null; drawEd(); pushTex(); }
    drag = null;
  });
  tc.addEventListener('wheel', (e) => { const L = TXE.layers[TXE.sel]; if (!L) return; e.preventDefault(); L.s *= e.deltaY < 0 ? 1.07 : 1 / 1.07; drawEd(); pushTex(); }, { passive: false });
  function stroke(x0, y0, x1, y1) {
    const c = TXE.work.getContext('2d'); const size = +$('#ct-size').value * TXE.w / 512; const col = $('#ct-color').value; const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (size * 0.25)));
    c.save();
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
      if (TXE.tool === 'eraser') { const g = c.createRadialGradient(x, y, 0, x, y, size / 2); g.addColorStop(0, 'rgba(0,0,0,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - size / 2, y - size / 2, size, size); }
      else if (TXE.tool === 'paint') { c.fillStyle = col; c.beginPath(); c.arc(x, y, size / 2, 0, 7); c.fill(); }
      else { const g = c.createRadialGradient(x, y, 0, x, y, size / 2); const [r, gg, b] = hex2rgb(col); g.addColorStop(0, `rgba(${r},${gg},${b},0.35)`); g.addColorStop(1, `rgba(${r},${gg},${b},0)`); c.fillStyle = g; c.fillRect(x - size / 2, y - size / 2, size, size); } }
    c.restore(); drawEd(); pushTex();
  }
  const needTex = () => { if (!TXE.work) { toast('Import Citizen first (or open skydome.ytd)', 'error'); return false; } return true; };
  $('#ct-replace').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f || !needTex()) return; let img; try { img = await U.loadImg(f); } catch (er) { return; }
    snap(); TXE.touched = true; const c = TXE.work.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, TXE.w, TXE.h); const k = Math.max(TXE.w / img.width, TXE.h / img.height); c.drawImage(img, (TXE.w - img.width * k) / 2, (TXE.h - img.height * k) / 2, img.width * k, img.height * k);
    TXE.layers = []; TXE.sel = -1; renderLayers(); drawEd(); pushTex(); toast('Texture replaced - you see it in the sky now'); };
  $('#ct-add').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f || !needTex()) return; let img; try { img = await U.loadImg(f); } catch (er) { return; }
    TXE.touched = true; TXE.layers.push({ img, name: f.name.replace(/\.\w+$/, ''), x: TXE.w / 2, y: TXE.h / 2, s: Math.min(TXE.w / img.width, TXE.h / img.height) * 0.6, on: true }); TXE.sel = TXE.layers.length - 1;
    TXE.tool = 'move'; toolSeg.set('move'); renderLayers(); drawEd(); pushTex(); };
  async function resetTex() { if (!TXE.name) return; await api.txReset({ slot: 'citizen', name: TXE.name }); await loadTex(TXE.name); }
  $('#ct-reset').onclick = resetTex;
  // write the edited texture into skydome.ytd (same size + format as the original)
  async function applyTex() {
    if (!TXE.work || !TXE.touched) return false; const t = TXE.t; const c = finalCanvas(t.w, t.h);
    await api.txSet({ slot: 'citizen', name: TXE.name, rgba: new Uint8Array(c.getContext('2d').getImageData(0, 0, t.w, t.h).data.buffer) }); return true;
  }

  // ===================== IMPORT / EXPORT =====================
  async function importDir(dir, quiet) {
    let r; try { r = await api.czScan(dir); } catch (e) { return toast(e.message, 'error'); }
    if (!r.xml.length && !r.tex.length) return toast('No timecycle .xml or skydome.ytd found in this folder', 'error');
    CZ.base = r.dir; CZ.files = [];
    for (const x of r.xml) { const text = await api.readText(x.path); CZ.files.push({ path: x.path, rel: x.rel, text, orig: text, cycles: x.cycles }); }
    store.set('czBase', dir); window.CitizenMods = r.mods; fillCycles(store.get('czCycle'));
    const y = r.tex.find((f) => /skydome\.ytd$/i.test(f.rel)) || r.tex.find((f) => /sky/i.test(f.rel)) || r.tex.find((f) => /cloud/i.test(f.rel));
    if (y) await openYtd(y.path, true); else { $('#ct-empty').style.display = ''; }
    if (!quiet) toast(`Citizen loaded: ${r.xml.length} timecycle file(s)` + (y ? ', ' + y.rel.split(/[\\/]/).pop() : ' (no skydome.ytd)'));
    window.dispatchEvent(new CustomEvent('citizen-loaded', { detail: r }));
  }
  $('#cz-import').onclick = async () => { const def = await api.fivemCitizen(); const d = await api.pickFolder({ title: 'Choose your citizen folder (or FiveM.app)', defaultPath: def }); if (d) importDir(d); };
  async function exportPack(full) {
    if (!CZ.files.length && !TXE.work) return toast('Import Citizen first', 'error');
    const texChanged = await applyTex();
    const files = CZ.files.filter((f) => full || f.changed).map((f) => ({ path: f.path, rel: CZ.base ? undefined : f.rel, text: f.text }));
    const tex = !!TXE.file && (full || texChanged);
    if (!files.length && !tex) return toast('Nothing changed yet', 'error');
    const out = await api.pickFolder({ title: full ? 'Save the full pack to...' : 'Save the patch to...', defaultPath: store.get('czOut') }); if (!out) return; store.set('czOut', out);
    try { const w = await api.czExport({ out, base: CZ.base, files, tex }); toast((full ? 'Full pack' : 'Patch') + ' saved: ' + w.length + ' file(s) in ' + out + '\\citizen - copy it into FiveM.app'); if (w[0]) api.openPath(w[0]); }
    catch (e) { toast(e.message, 'error'); }
  }
  $('#cz-download').onclick = () => exportPack(true);
  $('#cz-patch').onclick = () => exportPack(false);
  $('#cz-reset').onclick = async () => { CZ.files.forEach((f) => { f.text = f.orig; f.changed = false; }); for (const k in LIVE) delete LIVE[k]; pre.value = ''; if (TXE.name) await resetTex(); SKY.dirty = true; renderAtmos(); renderTable(); toast('Everything is back to the original'); };

  // ===================== TABLE VIEW (all sky values) =====================
  const ROWS = [
    ['Sky Zenith', ['sky_zenith_col'], [0, 0, 0]], ['Sky Zenith Transition', ['sky_zenith_transition_col'], [0, 0, 0]],
    ['Sky Azimuth East', ['sky_azimuth_east_col', 'sky_east_horizon_col'], [0.255, 0.255, 0.255]], ['Sky Azimuth Transition', ['sky_azimuth_transition_col'], [0.255, 0.255, 0.255]],
    ['Sky Azimuth West', ['sky_azimuth_west_col', 'sky_west_horizon_col'], [0.255, 0.255, 0.255]], ['Sky Cloud Mid', ['sky_cloud_mid_col'], [0, 0, 0]],
    ['Sky Cloud Base', ['sky_cloud_base_col'], [0.255, 0.255, 0.255]], ['Sky Cloud Shadow', ['sky_cloud_shadow_col'], [0, 0, 0]], ['Sky Small Cloud', ['sky_small_cloud_col'], [0, 0, 0]],
    ['Sky HDR', ['sky_hdr'], 1, true], ['Sky Cloud Gen Frequency', ['sky_cloud_gen_frequency'], 1.5, true],
  ];
  let tregion = 'both';
  seg($('#cz-tregion'), (v) => { if (v) { tregion = v; renderTable(); } });
  const tRegs = () => { const all = regions(); return tregion === 'both' ? all : all.filter((r) => r.toUpperCase() === tregion); };
  const presentIn = (tag) => regions().filter((r) => P(r)[tag]);
  function tWrite(vals) { const keep = [$('#cz-sync').checked, CZ.region]; const regs = tRegs(); $('#cz-sync').checked = false; for (const r of regs) { CZ.region = r; writeVals(vals); } $('#cz-sync').checked = keep[0]; CZ.region = keep[1]; $('#cz-disk').innerHTML = 'Disk Verification<b style="color:var(--warn)">Unsaved changes</b>'; }
  function renderTable() {
    if ($('#cz-table').style.display === 'none') return;
    const f = cur(); $('#cz-file').textContent = f ? f.rel.split(/[\\/]/).pop() + ' → ' + CZ.cycle : 'no file';
    const tb = $('#cz-rows'); tb.innerHTML = ''; let found = 0;
    for (const [label, cands, def, numeric] of ROWS) {
      const tag = numeric ? cands[0] : baseOf(cands); const pr = presentIn(numeric ? tag : tag + '_r'); if (pr.length) found++;
      const rp = el('span', { class: 'rp' + (pr.length ? '' : ' miss'), 'data-tip': pr.length ? 'موجود في: ' + pr.join(' + ') : 'مو موجود في الملف - لو عدلته ينضاف' }, pr.length ? (pr.length > 1 ? 'Global + Urban' : pr[0]) : 'Missing');
      if (numeric) { const v = el('input', { type: 'number', class: 'num w', step: '0.000001' }); v.value = (+val(tag, def)).toFixed(6); v.onchange = () => tWrite({ [tag]: +v.value });
        tb.append(el('tr', {}, el('td', {}, rp), el('td', { class: 'dim', style: 'font-size:10px' }, 'n/a'), el('td'), el('td'), el('td', {}, v), el('td', {}, label))); continue; }
      const rgb = [0, 1, 2].map((i) => +val(tag + ['_r', '_g', '_b'][i], def[i]));
      const sw = el('span', { class: 'sw', style: 'background:' + toHex(rgb) }); const hex = el('input', { type: 'text', class: 'hex' }); hex.value = toHex(rgb);
      const pick = el('input', { type: 'color', style: 'position:absolute;opacity:0;width:0;height:0' }); pick.value = toHex(rgb).toLowerCase();
      const nums = rgb.map((x) => { const n = el('input', { type: 'number', class: 'num', step: '0.001' }); n.value = x.toFixed(3); return n; });
      const setRGB = (a) => tWrite({ [tag + '_r']: a[0], [tag + '_g']: a[1], [tag + '_b']: a[2] });
      pick.oninput = () => { const a = hex2rgb(pick.value).map((x) => +(x / 255).toFixed(3)); sw.style.background = pick.value; hex.value = pick.value.toUpperCase(); nums.forEach((n, i) => (n.value = a[i].toFixed(3))); LIVE[tag + '_r'] = a[0]; LIVE[tag + '_g'] = a[1]; LIVE[tag + '_b'] = a[2]; SKY.dirty = true; };
      pick.onchange = () => setRGB(hex2rgb(pick.value).map((x) => +(x / 255).toFixed(3)));
      hex.onchange = () => { if (!/^#?[0-9a-f]{6}$/i.test(hex.value.trim())) return renderTable(); setRGB(hex2rgb('#' + hex.value.trim().replace('#', '')).map((x) => +(x / 255).toFixed(3))); };
      nums.forEach((n) => (n.onchange = () => setRGB(nums.map((m) => +m.value))));
      const pbtn = el('button', { class: 'btn xs', onclick: () => pick.click() }, 'Pick'); sw.onclick = () => pick.click();
      tb.append(el('tr', {}, el('td', {}, rp), el('td', { style: 'position:relative' }, pbtn, pick), el('td', {}, hex), el('td', {}, sw), el('td', {}, nums[0], el('span', { class: 'rgbl' }, 'R'), nums[1], el('span', { class: 'rgbl' }, 'G'), nums[2], el('span', { class: 'rgbl' }, 'B')), el('td', {}, label)));
    }
    $('#cz-tags').textContent = `TAGS ${found}/${ROWS.length}`; $('#cz-notice').style.display = f && !found ? '' : 'none';
  }
  $('#cz-open').onclick = async () => {
    const p = await api.pickPath({ title: 'Open timecycle XML', filters: [{ name: 'Timecycle XML Files (*.xml)', extensions: ['xml'] }] }); if (!p) return;
    const text = await api.readText(p); const cycles = Weather.cycles(text).map((c) => c.name); if (!cycles.length) return toast('No <cycle> in this file (for timecycle_mods use the Kill Effect page)', 'error');
    const i = CZ.files.findIndex((f) => f.path === p); if (i >= 0) CZ.files[i] = { ...CZ.files[i], text, orig: text, changed: false }; else CZ.files.push({ path: p, rel: p.split(/[\\/]/).pop(), text, orig: text, cycles });
    fillCycles((i >= 0 ? i : CZ.files.length - 1) + '|' + cycles[0]); $('#cz-disk').innerHTML = 'Disk Verification<b>Custom File Loaded</b>';
  };
  $('#cz-detect').onclick = async () => { const d = await api.fivemCitizen(); if (!d) return toast('FiveM citizen folder not found - use Import Citizen', 'error'); await importDir(d); toast('FiveM found: ' + d); };
  $('#cz-save').onclick = async () => {
    const f = cur(); if (!f) return toast('Import Citizen or open an XML first', 'error');
    await api.writeFile({ file: f.path, text: f.text, backup: true }); const back = await api.readText(f.path); const ok = back === f.text; if (ok) { f.orig = f.text; f.changed = false; }
    $('#cz-disk').innerHTML = 'Disk Verification<b' + (ok ? '' : ' style="color:#ff6b73"') + '>' + (ok ? 'Verified' : 'Mismatch') + '</b>';
    toast(ok ? 'Saved & verified: ' + f.path : 'Saved, but the file on disk differs', ok ? 'success' : 'error');
  };

  window.CitizenBoot = async () => {
    renderAtmos(); const b = store.get('czBase');
    if (b && (await api.exists(b))) await importDir(b, true);
    else { const y = store.get('czYtd'); if (y && (await api.exists(y))) openYtd(y, true); }
    SKY.dirty = true;
  };
}
