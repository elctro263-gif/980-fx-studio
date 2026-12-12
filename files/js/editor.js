// 980 FX Studio — full texture editor (layers, shapes, text, brush) — © 980
{
  const { $, $$, el, toast, api } = U;
  const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const clone = (c) => { const o = cvs(c.width, c.height); o.getContext('2d').drawImage(c, 0, 0); return o; };
  const I = (d) => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICONS = {
    select: I('<path d="M5 3l14 8-6 2-3 7z"/>'), hand: I('<path d="M8 13V5a1.5 1.5 0 013 0v6m0-1V4a1.5 1.5 0 013 0v7m0-5a1.5 1.5 0 013 0v8a6 6 0 01-6 6h-1a6 6 0 01-5-3l-3-5a1.5 1.5 0 012.5-1.5L8 13"/>'),
    crop: I('<path d="M6 2v14h14M2 6h14v14"/>'), circle: I('<circle cx="12" cy="12" r="8"/>'), adj: I('<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>'),
    fit: I('<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>'), text: I('<path d="M4 7V4h16v3M9 20h6M12 4v16"/>'), image: I('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="12" cy="12" r="4"/>'),
    contrast: I('<circle cx="12" cy="12" r="9"/><path d="M12 3v18a9 9 0 000-18z" fill="currentColor"/>'), rot: I('<path d="M21 12a9 9 0 11-3-6.7L21 8"/><path d="M21 3v5h-5"/>'),
    fliph: I('<path d="M12 3v18M16 7l4 5-4 5zM8 7l-4 5 4 5z"/>'), flipv: I('<path d="M3 12h18M7 8l5-4 5 4zM7 16l5 4 5-4z"/>'), reset: I('<path d="M3 12a9 9 0 103-6.7L3 8"/><path d="M3 3v5h5"/>'),
    brush: I('<path d="M18 2l4 4-11 11-4-4z"/><path d="M7 13l-3 3c-1 1-1 3-2 5 2-1 4-1 5-2l3-3"/>'), eraser: I('<path d="M20 20H8l-5-5 10-10 8 8-6 7"/><path d="M7 11l6 6"/>'), pick: I('<path d="M2 22l1-4 11-11 3 3L6 21zM14 7l3-3 3 3-3 3"/>'),
  };
  const E = { open: false, w: 0, h: 0, base: null, baseAdj: { b: 100, c: 100, s: 100, h: 0, blur: 0 }, layers: [], sel: -1, tool: 'select', zoom: 1, ox: 0, oy: 0, tab: 'layers', undo: [], redo: [], brush: { color: '#ffffff', size: 24 }, dirty: false, onSave: null, lock: true };
  const stage = $('#ed-stage'), cv = $('#ed-cv'), cx = cv.getContext('2d');
  let comp = null, compDirty = true;
  const layer = () => (E.sel >= 0 ? E.layers[E.sel] : null);
  // ---------------- history ----------------
  const snap = (withBase) => ({ layers: E.layers.map((l) => ({ ...l, adj: { ...l.adj } })), sel: E.sel, baseAdj: { ...E.baseAdj }, base: withBase ? clone(E.base) : null });
  function push(withBase) { E.undo.push(snap(withBase)); if (E.undo.length > 40) E.undo.shift(); E.redo = []; E.dirty = true; }
  function restore(s) { E.layers = s.layers; E.sel = Math.min(s.sel, E.layers.length - 1); E.baseAdj = s.baseAdj; if (s.base) E.base = s.base; changed(true); }
  function undo() { if (!E.undo.length) return; const s = E.undo.pop(); E.redo.push(snap(!!s.base)); restore(s); }
  function redo() { if (!E.redo.length) return; const s = E.redo.pop(); E.undo.push(snap(!!s.base)); restore(s); }
  // ---------------- compose ----------------
  const filt = (a) => `brightness(${a.b}%) contrast(${a.c}%) saturate(${a.s}%) hue-rotate(${a.h}deg)` + (a.blur ? ` blur(${a.blur}px)` : '');
  function shapePath(c, shape, w, h, inset = 0) {
    c.beginPath(); const x = inset, y = inset, W = w - inset * 2, H = h - inset * 2;
    if (shape === 'circle') { const r = Math.min(W, H) / 2; c.arc(w / 2, h / 2, Math.max(0, r), 0, Math.PI * 2); }
    else if (shape === 'ellipse') c.ellipse(w / 2, h / 2, Math.max(0, W / 2), Math.max(0, H / 2), 0, 0, Math.PI * 2);
    else if (shape === 'rounded') c.roundRect(x, y, W, H, Math.min(W, H) * 0.18);
    else c.rect(x, y, W, H);
  }
  function renderLayer(L) {
    const w = Math.max(1, Math.abs(L.w)), h = Math.max(1, Math.abs(L.h)); const c = cvs(w, h), x = c.getContext('2d');
    x.filter = filt(L.adj); x.drawImage(L.src, 0, 0, w, h); x.filter = 'none';
    if (L.shape !== 'square' || L.feather > 0) {
      const m = cvs(w, h), mx = m.getContext('2d'); if (L.feather > 0) mx.filter = `blur(${L.feather / 2}px)`; mx.fillStyle = '#000'; shapePath(mx, L.shape, w, h, L.feather > 0 ? L.feather : 0); mx.fill();
      x.globalCompositeOperation = 'destination-in'; x.drawImage(m, 0, 0); x.globalCompositeOperation = 'source-over';
    }
    if (L.border > 0) { x.globalAlpha = L.borderOp; x.strokeStyle = L.borderColor; x.lineWidth = L.border * 2; shapePath(x, L.shape, w, h); x.save(); x.clip(); x.stroke(); x.restore(); x.globalAlpha = 1; }
    return c;
  }
  function compose(w = E.w, h = E.h) {
    const c = cvs(w, h), x = c.getContext('2d'); const k = w / E.w;
    x.filter = filt(E.baseAdj); x.drawImage(E.base, 0, 0, w, h); x.filter = 'none';
    for (const L of E.layers) {
      if (!L.visible) continue; const img = renderLayer(L);
      x.save(); x.globalAlpha = L.opacity; x.globalCompositeOperation = L.blend; x.translate(L.x * k, L.y * k); x.rotate(L.rot * Math.PI / 180); x.scale((L.fx ? -1 : 1) * k, (L.fy ? -1 : 1) * k);
      x.drawImage(img, -Math.abs(L.w) / 2, -Math.abs(L.h) / 2, Math.abs(L.w), Math.abs(L.h)); x.restore();
    }
    return c;
  }
  // ---------------- view ----------------
  function fitView() { const W = stage.clientWidth, H = stage.clientHeight; E.zoom = Math.min((W - 80) / E.w, (H - 80) / E.h); E.ox = (W - E.w * E.zoom) / 2; E.oy = (H - E.h * E.zoom) / 2; }
  const toTex = (mx, my) => [(mx - E.ox) / E.zoom, (my - E.oy) / E.zoom];
  const toScr = (x, y) => [E.ox + x * E.zoom, E.oy + y * E.zoom];
  function corners(L) { const a = L.rot * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), hw = Math.abs(L.w) / 2, hh = Math.abs(L.h) / 2; return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([u, v]) => [L.x + u * cs - v * sn, L.y + u * sn + v * cs]); }
  function local(L, x, y) { const a = -L.rot * Math.PI / 180, dx = x - L.x, dy = y - L.y; return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)]; }
  function hit(L, x, y) { const [u, v] = local(L, x, y); return Math.abs(u) <= Math.abs(L.w) / 2 && Math.abs(v) <= Math.abs(L.h) / 2; }
  function handles(L) { const c = corners(L); const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; const top = mid(c[0], c[1]); const a = L.rot * Math.PI / 180; const rh = [top[0] + Math.sin(a) * 28 / E.zoom, top[1] - Math.cos(a) * 28 / E.zoom];
    return { nw: c[0], ne: c[1], se: c[2], sw: c[3], n: top, e: mid(c[1], c[2]), s: mid(c[2], c[3]), w: mid(c[3], c[0]), rot: rh }; }
  function draw() {
    if (!E.open) return; const W = stage.clientWidth, H = stage.clientHeight; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    if (compDirty || !comp) { comp = compose(); compDirty = false; }
    cx.clearRect(0, 0, W, H); cx.imageSmoothingEnabled = E.zoom < 2; cx.drawImage(comp, E.ox, E.oy, E.w * E.zoom, E.h * E.zoom);
    cx.strokeStyle = 'rgba(255,255,255,.35)'; cx.lineWidth = 1; cx.strokeRect(E.ox - 0.5, E.oy - 0.5, E.w * E.zoom + 1, E.h * E.zoom + 1);
    const L = layer();
    if (L) {
      const c = corners(L).map((p) => toScr(...p)); cx.strokeStyle = '#fff'; cx.lineWidth = 1.2; cx.beginPath(); c.forEach((p, i) => (i ? cx.lineTo(...p) : cx.moveTo(...p))); cx.closePath(); cx.stroke();
      const hs = handles(L); const t = toScr(...hs.n), r = toScr(...hs.rot); cx.beginPath(); cx.moveTo(...t); cx.lineTo(...r); cx.stroke();
      for (const k in hs) { const [x, y] = toScr(...hs[k]); cx.fillStyle = k === 'rot' ? '#e0141f' : '#fff'; cx.strokeStyle = '#000'; if (k === 'rot') { cx.beginPath(); cx.arc(x, y, 5, 0, 7); cx.fill(); cx.stroke(); } else { cx.fillRect(x - 4, y - 4, 8, 8); cx.strokeRect(x - 4, y - 4, 8, 8); } }
    }
    if (drag && drag.kind === 'crop') { const [a, b] = toScr(drag.x0, drag.y0), [c2, d] = toScr(drag.x1, drag.y1); cx.setLineDash([5, 4]); cx.strokeStyle = '#ff4b55'; cx.strokeRect(Math.min(a, c2), Math.min(b, d), Math.abs(c2 - a), Math.abs(d - b)); cx.setLineDash([]); }
    if ((E.tool === 'brush' || E.tool === 'eraser') && cursor) { cx.strokeStyle = '#fff'; cx.beginPath(); cx.arc(cursor[0], cursor[1], E.brush.size / 2 * E.zoom, 0, 7); cx.stroke(); }
  }
  let rq = 0; const redraw = () => { if (!rq) rq = requestAnimationFrame(() => { rq = 0; draw(); }); };
  function changed(panel) { compDirty = true; redraw(); if (panel) renderPane(); }
  new ResizeObserver(() => redraw()).observe(stage);
  // ---------------- layers ----------------
  let lid = 0;
  const newLayer = (o) => ({ id: ++lid, type: 'image', name: 'Layer', x: E.w / 2, y: E.h / 2, w: 100, h: 100, rot: 0, fx: false, fy: false, opacity: 1, blend: 'source-over', visible: true, shape: 'square', feather: 0, border: 0, borderColor: '#ffffff', borderOp: 1, adj: { b: 100, c: 100, s: 100, h: 0, blur: 0 }, ...o });
  async function addImage() {
    const i = el('input', { type: 'file', accept: 'image/*' }); i.onchange = async () => { const f = i.files[0]; if (!f) return; let img; try { img = await U.loadImg(f); } catch (e) { return; }
      const src = cvs(img.width, img.height); src.getContext('2d').drawImage(img, 0, 0); const k = Math.min(E.w / src.width, E.h / src.height) * 0.6;
      push(); E.layers.push(newLayer({ name: f.name.replace(/\.\w+$/, ''), src, w: src.width * k, h: src.height * k })); E.sel = E.layers.length - 1; E.tab = 'layers'; changed(true); }; i.click();
  }
  function textSrc(L) { const fs = 96; const m = cvs(4, 4).getContext('2d'); m.font = `${L.bold ? 900 : 600} ${fs}px ${L.font}`; const lines = L.text.split('\n'); const w = Math.max(...lines.map((s) => m.measureText(s).width)) + 20, h = lines.length * fs * 1.15 + 20;
    const c = cvs(w, h), x = c.getContext('2d'); x.font = m.font; x.fillStyle = L.color; x.textBaseline = 'top'; if (L.stroke) { x.lineWidth = 8; x.strokeStyle = L.strokeColor; lines.forEach((s, i) => x.strokeText(s, 10, 10 + i * fs * 1.15)); } lines.forEach((s, i) => x.fillText(s, 10, 10 + i * fs * 1.15)); return c; }
  function addText() { const L = newLayer({ type: 'text', name: 'Text', text: '980', font: 'Segoe UI', bold: true, color: '#ffffff', stroke: false, strokeColor: '#000000' }); L.src = textSrc(L); const k = E.w * 0.4 / L.src.width; L.w = L.src.width * k; L.h = L.src.height * k; push(); E.layers.push(L); E.sel = E.layers.length - 1; E.tab = 'shape'; changed(true); }
  function shapeSrc(L) { const c = cvs(256, 256), x = c.getContext('2d'); x.fillStyle = L.fill; if (L.kind === 'ellipse') { x.beginPath(); x.ellipse(128, 128, 128, 128, 0, 0, 7); x.fill(); } else x.fillRect(0, 0, 256, 256); return c; }
  function addShape() { const L = newLayer({ type: 'shape', name: 'Shape', kind: 'rect', fill: '#e0141f', w: E.w * 0.3, h: E.h * 0.3 }); L.src = shapeSrc(L); push(); E.layers.push(L); E.sel = E.layers.length - 1; E.tab = 'shape'; changed(true); }
  function delLayer() { if (E.sel < 0) return; push(); E.layers.splice(E.sel, 1); E.sel = Math.min(E.sel, E.layers.length - 1); changed(true); }
  // ---------------- tools ----------------
  const TOOLS = [['select', 'تحديد وتحريك (V)'], ['hand', 'تحريك الصورة (H)'], ['crop', 'قص الطبقة: اسحب مربع (C)'], ['circle', 'شكل دائري للطبقة'], ['adj', 'التعديلات'], ['fit', 'الطبقة تملأ الصورة'], ['text', 'إضافة نص (T)'], ['image', 'إضافة صورة'], ['contrast', 'سطوع وتباين'], '-', ['rot', 'تدوير 90°'], ['fliph', 'قلب أفقي'], ['flipv', 'قلب عمودي'], ['reset', 'رجّع الطبقة لوضعها الأصلي'], '-', ['brush', 'فرشاة (B)'], ['eraser', 'ممحاة (E)'], ['pick', 'قطّارة: تاخذ لون من الصورة (I)']];
  const MODE = new Set(['select', 'hand', 'crop', 'brush', 'eraser', 'pick']);
  function renderTools() {
    const box = $('#ed-tools'); box.innerHTML = '';
    for (const t of TOOLS) { if (t === '-') { box.append(el('hr')); continue; } const [k, tip] = t; const b = el('button', { class: E.tool === k ? 'on' : '', 'data-tip': tip, onclick: () => tool(k) }); b.innerHTML = ICONS[k]; box.append(b); }
  }
  function needL() { const L = layer(); if (!L) toast('Select a layer first', 'error'); return L; }
  function tool(k) {
    if (MODE.has(k)) { E.tool = k; renderTools(); renderPane(); redraw(); return; }
    if (k === 'adj' || k === 'contrast') { E.tab = 'adj'; return renderPane(); }
    if (k === 'text') return addText(); if (k === 'image') return addImage();
    const L = needL(); if (!L) return; push();
    if (k === 'circle') L.shape = L.shape === 'circle' ? 'square' : 'circle';
    if (k === 'fit') { const s = Math.max(E.w / Math.abs(L.w), E.h / Math.abs(L.h)); L.w *= s; L.h *= s; L.x = E.w / 2; L.y = E.h / 2; L.rot = 0; }
    if (k === 'rot') L.rot = ((L.rot + 90 + 180) % 360) - 180; if (k === 'fliph') L.fx = !L.fx; if (k === 'flipv') L.fy = !L.fy;
    if (k === 'reset') { const s = L.src; const kk = Math.min(E.w / s.width, E.h / s.height) * 0.6; Object.assign(L, { x: E.w / 2, y: E.h / 2, w: s.width * kk, h: s.height * kk, rot: 0, fx: false, fy: false }); }
    changed(true);
  }
  // ---------------- mouse ----------------
  let drag = null, cursor = null;
  const mpos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function sample(x, y) { if (!comp || x < 0 || y < 0 || x >= E.w || y >= E.h) return null; return comp.getContext('2d').getImageData(x | 0, y | 0, 1, 1).data; }
  cv.addEventListener('mousedown', (e) => {
    const [mx, my] = mpos(e); const [x, y] = toTex(mx, my);
    if (E.tool === 'hand' || e.button === 1 || e.button === 2 || space) { drag = { kind: 'pan', mx, my, ox: E.ox, oy: E.oy }; return; }
    if (E.tool === 'pick' || e.altKey) { const p = sample(x, y); if (p) { E.brush.color = U.rgb2hex(p[0], p[1], p[2]); toast('Colour ' + E.brush.color.toUpperCase(), 'OK'); renderPane(); } return; }
    if (E.tool === 'crop') { if (!needL()) return; drag = { kind: 'crop', x0: x, y0: y, x1: x, y1: y }; return; }
    if (E.tool === 'brush' || E.tool === 'eraser') { const L = layer(); push(!L); if (L) L.src = clone(L.src); drag = { kind: 'paint', last: [x, y] }; paint(x, y, x, y); return; }
    const L = layer();
    if (L) { const hs = handles(L); for (const k in hs) { const [hx, hy] = toScr(...hs[k]); if (Math.abs(hx - mx) < 8 && Math.abs(hy - my) < 8) { push(); drag = { kind: k === 'rot' ? 'rot' : 'size', h: k, L, start: { ...L }, x, y }; return; } } }
    for (let i = E.layers.length - 1; i >= 0; i--) { const Li = E.layers[i]; if (Li.visible && hit(Li, x, y)) { if (E.sel !== i) { E.sel = i; renderPane(); } push(); drag = { kind: 'move', L: Li, sx: Li.x, sy: Li.y, x, y }; redraw(); return; } }
    if (E.sel !== -1) { E.sel = -1; renderPane(); redraw(); }
  });
  addEventListener('mousemove', (e) => {
    if (!E.open) return; const [mx, my] = mpos(e); const [x, y] = toTex(mx, my); cursor = [mx, my];
    $('#ed-cur').textContent = x >= 0 && y >= 0 && x < E.w && y < E.h ? `X: ${x | 0}, Y: ${y | 0}` : 'X: -, Y: -';
    const p = sample(x, y); if (p) { const h = U.rgb2hex(p[0], p[1], p[2]).toUpperCase(); $('#ed-col').textContent = `${h} rgba(${p[0]}, ${p[1]}, ${p[2]}, ${(p[3] / 255).toFixed(2)})`; $('#ed-sw').style.background = h; }
    if (!drag) { if (E.tool === 'brush' || E.tool === 'eraser') redraw(); return; }
    if (drag.kind === 'pan') { E.ox = drag.ox + mx - drag.mx; E.oy = drag.oy + my - drag.my; return redraw(); }
    if (drag.kind === 'crop') { drag.x1 = x; drag.y1 = y; return redraw(); }
    if (drag.kind === 'paint') { paint(drag.last[0], drag.last[1], x, y); drag.last = [x, y]; return; }
    const L = drag.L;
    if (drag.kind === 'move') { L.x = drag.sx + x - drag.x; L.y = drag.sy + y - drag.y; }
    if (drag.kind === 'rot') { L.rot = Math.round(Math.atan2(y - L.y, x - L.x) * 180 / Math.PI + 90); if (e.shiftKey) L.rot = Math.round(L.rot / 15) * 15; }
    if (drag.kind === 'size') {
      const s = drag.start; const [u, v] = local(s, x, y); const hk = drag.h; let w = Math.abs(s.w), h = Math.abs(s.h);
      if (hk.includes('e')) w = Math.max(4, u + Math.abs(s.w) / 2); if (hk.includes('w')) w = Math.max(4, Math.abs(s.w) / 2 - u);
      if (hk.includes('s')) h = Math.max(4, v + Math.abs(s.h) / 2); if (hk === 'n' || hk === 'nw' || hk === 'ne') h = Math.max(4, Math.abs(s.h) / 2 - v);
      if (E.lock && hk.length === 2) { const k = Math.max(w / Math.abs(s.w), h / Math.abs(s.h)); w = Math.abs(s.w) * k; h = Math.abs(s.h) * k; }
      // keep the opposite side fixed
      const a = s.rot * Math.PI / 180; const du = (hk.includes('e') ? 1 : hk.includes('w') ? -1 : 0) * (w - Math.abs(s.w)) / 2, dv = (hk.includes('s') ? 1 : (hk === 'n' || hk === 'nw' || hk === 'ne') ? -1 : 0) * (h - Math.abs(s.h)) / 2;
      L.w = w; L.h = h; L.x = s.x + du * Math.cos(a) - dv * Math.sin(a); L.y = s.y + du * Math.sin(a) + dv * Math.cos(a);
    }
    changed(); syncPos();
  });
  addEventListener('mouseup', () => {
    if (!drag) return;
    if (drag.kind === 'crop') { const L = layer(); if (L) { const p = [[drag.x0, drag.y0], [drag.x1, drag.y1]].map(([x, y]) => local(L, x, y)); const W = Math.abs(L.w), H = Math.abs(L.h); const sx = L.src.width / W, sy = L.src.height / H;
      let u0 = Math.max(-W / 2, Math.min(p[0][0], p[1][0])), u1 = Math.min(W / 2, Math.max(p[0][0], p[1][0])), v0 = Math.max(-H / 2, Math.min(p[0][1], p[1][1])), v1 = Math.min(H / 2, Math.max(p[0][1], p[1][1]));
      if (u1 - u0 > 3 && v1 - v0 > 3) { push(); const c = cvs((u1 - u0) * sx, (v1 - v0) * sy); c.getContext('2d').drawImage(L.src, (u0 + W / 2) * sx, (v0 + H / 2) * sy, c.width, c.height, 0, 0, c.width, c.height); const cu = (u0 + u1) / 2, cv2 = (v0 + v1) / 2, a = L.rot * Math.PI / 180; L.x += cu * Math.cos(a) - cv2 * Math.sin(a); L.y += cu * Math.sin(a) + cv2 * Math.cos(a); L.src = c; L.w = u1 - u0; L.h = v1 - v0; changed(true); } } }
    if (drag.kind === 'move' || drag.kind === 'size' || drag.kind === 'rot') renderPane();
    drag = null; redraw();
  });
  cv.addEventListener('wheel', (e) => { e.preventDefault(); const [mx, my] = mpos(e); const k = e.deltaY < 0 ? 1.12 : 1 / 1.12; E.ox = mx - (mx - E.ox) * k; E.oy = my - (my - E.oy) * k; E.zoom *= k; redraw(); }, { passive: false });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  function paint(x0, y0, x1, y1) {
    const L = layer(); let tgt = E.base, map = (x, y) => [x, y], sc = 1;
    if (L) { tgt = L.src; sc = L.src.width / Math.abs(L.w); map = (x, y) => { const [u, v] = local(L, x, y); return [(u * (L.fx ? -1 : 1) + Math.abs(L.w) / 2) * sc, (v * (L.fy ? -1 : 1) + Math.abs(L.h) / 2) * (L.src.height / Math.abs(L.h))]; }; }
    const c = tgt.getContext('2d'); const [a, b] = map(x0, y0), [d, f] = map(x1, y1); c.save(); c.globalCompositeOperation = E.tool === 'eraser' ? 'destination-out' : 'source-over';
    c.strokeStyle = E.brush.color; c.lineCap = c.lineJoin = 'round'; c.lineWidth = E.brush.size * sc; c.beginPath(); c.moveTo(a, b); c.lineTo(d, f); c.stroke(); c.restore(); changed();
  }
  let space = false;
  addEventListener('keydown', (e) => {
    if (!E.open || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if (e.code === 'Space') space = true;
    if (e.key === 'Delete') delLayer();
    if (e.ctrlKey && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    if (e.ctrlKey && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
    const map = { v: 'select', h: 'hand', c: 'crop', b: 'brush', e: 'eraser', i: 'pick', t: 'text' }; if (!e.ctrlKey && map[e.key.toLowerCase()]) tool(map[e.key.toLowerCase()]);
  });
  addEventListener('keyup', (e) => { if (e.code === 'Space') space = false; });
  // ---------------- side panel ----------------
  $$('#ed-tabs span').forEach((s) => (s.onclick = () => { E.tab = s.dataset.v; renderPane(); }));
  const sec = (t, r) => el('div', { class: 'sec' }, el('span', {}, t), r ? el('span', { style: 'color:#ddd' }, r) : null);
  const numIn = (v, on, step = 1) => { const i = el('input', { type: 'number', step }); i.value = Math.round(v * 100) / 100; i.onchange = () => on(+i.value); return i; };
  const lab = (t, inp) => el('div', {}, el('label', {}, t), inp);
  const rangeRow = (t, v, min, max, step, fmt, on, end) => { const val = el('b', {}, fmt(v)); const r = el('input', { type: 'range', min, max, step }); r.value = v; r.oninput = () => { val.textContent = fmt(+r.value); on(+r.value); }; r.onchange = () => end && end(); return el('div', { style: 'margin:8px 0' }, el('div', { class: 'row', style: 'justify-content:space-between;font-size:11px;color:#999' }, t, val), r); };
  let posRefs = null;
  function syncPos() { const L = layer(); if (!posRefs || !L) return; posRefs.x.value = Math.round(L.x); posRefs.y.value = Math.round(L.y); posRefs.w.value = Math.round(Math.abs(L.w)); posRefs.h.value = Math.round(Math.abs(L.h)); posRefs.r.value = Math.round(L.rot); }
  function renderPane() {
    $$('#ed-tabs span').forEach((s) => s.classList.toggle('on', s.dataset.v === E.tab)); $('#ed-tab-layers').textContent = `Layers (${E.layers.length + 1})`;
    const p = $('#ed-pane'); p.innerHTML = ''; posRefs = null; const L = layer();
    if (E.tool === 'brush' || E.tool === 'eraser' || E.tool === 'pick') {
      p.append(sec(E.tool === 'eraser' ? 'Eraser' : E.tool === 'pick' ? 'Eyedropper' : 'Brush', L ? 'on: ' + L.name : 'on: Base'));
      const col = el('input', { type: 'color' }); col.value = E.brush.color; col.oninput = () => (E.brush.color = col.value);
      p.append(el('div', { class: 'g2' }, lab('Color', col), lab('Size (px)', numIn(E.brush.size, (v) => (E.brush.size = Math.max(1, v)))))); p.append(el('div', { style: 'height:8px' }));
    }
    if (E.tab === 'shape') {
      if (!L) { p.append(el('div', { class: 'dim', style: 'font-size:12px' }, 'Select a layer to edit its shape and position.')); return; }
      p.append(sec('Image Shape', L.shape.toUpperCase()));
      const sh = el('div', { class: 'shapes' }); [['square', 'Square', '0'], ['circle', 'Circle', '50%'], ['rounded', 'Rounded', '4px'], ['ellipse', 'Ellipse', '50%/35%']].forEach(([v, t, br]) => sh.append(el('span', { class: L.shape === v ? 'on' : '', onclick: () => { push(); L.shape = v; changed(true); } }, el('i', { style: `border-radius:${br}` + (v === 'ellipse' ? ';width:20px;height:13px' : '') }), t))); p.append(sh);
      p.append(rangeRow('Feather / Soft Edge', L.feather, 0, 120, 1, (v) => v + 'px', (v) => { L.feather = v; changed(); }, () => push()));
      const bc = el('input', { type: 'color' }); bc.value = L.borderColor; bc.oninput = () => { L.borderColor = bc.value; changed(); };
      p.append(el('div', { class: 'g2', style: 'grid-template-columns:1fr 1fr 1fr' }, lab('Border:', numIn(L.border, (v) => { push(); L.border = Math.max(0, v); changed(); })), lab('Color:', bc), lab('Opacity:', numIn(L.borderOp * 100, (v) => { L.borderOp = Math.max(0, Math.min(100, v)) / 100; changed(); }))));
      const lockB = el('button', { class: 'btn xs' + (E.lock ? ' on' : ''), onclick: () => { E.lock = !E.lock; renderPane(); } }, E.lock ? 'Aspect Locked' : 'Aspect Free');
      p.append(el('div', { class: 'sec' }, el('span', {}, 'Position & Size'), lockB));
      posRefs = { x: numIn(L.x, (v) => { push(); L.x = v; changed(); }), y: numIn(L.y, (v) => { push(); L.y = v; changed(); }), w: numIn(Math.abs(L.w), (v) => { push(); const k = v / Math.abs(L.w); L.w = v; if (E.lock) L.h *= k; changed(true); }), h: numIn(Math.abs(L.h), (v) => { push(); const k = v / Math.abs(L.h); L.h = v; if (E.lock) L.w *= k; changed(true); }), r: numIn(L.rot, (v) => { push(); L.rot = v; changed(); }) };
      p.append(el('div', { class: 'g2' }, lab('X:', posRefs.x), lab('Y:', posRefs.y), lab('W:', posRefs.w), lab('H:', posRefs.h), lab('R:', posRefs.r)));
      p.append(sec('Smart Alignment'));
      const al = (t, f) => el('button', { class: 'btn xs', onclick: () => { push(); f(); changed(true); } }, t); const bw = () => Math.abs(L.w) / 2, bh = () => Math.abs(L.h) / 2;
      p.append(el('div', { class: 'g4' }, al('Center', () => { L.x = E.w / 2; L.y = E.h / 2; }), al('Cent H', () => (L.x = E.w / 2)), al('Cent V', () => (L.y = E.h / 2)), al('Fill', () => { L.w = E.w; L.h = E.h; L.x = E.w / 2; L.y = E.h / 2; L.rot = 0; }), al('Left', () => (L.x = bw())), al('Top', () => (L.y = bh())), al('Right', () => (L.x = E.w - bw())), al('Bottom', () => (L.y = E.h - bh()))));
      if (L.type === 'text') {
        p.append(sec('Text')); const ta = el('textarea', { rows: 2, style: 'width:100%;background:#0b0809' }); ta.value = L.text; const re = () => { const ow = L.src.width; L.src = textSrc(L); const k = Math.abs(L.w) / ow; L.w = L.src.width * k; L.h = L.src.height * k; changed(); };
        ta.oninput = () => { L.text = ta.value || ' '; re(); }; const tc = el('input', { type: 'color' }); tc.value = L.color; tc.oninput = () => { L.color = tc.value; re(); };
        const fsel = el('select', {}, ...['Segoe UI', 'Arial Black', 'Impact', 'Georgia', 'Consolas', 'Comic Sans MS'].map((f) => el('option', { value: f }, f))); fsel.value = L.font; fsel.onchange = () => { L.font = fsel.value; re(); };
        const sc = el('input', { type: 'color' }); sc.value = L.strokeColor; sc.oninput = () => { L.strokeColor = sc.value; L.stroke = true; re(); };
        p.append(ta, el('div', { class: 'g2', style: 'margin-top:8px' }, lab('Font', fsel), lab('Color', tc), lab('Outline', sc), lab('Bold', el('input', { type: 'checkbox', ...(L.bold ? { checked: '' } : {}), onchange: (e) => { L.bold = e.target.checked; re(); } }))));
      }
      if (L.type === 'shape') { p.append(sec('Fill')); const fc = el('input', { type: 'color' }); fc.value = L.fill; fc.oninput = () => { L.fill = fc.value; L.src = shapeSrc(L); changed(); }; const ks = el('select', {}, el('option', { value: 'rect' }, 'Rectangle'), el('option', { value: 'ellipse' }, 'Ellipse')); ks.value = L.kind; ks.onchange = () => { push(); L.kind = ks.value; L.src = shapeSrc(L); changed(); }; p.append(el('div', { class: 'g2' }, lab('Color', fc), lab('Kind', ks))); }
    }
    if (E.tab === 'adj') {
      const tgt = L || null; const a = tgt ? tgt.adj : E.baseAdj; p.append(sec('Adjustments', tgt ? tgt.name : 'Base texture'));
      p.append(rangeRow('Brightness', a.b, 0, 300, 1, (v) => v + '%', (v) => { a.b = v; changed(); }, () => push()));
      p.append(rangeRow('Contrast', a.c, 0, 300, 1, (v) => v + '%', (v) => { a.c = v; changed(); }, () => push()));
      p.append(rangeRow('Saturation', a.s, 0, 300, 1, (v) => v + '%', (v) => { a.s = v; changed(); }, () => push()));
      p.append(rangeRow('Hue', a.h, -180, 180, 1, (v) => v + '°', (v) => { a.h = v; changed(); }, () => push()));
      p.append(rangeRow('Blur', a.blur, 0, 20, 0.5, (v) => v + 'px', (v) => { a.blur = v; changed(); }, () => push()));
      p.append(el('div', { class: 'row', style: 'margin-top:10px' }, el('button', { class: 'btn xs', onclick: () => { push(); Object.assign(a, { b: 100, c: 100, s: 100, h: 0, blur: 0 }); changed(true); } }, 'Reset adjustments'),
        tgt && tgt.type === 'image' ? el('button', { class: 'btn xs p', onclick: async () => { const r = await window.RemoveBG.ask(tgt.src); if (r) { push(); const c = cvs(r.width, r.height); c.getContext('2d').drawImage(r, 0, 0); const k = Math.abs(tgt.w) / tgt.src.width; tgt.src = c; tgt.w = c.width * k; tgt.h = c.height * k; changed(true); } } }, 'Remove BG') : null));
    }
    if (E.tab === 'layers') {
      p.append(el('div', { class: 'sec' }, el('span', {}, 'Add Layers'), el('span', { class: 'addl' }, el('button', { class: 'btn t1', onclick: addImage }, '+ Image'), el('button', { class: 'btn t2', onclick: addText }, '+ Text'), el('button', { class: 'btn t3', onclick: addShape }, '+ Shape'))));
      const bl = el('select', { style: 'width:auto;flex:1' }, ...[['source-over', 'Normal'], ['multiply', 'Multiply'], ['screen', 'Screen'], ['overlay', 'Overlay'], ['lighter', 'Add'], ['darken', 'Darken'], ['lighten', 'Lighten'], ['color-dodge', 'Color Dodge'], ['color-burn', 'Color Burn'], ['difference', 'Difference'], ['hue', 'Hue'], ['color', 'Color'], ['luminosity', 'Luminosity']].map(([v, t]) => el('option', { value: v }, t)));
      if (L) bl.value = L.blend; bl.onchange = () => { if (L) { push(); L.blend = bl.value; changed(); } };
      const nm = el('button', { class: 'btn xs', onclick: () => { if (!L) return; const i = el('input', { type: 'text', style: 'width:100%' }); i.value = L.name; nm.replaceWith(i); i.focus(); i.onchange = i.onblur = () => { L.name = i.value || L.name; renderPane(); }; } }, 'Name');
      p.append(el('div', { class: 'row', style: 'gap:4px' }, bl, el('button', { class: 'btn xs', onclick: () => { if (!L) return; push(); E.layers.splice(E.sel + 1, 0, { ...L, id: ++lid, name: L.name + ' copy', x: L.x + 12, y: L.y + 12, adj: { ...L.adj } }); E.sel++; changed(true); } }, 'Copy'), nm,
        el('button', { class: 'btn xs', onclick: () => { if (E.sel < 0 || E.sel >= E.layers.length - 1) return; push(); const i = E.sel; [E.layers[i], E.layers[i + 1]] = [E.layers[i + 1], E.layers[i]]; E.sel++; changed(true); } }, '▲'), el('button', { class: 'btn xs', onclick: () => { if (E.sel < 1) return; push(); const i = E.sel; [E.layers[i], E.layers[i - 1]] = [E.layers[i - 1], E.layers[i]]; E.sel--; changed(true); } }, '▼'), el('button', { class: 'btn xs danger', onclick: delLayer }, 'Del')));
      p.append(rangeRow('Layer Opacity', L ? Math.round(L.opacity * 100) : 100, 0, 100, 1, (v) => v + '%', (v) => { if (L) { L.opacity = v / 100; changed(); } }, () => push()));
      const mk = (name, sub, src, on, L2, i) => { const t = el('canvas', { width: 30, height: 30 }); const k = Math.min(30 / src.width, 30 / src.height); t.getContext('2d').drawImage(src, (30 - src.width * k) / 2, (30 - src.height * k) / 2, src.width * k, src.height * k);
        const eye = el('span', { class: 'eye' + (L2 && !L2.visible ? ' off' : ''), onclick: (e) => { e.stopPropagation(); if (L2) { push(); L2.visible = !L2.visible; changed(true); } } }); eye.innerHTML = I('<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>');
        return el('div', { class: 'ly' + (on ? ' on' : ''), onclick: () => { E.sel = i; renderPane(); redraw(); } }, eye, t, el('div', { class: 'nm' }, el('b', {}, name), el('small', {}, sub))); };
      for (let i = E.layers.length - 1; i >= 0; i--) { const Lx = E.layers[i]; p.append(mk(Lx.name, Math.round(Math.abs(Lx.w)) + 'x' + Math.round(Math.abs(Lx.h)), Lx.src, E.sel === i, Lx, i)); }
      p.append(mk(E.name + ' (Base)', E.w + 'x' + E.h, E.base, E.sel === -1, null, -1));
    }
  }
  // ---------------- open / save ----------------
  async function save() { if (!E.onSave) return; const c = compose(); const rgba = new Uint8Array(c.getContext('2d').getImageData(0, 0, E.w, E.h).data.buffer); $('#ed-save').classList.add('dis'); try { await E.onSave(rgba, c); E.dirty = false; } finally { $('#ed-save').classList.remove('dis'); } }
  function close() { E.open = false; $('#ed').classList.remove('on'); if (E.onClose) E.onClose(); }
  $('#ed-save').onclick = save; $('#ed-back').onclick = close; $('#ed-x').onclick = close;
  $('#ed-png').onclick = () => compose().toBlob(async (b) => { const p = await api.saveFile({ title: 'Save As PNG', defaultName: E.name + '_edited.png', filters: [{ name: 'PNG', extensions: ['png'] }], data: new Uint8Array(await b.arrayBuffer()) }); if (p) toast('Exported ' + p.split(/[\\/]/).pop()); });
  /** open({ name, w, h, fmt, base: canvas, onSave(rgba, canvas), onClose }) */
  window.Editor = {
    open(o) {
      Object.assign(E, { open: true, name: o.name, w: o.w, h: o.h, base: clone(o.base), baseAdj: { b: 100, c: 100, s: 100, h: 0, blur: 0 }, layers: [], sel: -1, tool: 'select', tab: 'layers', undo: [], redo: [], dirty: false, onSave: o.onSave, onClose: o.onClose });
      $('#ed-name').textContent = o.name; $('#ed-dim').textContent = o.w + ' x ' + o.h; $('#ed-fmt').textContent = (o.fmt || '').trim();
      $('#ed').classList.add('on'); renderTools(); renderPane(); requestAnimationFrame(() => { fitView(); changed(); });
    },
  };
}
