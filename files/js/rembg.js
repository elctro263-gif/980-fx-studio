// 980 FX Studio v5 — Remove background (AI u2netp offline + colour key) — © 980
{
  const { $, el, api, toast } = U;
  let session = null;
  async function getSession() {
    if (session) return session;
    ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = new URL('lib/ort/', location.href).href;
    const model = await api.dataFile('u2netp.onnx');
    session = await ort.InferenceSession.create(model.buffer ? new Uint8Array(model.buffer, model.byteOffset, model.byteLength) : model, { executionProviders: ['wasm'] });
    return session;
  }
  const cvs = (w, h) => { const c = el('canvas'); c.width = w; c.height = h; return c; };
  /** AI: returns a mask canvas (alpha = subject) at image size */
  async function aiMask(img) {
    const S = 320; const s = await getSession();
    const c = cvs(S, S), x = c.getContext('2d'); x.drawImage(img, 0, 0, S, S); const d = x.getImageData(0, 0, S, S).data;
    let mx = 1; for (let i = 0; i < d.length; i += 4) mx = Math.max(mx, d[i], d[i + 1], d[i + 2]);
    const M = [0.485, 0.456, 0.406], SD = [0.229, 0.224, 0.225]; const f = new Float32Array(3 * S * S);
    for (let p = 0; p < S * S; p++) for (let k = 0; k < 3; k++) f[k * S * S + p] = (d[p * 4 + k] / mx - M[k]) / SD[k];
    const out = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', f, [1, 3, S, S]) });
    const m = out[s.outputNames[0]].data; let lo = Infinity, hi = -Infinity; for (const v of m) { if (v < lo) lo = v; if (v > hi) hi = v; }
    const mc = cvs(S, S), mx2 = mc.getContext('2d'), id = mx2.createImageData(S, S);
    for (let p = 0; p < S * S; p++) { const a = (m[p] - lo) / (hi - lo || 1); id.data[p * 4 + 3] = Math.round(a * 255); }
    mx2.putImageData(id, 0, 0); const full = cvs(img.width, img.height); const fx = full.getContext('2d'); fx.imageSmoothingQuality = 'high'; fx.drawImage(mc, 0, 0, img.width, img.height); return full;
  }
  /** colour key: flood from the edges over pixels close to the background colour */
  function keyMask(img, tol, pick) {
    const w = img.width, h = img.height; const c = cvs(w, h), x = c.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, w, h).data;
    let bg = pick;
    if (!bg) { const s = [[], [], []]; for (let i = 0; i < w; i += 2) for (const y of [0, h - 1]) { const o = (y * w + i) * 4; s[0].push(d[o]); s[1].push(d[o + 1]); s[2].push(d[o + 2]); } for (let j = 0; j < h; j += 2) for (const xx of [0, w - 1]) { const o = (j * w + xx) * 4; s[0].push(d[o]); s[1].push(d[o + 1]); s[2].push(d[o + 2]); } bg = s.map((a) => a.sort((p, q) => p - q)[a.length >> 1]); }
    const T = tol * 4.42; const dist = (o) => Math.hypot(d[o] - bg[0], d[o + 1] - bg[1], d[o + 2] - bg[2]);
    const seen = new Uint8Array(w * h), q = new Int32Array(w * h); let qh = 0, qt = 0;
    const push = (p) => { if (seen[p]) return; if (dist(p * 4) > T) return; seen[p] = 1; q[qt++] = p; };
    for (let i = 0; i < w; i++) { push(i); push((h - 1) * w + i); } for (let j = 0; j < h; j++) { push(j * w); push(j * w + w - 1); }
    while (qh < qt) { const p = q[qh++], px = p % w, py = (p / w) | 0; if (px > 0) push(p - 1); if (px < w - 1) push(p + 1); if (py > 0) push(p - w); if (py < h - 1) push(p + w); }
    const m = cvs(w, h), mx = m.getContext('2d'), id = mx.createImageData(w, h);
    for (let p = 0; p < w * h; p++) { let a = 255; if (seen[p]) { const k = dist(p * 4) / (T || 1); a = Math.round(Math.max(0, Math.min(1, (k - 0.6) / 0.4)) * 255); } id.data[p * 4 + 3] = a; }
    mx.putImageData(id, 0, 0); return m;
  }
  function apply(img, mask, feather) {
    const w = img.width, h = img.height; const out = cvs(w, h), x = out.getContext('2d');
    let mk = mask; if (feather > 0) { mk = cvs(w, h); const mx = mk.getContext('2d'); mx.filter = `blur(${feather}px)`; mx.drawImage(mask, 0, 0); }
    x.drawImage(img, 0, 0); x.globalCompositeOperation = 'destination-in'; x.drawImage(mk, 0, 0); return out;
  }
  // ---------- dialog ----------
  const dlg = el('div', { id: 'rbg', style: 'display:none;position:fixed;inset:0;z-index:900;background:rgba(5,9,14,.55);backdrop-filter:blur(6px);align-items:center;justify-content:center' },
    el('div', { class: 'glass', style: 'width:min(980px,94vw);padding:18px 20px;background:rgba(24,34,48,.92)' },
      el('div', { class: 'row' }, el('span', { class: 'h', style: 'font-size:14px' }, 'Image — Remove Background'), el('span', { class: 'grow' }), el('span', { class: 'sub', id: 'rbg-size' })),
      el('div', { class: 'row', style: 'margin-top:10px' }, el('div', { class: 'seg', id: 'rbg-mode' }, el('span', { 'data-v': 'none', class: 'on', 'data-tip': 'الصورة مثل ما هي' }, 'Keep as is'), el('span', { 'data-v': 'ai', 'data-tip': 'ذكاء اصطناعي يشيل الخلفية ويخلي الشي اللي بالنص (يشتغل بدون نت)' }, 'Remove BG (AI)'), el('span', { 'data-v': 'key', 'data-tip': 'يشيل لون الخلفية (ممتاز للخلفيات السادة: أبيض، أسود، أخضر...) — اضغط على الصورة عشان تختار اللون' }, 'Remove BG (colour)')),
        el('span', { class: 'grow' }), el('span', { class: 'cap', id: 'rbg-tol-l' }, 'Tolerance'), el('input', { type: 'range', id: 'rbg-tol', min: 2, max: 60, value: 18, style: 'width:120px' }), el('label', { class: 'chk', 'data-tip': 'يقص الفراغ الشفاف حول الصورة' }, el('input', { type: 'checkbox', id: 'rbg-trim', checked: '' }), 'Trim'), el('span', { class: 'cap' }, 'Feather'), el('input', { type: 'range', id: 'rbg-fe', min: 0, max: 8, step: 0.5, value: 1, style: 'width:100px' })),
      el('div', { class: 'duo', style: 'margin-top:12px' }, el('div', { class: 'screen chk2' }, el('canvas', { id: 'rbg-a', style: 'width:100%;height:340px;cursor:crosshair' }), el('span', { class: 'lab' }, 'Original')), el('div', { class: 'screen chk2' }, el('canvas', { id: 'rbg-b', style: 'width:100%;height:340px' }), el('span', { class: 'lab red' }, 'Result'))),
      el('div', { class: 'row', style: 'margin-top:12px' }, el('span', { class: 'sub', id: 'rbg-msg' }, ''), el('span', { class: 'grow' }), el('button', { class: 'btn', id: 'rbg-cancel' }, 'Cancel'), el('button', { class: 'btn p', id: 'rbg-ok' }, 'Use image'))));
  document.body.append(dlg);
  const fit = (cv, img) => { const c = cv.getContext('2d'); const W = (cv.width = cv.clientWidth * 2), H = (cv.height = cv.clientHeight * 2); c.clearRect(0, 0, W, H); if (!img) return; const k = Math.min((W - 16) / img.width, (H - 16) / img.height); c.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k); cv._k = k; cv._o = [(W - img.width * k) / 2, (H - img.height * k) / 2]; };
  const ST = { img: null, mode: 'none', aiMask: null, pick: null, result: null, resolve: null };
  const modeSeg = U.seg($('#rbg-mode'), (v) => { ST.mode = v; run(); });
  let tmr = 0; const later = () => { clearTimeout(tmr); tmr = setTimeout(run, 60); };
  $('#rbg-tol').oninput = later; $('#rbg-fe').oninput = later; $('#rbg-trim').onchange = later;
  $('#rbg-a').onclick = (e) => { if (!ST.img) return; const cv = $('#rbg-a'), r = cv.getBoundingClientRect(); const x = ((e.clientX - r.left) * 2 - cv._o[0]) / cv._k, y = ((e.clientY - r.top) * 2 - cv._o[1]) / cv._k; if (x < 0 || y < 0 || x >= ST.img.width || y >= ST.img.height) return; const c = cvs(ST.img.width, ST.img.height), cx = c.getContext('2d'); cx.drawImage(ST.img, 0, 0); const p = cx.getImageData(x | 0, y | 0, 1, 1).data; ST.pick = [p[0], p[1], p[2]]; ST.mode = 'key'; modeSeg.set('key'); run(); };
  async function run() {
    const msg = $('#rbg-msg'); $('#rbg-tol').disabled = ST.mode !== 'key';
    try {
      if (ST.mode === 'none') { ST.result = ST.img; msg.textContent = ''; }
      else if (ST.mode === 'ai') { if (!ST.aiMask) { msg.textContent = 'Removing background (AI)...'; fit($('#rbg-b'), null); await new Promise((r) => setTimeout(r, 30)); ST.aiMask = await aiMask(ST.img); } ST.result = apply(ST.img, ST.aiMask, +$('#rbg-fe').value); msg.textContent = 'AI — works best on a clear subject (person, object, logo).'; }
      else { ST.result = apply(ST.img, keyMask(ST.img, +$('#rbg-tol').value, ST.pick), +$('#rbg-fe').value); msg.textContent = ST.pick ? `Colour rgb(${ST.pick.join(',')}) — click the image to pick another` : 'Background colour taken from the edges — click the image to pick it yourself'; }
    } catch (e) { msg.textContent = 'Error: ' + e.message; ST.result = ST.img; }
    if (ST.mode !== 'none' && $('#rbg-trim').checked && ST.result) ST.result = trim(ST.result);
    fit($('#rbg-b'), ST.result);
  }
  function trim(c) {
    const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return c; const o = cvs(x1 - x0 + 1, y1 - y0 + 1); o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height); return o;
  }
  const close = (v) => { dlg.style.display = 'none'; const r = ST.resolve; ST.resolve = null; if (r) r(v); };
  $('#rbg-cancel').onclick = () => close(null); $('#rbg-ok').onclick = () => close(ST.result);
  /** show the dialog for an image; resolves to the (possibly cut-out) image, or null if cancelled */
  window.RemoveBG = {
    ask(img) {
      return new Promise((res) => {
        Object.assign(ST, { img, aiMask: null, pick: null, result: img, resolve: res, mode: 'none' }); modeSeg.set('none');
        $('#rbg-size').textContent = img.width + ' × ' + img.height; dlg.style.display = 'flex'; requestAnimationFrame(() => { fit($('#rbg-a'), img); run(); });
      });
    },
    aiMask, keyMask, apply,
  };
  // every image the user picks goes through this dialog
  const rawLoad = U.loadImg;
  U.loadImg = async (file) => { const img = await rawLoad(file); const r = await window.RemoveBG.ask(img); if (!r) throw new Error('cancelled'); return r; };
}
