// 980 FX Studio — RPF Explorer + YPT/YTD viewer + texture editor hookup — © 980
{
  const { $, el, toast, api, fmtBytes, store } = U;
  const R = { arc: null, path: [], sort: ['name', 1], sel: null };
  const FOLDER = '<svg class="ico" viewBox="0 0 24 24" fill="currentColor" style="color:#e0b23b"><path d="M3 6a2 2 0 012-2h4l2 2h8a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2z"/></svg>';
  const FILE = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="color:#bbb"><path d="M14 3H6a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2V9z"/><path d="M14 3v6h6"/></svg>';
  const ARCH = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="color:#ff4b55"><path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/></svg>';
  async function open(p) {
    try { const a = await api.arcOpen(p); R.arc = a; R.path = []; $('#rx-path').value = p; store.set('rxLast', p); if (a.encrypted) toast('This RPF is encrypted (' + a.enc + ') — open the OpenIV mods copy', 'error'); else toast('Loaded ' + a.name); render(); }
    catch (e) { toast(e.message, 'error'); }
  }
  const pick = async () => { const p = await api.pickPath({ title: 'Open RPF', filters: [{ name: 'RPF Archives (*.rpf)', extensions: ['rpf'] }] }); if (p) open(p); };
  $('#rx-open').onclick = pick; $('#rx-change').onclick = pick;
  $('#rx-path').onkeydown = (e) => { if (e.key === 'Enter') open($('#rx-path').value.trim().replace(/^"|"$/g, '')); };
  const kids = () => { let n = { children: R.arc.children }; for (const p of R.path) { const k = (n.children || []).find((x) => x.name === p); if (!k) { R.path = []; return R.arc.children; } n = k.dir ? k : k.rpf; } return n.children || []; };
  const typeOf = (k) => (k.dir ? 'Folder' : k.rpf ? 'RPF Archive' : k.name.split('.').pop().toUpperCase());
  function render() {
    const tb = $('#rx-rows'); tb.innerHTML = ''; $('#rx-empty').style.display = R.arc ? 'none' : '';
    const cr = $('#rx-crumbs'); cr.innerHTML = ''; cr.append('Path: ', el('a', { onclick: () => { R.path = []; render(); } }, 'Root'));
    R.path.forEach((p, i) => cr.append(' / ', el('a', { onclick: () => { R.path = R.path.slice(0, i + 1); render(); } }, p)));
    if (!R.arc) { $('#rx-items').textContent = '0 items'; $('#rx-bytes').textContent = '0 bytes'; return; }
    const [k, d] = R.sort; const list = kids().slice().sort((a, b) => ((!!b.dir || !!b.rpf) - (!!a.dir || !!a.rpf)) || (k === 'size' ? ((a.size || 0) - (b.size || 0)) * d : k === 'type' ? typeOf(a).localeCompare(typeOf(b)) * d : a.name.localeCompare(b.name) * d));
    let bytes = 0;
    if (R.path.length) tb.append(el('tr', { ondblclick: () => { R.path.pop(); render(); }, onclick: () => { R.path.pop(); render(); } }, Object.assign(el('td'), { innerHTML: FOLDER + ' ..' }), el('td', {}, ''), el('td', {}, '')));
    for (const x of list) {
      bytes += x.size || 0; const full = [...R.path, x.name].join('/');
      const nm = el('td'); nm.innerHTML = (x.dir ? FOLDER : x.rpf ? ARCH : FILE) + ' '; nm.append(x.name);
      const enter = () => { if (x.dir || (x.rpf && !x.rpf.encrypted)) { R.path.push(x.name); render(); } else if (x.rpf) toast('This nested RPF is encrypted', 'error'); else if (/\.(ypt|ytd)$/i.test(x.name)) openYpt(full, x); };
      tb.append(el('tr', { class: R.sel === full ? 'sel' : '', onclick: () => { R.sel = full; if (/\.(ypt|ytd)$/i.test(x.name) || x.dir || x.rpf) enter(); else render(); }, ondblclick: enter, oncontextmenu: (e) => { e.preventDefault(); extract([full]); } },
        nm, el('td', { class: 'dim' }, typeOf(x)), el('td', { class: 'mono dim' }, x.dir ? (x.children || []).length + ' items' : fmtBytes(x.size || 0))));
    }
    $('#rx-items').textContent = list.length + ' items'; $('#rx-bytes').textContent = fmtBytes(bytes);
    document.querySelectorAll('#pg-rpf th').forEach((th) => { const kk = th.dataset.k; th.innerHTML = kk.toUpperCase() + (R.sort[0] === kk ? (R.sort[1] > 0 ? ' &#9650;' : ' &#9660;') : ''); th.onclick = () => { R.sort = [kk, R.sort[0] === kk ? -R.sort[1] : 1]; render(); }; });
  }
  async function extract(files) { const d = await api.pickFolder('Extract to'); if (!d) return; const out = await api.arcExtract({ id: R.arc.id, files, dir: d }); toast('Extracted ' + out.length + ' file(s)'); if (out[0]) api.openPath(out[0]); }
  $('#rx-all').onclick = async () => { if (!R.arc) return toast('Open an RPF first', 'error'); const d = await api.pickFolder('Extract all to'); if (!d) return; const r = await api.arcExtractAll({ id: R.arc.id, dir: d }); toast('Extracted ' + r.files + ' files'); api.openFolder(r.dir); };

  // ===================== YPT / YTD viewer =====================
  const V = { file: null, tex: [], cur: null, px: {} };
  const yv = $('#yv');
  async function rgbaOf(t, level = 0) { const w = Math.max(1, t.w >> level), h = Math.max(1, t.h >> level); const px = DXT.decode(t.fmt, await api.txLevel({ slot: 'rpf', name: t.name, level }), w, h); return px ? { px, w, h } : null; }
  function toCanvas(r) { const c = document.createElement('canvas'); c.width = r.w; c.height = r.h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(r.px.buffer || r.px, r.px.byteOffset || 0, r.w * r.h * 4), r.w, r.h), 0, 0); return c; }
  async function openYpt(file, node) {
    V.file = file; V.cur = null; V.px = {}; yv.classList.add('on');
    $('#yv-name').textContent = file.split('/').pop(); $('#yv-kind').textContent = file.split('.').pop().toUpperCase(); $('#yv-path').textContent = R.arc.path + ' \\ ' + file.replace(/\//g, ' \\ ');
    $('#yv-body').style.display = 'none'; $('#yv-load').style.display = 'flex';
    try { const r = await api.txOpenArc({ slot: 'rpf', id: R.arc.id, file }); V.tex = r.textures; }
    catch (e) { yv.classList.remove('on'); return toast('Could not read ' + file.split('/').pop() + ': ' + e.message, 'error'); }
    finally { $('#yv-load').style.display = 'none'; $('#yv-body').style.display = ''; }
    $('#yv-count').textContent = V.tex.length; $('#yv-q').value = ''; list(); if (V.tex[0]) select(V.tex[0].name);
  }
  function list() {
    const q = $('#yv-q').value.toLowerCase(); const box = $('#yv-items'); box.innerHTML = '';
    for (const t of V.tex.filter((t) => t.name.toLowerCase().includes(q))) {
      const c = el('canvas', { width: 36, height: 36 });
      box.append(el('div', { class: 'titem' + (V.cur === t.name ? ' on' : ''), onclick: () => select(t.name) }, c, el('div', {}, el('b', {}, t.name), el('small', {}, t.w + 'x' + t.h + ' · ' + t.fmt.trim()))));
      thumb(t, c);
    }
  }
  async function thumb(t, c) { let l = 0; while (l < t.levels - 1 && Math.max(t.w >> l, t.h >> l) > 64) l++; try { const r = await rgbaOf(t, l); if (!r) return; const s = toCanvas(r); const x = c.getContext('2d'); x.clearRect(0, 0, 36, 36); const k = Math.min(36 / r.w, 36 / r.h); x.drawImage(s, (36 - r.w * k) / 2, (36 - r.h * k) / 2, r.w * k, r.h * k); } catch (e) {} }
  const info = () => V.tex.find((t) => t.name === V.cur);
  async function select(name) {
    V.cur = name; const t = info(); $('#yv-tname').textContent = name; $('#yv-tdim').textContent = t.w + ' x ' + t.h + ' · ' + t.fmt.trim();
    [...$('#yv-items').children].forEach((d) => d.classList.toggle('on', d.querySelector('b').textContent === name));
    const r = await rgbaOf(t); V.big = r ? toCanvas(r) : null; drawBig();
  }
  function drawBig() {
    const cv = $('#yv-cv'), W = (cv.width = cv.clientWidth), H = (cv.height = cv.clientHeight), x = cv.getContext('2d'); x.clearRect(0, 0, W, H); if (!V.big) { x.fillStyle = '#888'; x.fillText('Unsupported texture format', 20, 30); return; }
    const k = Math.min((W - 40) / V.big.width, (H - 40) / V.big.height); x.imageSmoothingEnabled = k < 1; x.drawImage(V.big, (W - V.big.width * k) / 2, (H - V.big.height * k) / 2, V.big.width * k, V.big.height * k);
  }
  new ResizeObserver(drawBig).observe($('#yv-cv').parentElement);
  $('#yv-q').oninput = list;
  $('#yv-close').onclick = () => yv.classList.remove('on');
  $('#yv-extract').onclick = () => extract([V.file]);
  // write the edited pixels into the YPT and save the RPF in place (original kept as .bak once)
  async function writeTex(rgba) {
    const t = info(); await api.txSet({ slot: 'rpf', name: t.name, rgba }); const r = await api.arcWrite({ id: R.arc.id });
    const nr = await rgbaOf(t); V.big = nr ? toCanvas(nr) : null; drawBig(); list();
    toast(`Texture '${t.name}' replaced successfully! Saved to ${r.out.split(/[\\/]/).pop()}`);
  }
  $('#yv-replace').onclick = () => {
    const t = info(); if (!t) return; const i = el('input', { type: 'file', accept: 'image/*' });
    i.onchange = async () => { const f = i.files[0]; if (!f) return; let img; try { img = await U.loadImg(f); } catch (e) { return; }
      const c = document.createElement('canvas'); c.width = t.w; c.height = t.h; c.getContext('2d').drawImage(img, 0, 0, t.w, t.h);
      try { await writeTex(new Uint8Array(c.getContext('2d').getImageData(0, 0, t.w, t.h).data.buffer)); } catch (e) { toast(e.message, 'error'); } };
    i.click();
  };
  $('#yv-png').onclick = () => { const t = info(); if (!V.big) return; V.big.toBlob(async (b) => { const p = await api.saveFile({ title: 'Export PNG', defaultName: t.name + '.png', filters: [{ name: 'PNG', extensions: ['png'] }], data: new Uint8Array(await b.arrayBuffer()) }); if (p) toast('Exported ' + p.split(/[\\/]/).pop()); }); };
  $('#yv-dds').onclick = async () => { const t = info(); if (!t) return; const p = await api.saveFile({ title: 'Export DDS', defaultName: t.name + '.dds', filters: [{ name: 'DDS', extensions: ['dds'] }], data: await api.txDds({ slot: 'rpf', name: t.name }) }); if (p) toast('Exported ' + p.split(/[\\/]/).pop()); };
  $('#yv-edit').onclick = () => {
    const t = info(); if (!t || !V.big) return toast('This texture format cannot be edited', 'error');
    Editor.open({ name: t.name, w: t.w, h: t.h, fmt: t.fmt, base: V.big, onSave: async (rgba) => { try { await writeTex(rgba); } catch (e) { toast(e.message, 'error'); } } });
  };
  window.RpfBoot = () => { render(); const last = store.get('rxLast'); if (last) api.exists(last).then((ok) => ok && open(last)); };
}
