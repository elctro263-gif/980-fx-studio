// 980 FX Studio — BloodFX Texture Studio — © 980
{
  const { $, $$, el, hex2rgb, toast, store, api, onPage, seg, canvas, loadImg, fmtBytes, bindSlider } = U;
  const SLOT = 'studio';
  const X = { meta: null, list: [], cur: null, t: null, base: null, adj: null, layers: [], sel: 0, mod: new Set(), undo: [], redo: [], zoom: 1, fit: true, pan: [0, 0], bg: 'dark', ch: 'rgba', aboost: false, filter: 'all',
    col: { pre: null, inv: false, h: 0, s: 1, b: 0, c: 0, a: 1, tint: '#ffffff', tintOn: false }, atlas: { c: 1, r: 1, on: false, grid: true, anim: false } };
  const PRE = { deep: '#6a0000', crimson: '#c0102a', gore: '#2e0000' };
  // ---------------- open ----------------
  function loaded(r, pickName) {
    X.meta = r; X.list = r.textures; X.mod = new Set(); thumbCache.clear();
    $('#tx-file').textContent = r.name + (r.fromArc ? ' › ' + r.cur.split('/').pop() : ''); $('#tx-count').textContent = r.textures.length + ' Textures';
    const cs = $('#tx-container'); cs.innerHTML = ''; r.containers.forEach((c) => cs.append(el('option', { value: c }, c.split('/').pop()))); cs.value = r.cur; cs.style.display = r.containers.length > 1 && !r.fromArc ? '' : 'none';
    $('#tx-empty').style.display = 'none'; $('#tx-ui').style.display = '';
    renderThumbs(); const first = (pickName && X.list.find((t) => t.name === pickName)) || X.list.find((t) => /blood/.test(t.name)) || X.list[0]; if (first) select(first.name);
  }
  async function open(file, container) {
    try { const r = await api.txOpen({ slot: SLOT, file, container }); store.set('txLast', file); loaded(r); } catch (e) { toast('Error: ' + e.message); }
  }
  window.TextureOpenArc = async (id, file, name) => { try { const r = await api.txOpenArc({ slot: SLOT, id, file }); U.go('btex'); loaded(r, name); toast('Editing ' + file.split('/').pop() + ' — Save Pack writes the whole RPF'); } catch (e) { toast('Error: ' + e.message); } };
  $('#tx-container').onchange = (e) => open(X.meta.path, e.target.value);
  const pickFile = async () => { const p = await api.pickPath({ title: 'Open BloodFX package', filters: [{ name: 'BloodFX Packages', extensions: ['rpf', 'ypt', 'ytd'] }] }); if (p) open(p); };
  $('#tx-import').onclick = pickFile; $('#tx-import2').onclick = pickFile;
  const pickDir = async () => {
    const d = await api.pickFolder('Choose a folder'); if (!d) return; const files = await api.scanFiles({ dir: d, ext: ['.rpf', '.ypt', '.ytd'] });
    $('#tx-empty').style.display = ''; $('#tx-ui').style.display = 'none';
    const box = $('#tx-folderlist'); box.innerHTML = files.length ? '' : '<div class="sub">No .rpf / .ypt / .ytd in this folder</div>';
    files.slice(0, 200).forEach((f) => box.append(el('div', { class: 'layer', onclick: () => open(f.path) }, el('div', { class: 'nm mono' }, f.rel, el('small', {}, fmtBytes(f.size))))));
  };
  $('#tx-folder').onclick = pickDir; $('#tx-folder2').onclick = pickDir;
  // ---------------- thumbnails ----------------
  const thumbCache = new Map();
  async function thumb(t) {
    if (thumbCache.has(t.name)) return thumbCache.get(t.name);
    let l = 0, w = t.w, h = t.h; while (l < t.levels - 1 && Math.max(w, h) > 160) { l++; w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); }
    const rgba = DXT.decode(t.fmt, await api.txLevel({ slot: SLOT, name: t.name, level: l }), w, h); let c = null;
    if (rgba) { c = canvas(w, h); c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba), w, h), 0, 0); }
    thumbCache.set(t.name, c); return c;
  }
  const FILTERS = { tracer: /tracer/, decal: /decal|splat|hole|impact|blood_d/, smoke: /smoke|mist|steam|dust/, blood: /blood|gore|gloop/ };
  const io = new IntersectionObserver((ents) => ents.forEach(async (en) => { if (!en.isIntersecting) return; io.unobserve(en.target); const t = X.list.find((x) => x.name === en.target.dataset.n); const c = await thumb(t); const v = en.target.querySelector('canvas'); if (c) { v.width = c.width; v.height = c.height; v.getContext('2d').drawImage(c, 0, 0); } }), { root: $('#tx-thumbs') });
  function renderThumbs() {
    const q = $('#tx-q').value.toLowerCase(); const box = $('#tx-thumbs'); box.innerHTML = '';
    const list = X.list.filter((t) => (!q || t.name.toLowerCase().includes(q)) && (X.filter === 'all' || (X.filter === 'mod' ? X.mod.has(t.name) : FILTERS[X.filter].test(t.name))));
    $('#tx-shown').textContent = list.length + ' of ' + X.list.length + ' textures'; $('#tx-filter [data-v=mod]').textContent = 'Mod (' + X.mod.size + ')';
    for (const t of list) {
      const d = el('div', { class: 'th' + (t.name === X.cur ? ' on' : ''), 'data-n': t.name, onclick: () => select(t.name) }, el('canvas', { width: 1, height: 1 }), /tracer/.test(t.name) ? el('span', { class: 'tag' }, 'TRACER') : null, X.mod.has(t.name) ? el('span', { class: 'mod' }, 'MOD') : null,
        el('b', {}, t.name), el('small', {}, el('span', {}, t.w + 'x' + t.h), el('span', {}, t.fmt.trim())));
      box.append(d); io.observe(d);
    }
  }
  $('#tx-q').oninput = renderThumbs;
  seg($('#tx-filter'), (v) => { X.filter = v; renderThumbs(); });
  $('#tx-tracer').onclick = () => { X.filter = 'tracer'; seg($('#tx-filter'), () => {}).set('tracer'); renderThumbs(); const t = X.list.find((x) => /tracer/.test(x.name)); if (t) select(t.name); else toast('No tracer texture in this package'); };
  // ---------------- select texture ----------------
  async function select(name) {
    const t = X.list.find((x) => x.name === name); if (!t) return;
    let l = 0, w = t.w, h = t.h; while (l < t.levels - 1 && Math.max(w, h) > 2048) { l++; w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); }
    const rgba = DXT.decode(t.fmt, await api.txLevel({ slot: SLOT, name, level: l }), w, h);
    if (!rgba) return toast('This texture format (' + t.fmt.trim() + ') cannot be shown');
    X.cur = name; X.t = t; X.w = w; X.h = h; X.base = new Uint8ClampedArray(rgba); X.layers = []; X.sel = 0; X.undo = []; X.redo = [];
    X.col = { pre: null, inv: false, h: 0, s: 1, b: 0, c: 0, a: 1, tint: '#ffffff', tintOn: false }; syncCol();
    const [c, r] = detectGrid(X.base, w, h); X.atlas.c = c; X.atlas.r = r; $('#at-c').value = c; $('#at-r').value = r;
    $('#tx-name').textContent = name; $('#tx-dim').textContent = t.w + 'x' + t.h; $('#tx-fmt').textContent = t.fmt.trim();
    $$('#tx-thumbs .th').forEach((d) => d.classList.toggle('on', d.dataset.n === name));
    X.fit = true; X.adj = null; renderLayers(); draw();
  }
  // frames in a sheet: look for fully transparent separator lines
  function detectGrid(px, w, h) {
    const colFill = (x) => { let n = 0, k = 0; for (let y = 0; y < h; y += 2, k++) if (px[(y * w + x) * 4 + 3] > 8) n++; return n / k; };
    const rowFill = (y) => { let n = 0, k = 0; for (let x = 0; x < w; x += 2, k++) if (px[(y * w + x) * 4 + 3] > 8) n++; return n / k; };
    const best = (n, fill) => {
      let pick = 1, score = 0;
      for (const k of [8, 7, 6, 5, 4, 3, 2]) {
        let worst = 0; for (let i = 1; i < k; i++) { const p = Math.round(n * i / k); let m = 1; for (let d = -2; d <= 1; d++) m = Math.min(m, fill(Math.max(0, Math.min(n - 1, p + d)))); worst = Math.max(worst, m); }
        if (worst <= 0.04) { // separators found; prefer more frames
          let mid = 0; for (let i = 0; i < k; i++) mid += fill(Math.min(n - 1, Math.round(n * (i + 0.5) / k))); mid /= k;
          if (mid > 0.02 && k > pick) { pick = k; score = mid; break; }
        }
      }
      return pick;
    };
    return [best(w, colFill), best(h, rowFill)];
  }
  // ---------------- colour pipeline ----------------
  function adjusted() {
    if (X.adj) return X.adj; const C = X.col; let src = X.base;
    if (C.pre && PRE[C.pre]) src = Recolor.recolor(src, PRE[C.pre], 2.2, false);
    const out = new Uint8ClampedArray(src.length); const hr = C.h * Math.PI / 180, ch = Math.cos(hr), sh = Math.sin(hr);
    const tint = hex2rgb(C.tint).map((x) => x / 255); const mono = C.pre === 'mono';
    for (let i = 0; i < src.length; i += 4) {
      let r = src[i], g = src[i + 1], b = src[i + 2];
      if (hr) { const Y = 0.299 * r + 0.587 * g + 0.114 * b, I = 0.596 * r - 0.274 * g - 0.322 * b, Q = 0.211 * r - 0.523 * g + 0.312 * b; const I2 = I * ch - Q * sh, Q2 = I * sh + Q * ch; r = Y + 0.956 * I2 + 0.621 * Q2; g = Y - 0.272 * I2 - 0.647 * Q2; b = Y - 1.106 * I2 + 1.703 * Q2; }
      const L = 0.299 * r + 0.587 * g + 0.114 * b; const s = mono ? 0 : C.s; r = L + (r - L) * s; g = L + (g - L) * s; b = L + (b - L) * s;
      if (C.b) { r += C.b * 255; g += C.b * 255; b += C.b * 255; }
      if (C.c) { const k = 1 + C.c; r = (r - 128) * k + 128; g = (g - 128) * k + 128; b = (b - 128) * k + 128; }
      if (C.tintOn) { r *= tint[0]; g *= tint[1]; b *= tint[2]; }
      let a = src[i + 3] * C.a; if (C.inv) a = 255 - a;
      out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = a;
    }
    const c = canvas(X.w, X.h); c.getContext('2d').putImageData(new ImageData(out, X.w, X.h), 0, 0); return (X.adj = c);
  }
  // ---------------- compose ----------------
  function drawLayer(x, L, cx, cy, cw, ch, k = 1, alpha = 1) {
    const img = L.img; const fit = Math.min(cw / img.width, ch / img.height) * L.s * k;
    x.save(); x.globalAlpha = L.o * alpha; x.translate(cx + L.x * cw / 2, cy + L.y * ch / 2); x.rotate(L.r * Math.PI / 180); x.scale(L.fx ? -1 : 1, L.fy ? -1 : 1);
    x.drawImage(img, -img.width * fit / 2, -img.height * fit / 2, img.width * fit, img.height * fit); x.restore();
  }
  function compose(w = X.w, h = X.h) {
    const c = canvas(w, h), x = c.getContext('2d'); x.drawImage(adjusted(), 0, 0, w, h);
    const A = X.atlas; const C = A.on ? A.c : 1, R = A.on ? A.r : 1; const N = C * R;
    for (const L of X.layers) {
      if (!L.visible) continue;
      for (let f = 0; f < N; f++) {
        const cw = w / C, ch = h / R, cx = (f % C) * cw + cw / 2, cy = Math.floor(f / C) * ch + ch / 2; const t = N > 1 ? f / (N - 1) : 0;
        x.save(); x.beginPath(); x.rect(cx - cw / 2, cy - ch / 2, cw, ch); x.clip();
        drawLayer(x, L, cx, cy, cw, ch, A.on && A.anim ? 0.6 + t * 0.7 : 1, A.on && A.anim ? 1 - t * 0.85 : 1); x.restore();
      }
    }
    return c;
  }
  // ---------------- view ----------------
  const view = $('#tx-view'), cv = $('#tx-cv'), vx = cv.getContext('2d');
  let raf = 0; const draw = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; paint(); }); };
  function paint() {
    if (!X.base) return; const W = view.clientWidth, H = view.clientHeight; cv.width = W; cv.height = H;
    if (X.fit) X.zoom = Math.min((W - 40) / X.t.w, (H - 40) / X.t.h);
    $('#tx-zoom').textContent = Math.round(X.zoom * 100) + '%';
    const dw = X.t.w * X.zoom, dh = X.t.h * X.zoom, ox = (W - dw) / 2 + X.pan[0], oy = (H - dh) / 2 + X.pan[1]; X.vo = [ox, oy, dw, dh];
    let img = compose();
    if (X.ch !== 'rgba' || X.aboost) {
      const c = canvas(X.w, X.h), x = c.getContext('2d'); x.drawImage(img, 0, 0); const id = x.getImageData(0, 0, X.w, X.h), d = id.data;
      for (let i = 0; i < d.length; i += 4) {
        let a = d[i + 3]; if (X.aboost) a = Math.min(255, a * 4);
        const left = X.ch === 'split' && ((i / 4) % X.w) < X.w / 2;
        if (X.ch === 'rgb' || left) a = 255; else if (X.ch === 'alpha' || X.ch === 'split') { d[i] = d[i + 1] = d[i + 2] = a; a = 255; }
        d[i + 3] = a;
      }
      x.putImageData(id, 0, 0); img = c;
    }
    vx.imageSmoothingEnabled = X.zoom < 1; vx.drawImage(img, ox, oy, dw, dh);
    vx.strokeStyle = 'rgba(255,255,255,.85)'; vx.setLineDash([4, 4]); vx.strokeRect(ox + 0.5, oy + 0.5, dw, dh);
    if (X.atlas.grid && (X.atlas.c > 1 || X.atlas.r > 1) && $('#tx-tabs .on').dataset.v === 'atlas') { vx.strokeStyle = 'rgba(80,170,255,.7)'; for (let i = 1; i < X.atlas.c; i++) { const xx = ox + dw * i / X.atlas.c; vx.beginPath(); vx.moveTo(xx, oy); vx.lineTo(xx, oy + dh); vx.stroke(); } for (let j = 1; j < X.atlas.r; j++) { const yy = oy + dh * j / X.atlas.r; vx.beginPath(); vx.moveTo(ox, yy); vx.lineTo(ox + dw, yy); vx.stroke(); } }
    vx.setLineDash([]);
  }
  new ResizeObserver(draw).observe(view);
  $('#tx-fit').onclick = () => { X.fit = true; X.pan = [0, 0]; draw(); };
  $('#tx-100').onclick = () => { X.fit = false; X.zoom = 1; X.pan = [0, 0]; draw(); };
  $('#tx-zin').onclick = () => { X.fit = false; X.zoom *= 1.25; draw(); };
  $('#tx-zout').onclick = () => { X.fit = false; X.zoom /= 1.25; draw(); };
  view.addEventListener('wheel', (e) => { e.preventDefault(); const L = X.layers[X.sel - 1]; if (L && e.shiftKey) { L.s *= e.deltaY < 0 ? 1.05 : 1 / 1.05; syncTf(); draw(); return; } X.fit = false; X.zoom *= e.deltaY < 0 ? 1.1 : 1 / 1.1; draw(); }, { passive: false });
  let vd = null;
  view.addEventListener('mousedown', (e) => { const L = X.layers[X.sel - 1]; vd = { x: e.clientX, y: e.clientY, L, lx: L && L.x, ly: L && L.y, pan: X.pan.slice() }; if (L) push(); });
  addEventListener('mousemove', (e) => {
    if (!vd) return; const dx = e.clientX - vd.x, dy = e.clientY - vd.y;
    if (vd.L && !vd.L.locked) { const cw = X.vo[2] / (X.atlas.on ? X.atlas.c : 1), ch = X.vo[3] / (X.atlas.on ? X.atlas.r : 1); vd.L.x = vd.lx + dx / (cw / 2); vd.L.y = vd.ly + dy / (ch / 2); syncTf(); }
    else X.pan = [vd.pan[0] + dx, vd.pan[1] + dy];
    draw();
  });
  addEventListener('mouseup', () => (vd = null));
  seg($('#tx-bg'), (v) => { view.className = 'tx-view ' + v; });
  seg($('#tx-ch'), (v) => { X.ch = v; draw(); });
  $('#tx-aboost').onclick = (e) => { X.aboost = !X.aboost; e.currentTarget.classList.toggle('on', X.aboost); draw(); };
  seg($('#tx-tabs'), (v) => { $('#tx-p-tf').style.display = v === 'tf' ? '' : 'none'; $('#tx-p-col').style.display = v === 'col' ? '' : 'none'; $('#tx-p-atlas').style.display = v === 'atlas' ? '' : 'none'; draw(); });
  // ---------------- history ----------------
  const snapshot = () => ({ layers: X.layers.map((l) => ({ ...l })), col: { ...X.col }, atlas: { ...X.atlas }, sel: X.sel, base: X.base });
  function push() { X.undo.push(snapshot()); if (X.undo.length > 40) X.undo.shift(); X.redo = []; }
  function restore(s) { if (s.base) X.base = s.base; X.layers = s.layers; X.col = s.col; X.atlas = s.atlas; X.sel = s.sel; X.adj = null; syncCol(); syncTf(); renderLayers(); draw(); }
  $('#tx-undo').onclick = () => { if (!X.undo.length) return; X.redo.push(snapshot()); restore(X.undo.pop()); };
  $('#tx-redo').onclick = () => { if (!X.redo.length) return; X.undo.push(snapshot()); restore(X.redo.pop()); };
  // ---------------- colour controls ----------------
  const cs = {
    h: bindSlider('cl-h', null, null, null, 0, (v) => v + '°', (v) => { X.col.h = v; X.adj = null; draw(); }, () => push()),
    s: bindSlider('cl-s', null, null, null, 1, (v) => Math.round(v * 100) + '%', (v) => { X.col.s = v; X.adj = null; draw(); }, () => push()),
    b: bindSlider('cl-b', null, null, null, 0, (v) => Math.round(v * 100), (v) => { X.col.b = v; X.adj = null; draw(); }, () => push()),
    c: bindSlider('cl-c', null, null, null, 0, (v) => Math.round(v * 100), (v) => { X.col.c = v; X.adj = null; draw(); }, () => push()),
    a: bindSlider('cl-a', null, null, null, 1, (v) => Math.round(v * 100) + '%', (v) => { X.col.a = v; X.adj = null; draw(); }, () => push()),
  };
  function syncCol() { for (const k in cs) cs[k].set(X.col[k]); $('#cl-tint').value = X.col.tint; $('#cl-tinton').checked = X.col.tintOn; $$('[data-pre]').forEach((b) => b.classList.toggle('on', b.dataset.pre === X.col.pre || (b.dataset.pre === 'inv' && X.col.inv))); }
  $$('[data-pre]').forEach((b) => (b.onclick = () => { push(); const p = b.dataset.pre; if (p === 'inv') X.col.inv = !X.col.inv; else X.col.pre = X.col.pre === p ? null : p; X.adj = null; syncCol(); draw(); }));
  $('#cl-tint').oninput = (e) => { X.col.tint = e.target.value; X.col.tintOn = true; $('#cl-tinton').checked = true; X.adj = null; draw(); };
  $('#cl-tint').onchange = () => push();
  $('#cl-tinton').onchange = (e) => { push(); X.col.tintOn = e.target.checked; X.adj = null; draw(); };
  $('#cl-reset').onclick = () => { push(); X.col = { pre: null, inv: false, h: 0, s: 1, b: 0, c: 0, a: 1, tint: '#ffffff', tintOn: false }; X.adj = null; syncCol(); draw(); };
  // ---------------- layers ----------------
  let lid = 0;
  async function addLayer(file) { const img = await loadImg(file); push(); X.layers.push({ id: ++lid, name: file.name, img, visible: true, locked: false, x: 0, y: 0, s: 1, r: 0, fx: false, fy: false, o: 1 }); X.sel = X.layers.length; renderLayers(); syncTf(); draw(); $('#tx-active').textContent = 'Active: ' + file.name; }
  $('#tx-img').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f && X.base) addLayer(f); };
  $('#tx-replimg').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f || !X.base) return; const img = await loadImg(f); push(); const c = canvas(X.w, X.h); c.getContext('2d').drawImage(img, 0, 0, X.w, X.h); X.base = c.getContext('2d').getImageData(0, 0, X.w, X.h).data; X.adj = null; renderLayers(); draw(); toast('Image placed as the whole texture — Apply to Texture to write it'); };
  $('#ly-add').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f && X.base) addLayer(f); };
  $('#ly-dup').onclick = () => { const L = X.layers[X.sel - 1]; if (!L) return toast('Select an image layer'); push(); X.layers.splice(X.sel, 0, { ...L, id: ++lid, name: L.name + ' copy', x: L.x + 0.1, y: L.y + 0.1 }); X.sel++; renderLayers(); draw(); };
  $('#ly-del').onclick = () => { if (!X.sel) return toast('The base texture cannot be deleted'); push(); X.layers.splice(X.sel - 1, 1); X.sel = Math.min(X.sel, X.layers.length); renderLayers(); draw(); };
  $('#ly-up').onclick = () => { const i = X.sel - 1; if (i < 0 || i >= X.layers.length - 1) return; push(); [X.layers[i], X.layers[i + 1]] = [X.layers[i + 1], X.layers[i]]; X.sel++; renderLayers(); draw(); };
  $('#ly-down').onclick = () => { const i = X.sel - 1; if (i < 1) return; push(); [X.layers[i], X.layers[i - 1]] = [X.layers[i - 1], X.layers[i]]; X.sel--; renderLayers(); draw(); };
  function renderLayers() {
    const box = $('#ly-list'); box.innerHTML = ''; $('#ly-count').textContent = X.layers.length + 1 + ' Layer' + (X.layers.length ? 's' : '');
    const mk = (i, name, sub, img, L) => {
      const c = el('canvas', { width: 28, height: 28 }); if (img) { const x = c.getContext('2d'); const k = Math.min(28 / img.width, 28 / img.height); x.drawImage(img, (28 - img.width * k) / 2, (28 - img.height * k) / 2, img.width * k, img.height * k); }
      return el('div', { class: 'layer' + (X.sel === i ? ' on' : ''), onclick: () => { X.sel = i; $('#tx-active').textContent = 'Active: ' + (L ? L.name : 'Base Texture'); renderLayers(); syncTf(); } },
        L ? el('span', { class: 'ic' + (L.visible ? '' : ' off'), 'data-tip': 'إظهار / إخفاء', onclick: (e) => { e.stopPropagation(); push(); L.visible = !L.visible; renderLayers(); draw(); }, html: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>' }) : el('span', { class: 'ic', html: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>' }),
        L ? el('span', { class: 'ic' + (L.locked ? '' : ' off'), 'data-tip': 'قفل الطبقة', onclick: (e) => { e.stopPropagation(); L.locked = !L.locked; renderLayers(); }, html: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/></svg>' }) : el('span', { class: 'ic off', html: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/></svg>' }),
        c, el('div', { class: 'nm' }, name, el('small', {}, sub)), el('span', { class: 'chiplbl', style: 'font-size:9px;padding:1px 6px' }, L ? 'IMG' : 'BASE'));
    };
    for (let i = X.layers.length; i >= 1; i--) { const L = X.layers[i - 1]; box.append(mk(i, L.name, Math.round(L.o * 100) + '% · ' + L.img.width + 'x' + L.img.height, L.img, L)); }
    if (X.base) { const b = canvas(X.w, X.h); b.getContext('2d').putImageData(new ImageData(X.base, X.w, X.h), 0, 0); box.append(mk(0, 'Base Texture', '100% · ' + (X.t ? X.t.w + 'x' + X.t.h : ''), b, null)); }
  }
  // ---------------- transform ----------------
  const tf = {
    x: bindSlider('tf-x', null, null, null, 0, (v) => v.toFixed(2), (v) => setL('x', v), () => push()),
    y: bindSlider('tf-y', null, null, null, 0, (v) => v.toFixed(2), (v) => setL('y', v), () => push()),
    s: bindSlider('tf-s', null, null, null, 1, (v) => Math.round(v * 100) + '%', (v) => setL('s', v), () => push()),
    r: bindSlider('tf-r', null, null, null, 0, (v) => v + '°', (v) => setL('r', v), () => push()),
    o: bindSlider('tf-o', null, null, null, 1, (v) => Math.round(v * 100) + '%', (v) => setL('o', v), () => push()),
  };
  function setL(k, v) { const L = X.layers[X.sel - 1]; if (!L) return; L[k] = v; draw(); }
  function syncTf() { const L = X.layers[X.sel - 1]; for (const k in tf) tf[k].set(L ? L[k] : k === 's' || k === 'o' ? 1 : 0); }
  const needL = (fn) => () => { const L = X.layers[X.sel - 1]; if (!L) return toast('Select an image layer first (Layers panel)'); push(); fn(L); syncTf(); draw(); };
  $('#tf-fit').onclick = needL((L) => { L.s = 1; L.x = 0; L.y = 0; });
  $('#tf-fill').onclick = needL((L) => { const cw = X.w / (X.atlas.on ? X.atlas.c : 1), ch = X.h / (X.atlas.on ? X.atlas.r : 1); const fit = Math.min(cw / L.img.width, ch / L.img.height), fill = Math.max(cw / L.img.width, ch / L.img.height); L.s = fill / fit; L.x = 0; L.y = 0; });
  $('#tf-center').onclick = needL((L) => { L.x = 0; L.y = 0; });
  $('#tf-reset').onclick = needL((L) => Object.assign(L, { x: 0, y: 0, s: 1, r: 0, fx: false, fy: false, o: 1 }));
  $('#tf-r90').onclick = needL((L) => { L.r = ((L.r + 90 + 180) % 360) - 180; });
  $('#tf-fx').onclick = needL((L) => (L.fx = !L.fx));
  $('#tf-fy').onclick = needL((L) => (L.fy = !L.fy));
  // ---------------- atlas ----------------
  $('#at-c').onchange = (e) => { push(); X.atlas.c = Math.max(1, +e.target.value || 1); draw(); };
  $('#at-r').onchange = (e) => { push(); X.atlas.r = Math.max(1, +e.target.value || 1); draw(); };
  $('#at-detect').onclick = () => { if (!X.base) return; const [c, r] = detectGrid(X.base, X.w, X.h); X.atlas.c = c; X.atlas.r = r; $('#at-c').value = c; $('#at-r').value = r; draw(); toast(`Detected ${c} × ${r} frames`); };
  $('#at-on').onchange = (e) => { push(); X.atlas.on = e.target.checked; draw(); };
  $('#at-grid').onchange = (e) => { X.atlas.grid = e.target.checked; draw(); };
  $('#at-anim').onchange = (e) => { push(); X.atlas.anim = e.target.checked; draw(); };
  // ---------------- apply / export ----------------
  $('#tx-apply').onclick = async () => {
    if (!X.base) return; const c = compose(X.t.w, X.t.h); const rgba = new Uint8Array(c.getContext('2d').getImageData(0, 0, X.t.w, X.t.h).data.buffer);
    await api.txSet({ slot: SLOT, name: X.cur, rgba }); X.mod.add(X.cur); thumbCache.delete(X.cur); renderThumbs(); toast('Applied to ' + X.cur + ' — click Save Pack when done');
  };
  $('#tx-reset').onclick = async () => { if (!X.cur) return; await api.txReset({ slot: SLOT, name: X.cur }); X.mod.delete(X.cur); thumbCache.delete(X.cur); renderThumbs(); select(X.cur); };
  $('#tx-resetall').onclick = async () => { if (!X.meta) return; await api.txReset({ slot: SLOT }); X.mod.clear(); thumbCache.clear(); renderThumbs(); if (X.cur) select(X.cur); toast('All textures reset'); };
  $('#tx-png').onclick = () => { if (!X.base) return; compose(X.t.w, X.t.h).toBlob(async (b) => { const p = await api.saveFile({ title: 'Export PNG', defaultName: X.cur + '.png', filters: [{ name: 'PNG', extensions: ['png'] }], data: new Uint8Array(await b.arrayBuffer()) }); if (p) toast('Saved ' + p); }); };
  $('#tx-dds').onclick = async () => { if (!X.cur) return; const d = await api.txDds({ slot: SLOT, name: X.cur }); const p = await api.saveFile({ title: 'Export DDS', defaultName: X.cur + '.dds', filters: [{ name: 'DDS', extensions: ['dds'] }], data: d }); if (p) toast('Saved ' + p); };
  $('#tx-save').onclick = async () => {
    if (!X.meta) return toast('Open a package first'); if (!X.mod.size) toast('Tip: click Apply to Texture before saving');
    const ext = X.meta.name.split('.').pop(); const p = await api.savePath({ title: 'Save Pack', defaultName: X.meta.name.replace(/\.(\w+)$/, '_980.$1'), filters: [{ name: ext.toUpperCase(), extensions: [ext] }] }); if (!p) return;
    try { await api.txSave({ slot: SLOT, out: p }); toast('Saved ' + p); api.openPath(p); } catch (e) { toast('Error: ' + e.message); }
  };
  onPage('btex', draw);
  window.TextureBoot = async () => { const f = store.get('txLast'); if (f && (await api.exists(f))) open(f); };
}
