// 980 FX Studio — Sound Lab (pack modifier + batch audio library) — © 980
{
  const { $, $$, el, toast, store, api, seg } = U;
  const ac = () => SND.ac;
  const now = () => new Date().toTimeString().slice(0, 8);
  // ===================== PACK MODIFIER (EQQ cards) =====================
  const P = () => SND.PROFILES;
  const FEET = () => SND.all('RESIDENT/feet_resident');
  // each card: what it changes and how (every option writes real .awc streams)
  const CARDS = [
    { id: 'heavy', title: 'Heavy 50Cal Audio', opts: [['keep', 'Keep Original'], ['replace', 'Replace Audio']], get: () => P().heavy.get() },
    { id: 'mk2', title: 'MK2 Pistol Audio', opts: [['keep', 'Keep Original'], ['replace', 'Replace Audio']], get: () => P().mk2.get() },
    { id: 'copy', title: 'Weapon Audio Copy', opts: [['keep', 'Keep'], ['h2m', 'Heavy → MK2'], ['m2h', 'MK2 → Heavy'], ['dual', 'Dual']], desc: 'Copies acoustic streams between weapons.awc and weapon-specific containers while preserving source weapon intact. Dual = both weapons swap their sounds.' },
    { id: 'head', title: 'Headshot Modification', opts: [['keep', 'Keep Original'], ['mute', 'Remove (Muted)'], ['replace', 'Replace Audio']], get: () => P().head.get() },
    { id: 'reload', title: 'Reload Audio', opts: [['keep', 'Keep Original'], ['replace', 'Replace Audio']], get: () => P().reload.get() },
    { id: 'enemy', title: 'Enemy Gunfire', opts: [['keep', 'Keep Original'], ['mute', 'Mute'], ['replace', 'Replace Audio']], get: () => P().enemy.get(), desc: 'Replaces / mutes the distant & remote gunfire streams in weapons.awc (Heavy 50Cal, MK2 Pistol, Assault Rifle, Shotgun) without altering local player first-person weapon fire.' },
    { id: 'feet', title: 'Player Footsteps', opts: [['keep', 'Keep Original'], ['replace', 'Replace Audio']], get: FEET },
  ];
  const L = { loaded: false, path: '', st: {}, files: {}, hist: [], active: -1 };
  const resetState = () => { CARDS.forEach((c) => (L.st[c.id] = 'keep')); L.files = {}; };
  resetState();
  const label = (c, v) => (c.opts.find((o) => o[0] === v) || [, v])[1];
  function renderCards() {
    const box = $('#lab-cards'); box.innerHTML = '';
    for (const c of CARDS) {
      const st = el('span', { class: 'dim', style: 'font-size:10.5px' }, label(c, L.st[c.id]));
      const sg = el('div', { class: 'seg3 n' + c.opts.length }); c.opts.forEach(([v, t]) => sg.append(el('span', { 'data-v': v, class: L.st[c.id] === v ? 'on' : '', onclick: () => pickOpt(c, v) }, t)));
      const extra = el('div', { style: 'margin-top:8px' });
      if (L.st[c.id] === 'replace') extra.append(el('label', { class: 'btn sm' }, L.files[c.id] ? L.files[c.id].name : 'Choose audio...', el('input', { type: 'file', accept: 'audio/*,video/*', hidden: '', onchange: async (e) => { const f = e.target.files[0]; if (!f) return; try { L.files[c.id] = { name: f.name, buf: await ac().decodeAudioData(await f.arrayBuffer()) }; renderCards(); pending(); toast('Loaded ' + f.name, 'OK'); } catch (err) { toast('Could not read this audio', 'error'); } } })));
      if (c.desc) extra.append(el('div', { class: 'dim', style: 'font-size:11px;margin-top:8px;font-weight:500' }, c.desc));
      box.append(el('div', { class: 'panel pad' }, el('div', { class: 'row', style: 'margin-bottom:12px' }, el('span', { class: 'h' }, c.title), el('span', { class: 'grow' }), st), sg, extra));
    }
  }
  function pickOpt(c, v) { L.st[c.id] = v; renderCards(); pending(); if (v === 'replace' && !L.files[c.id]) setTimeout(() => { const i = $('#lab-cards').querySelectorAll('.panel')[CARDS.indexOf(c)].querySelector('input[type=file]'); if (i) i.click(); }, 30); }
  const changes = () => CARDS.filter((c) => L.st[c.id] !== 'keep').map((c) => c.title.replace(/ (Audio|Modification)$/, '') + ' (' + label(c, L.st[c.id]) + ')');
  const pending = () => { const ch = changes(); $('#lab-pending').textContent = 'Pending: ' + (ch.length ? ch.join(', ') : 'No modifications selected (Keep all)'); };
  function renderFound() {
    const box = $('#lab-found'); box.innerHTML = '';
    const C = [['Heavy 50Cal', P().heavy.get(), (l) => 'Found (Stereo L+R in ptl_50cal.awc / weapons.awc)'], ['MK2 Pistol', P().mk2.get(), () => 'Found (Stereo L+R in ptl_pistol.awc / weapons.awc)'], ['Headshot (BREAK_1)', P().head.get(), () => 'Found (BREAK_1 in collision.awc)'], ['Reload Audio', P().reload.get(), (l) => l.length + ' Reload Audio Streams'], ['Player Footsteps', FEET(), (l) => 'Found (' + l.length + ' streams in feet_resident.awc)']];
    for (const [t, list, txt] of C) { const ok = L.loaded && list.length; box.append(el('div', { class: 'panel' }, el('div', {}, el('div', { class: 'cap' }, t), el('div', { class: 't' }, ok ? txt(list) : 'Not present')), el('span', { class: 'st' + (ok ? ' ok' : '') }, ok ? 'FOUND' : 'NOT FOUND'))); }
  }
  function renderHist() {
    const box = $('#lab-hist'); box.innerHTML = ''; $('#lab-snaps').textContent = L.hist.length + ' snapshot' + (L.hist.length === 1 ? '' : 's');
    if (!L.hist.length) { box.append(el('div', { class: 'empty', style: 'padding:16px' }, 'No session active. Load a sound pack to start.')); return; }
    L.hist.forEach((h, i) => box.append(el('div', { class: 'histrow' + (i === L.active ? ' on' : ''), onclick: () => setActive(i) }, el('span', { class: 'v' }, 'v' + h.v), el('b', {}, h.label), el('span', { class: 't' }, h.time), i === L.active ? el('span', { class: 'act' }, 'ACTIVE') : null)));
    $('#lab-wc').textContent = 'WORKING COPY (V' + (L.hist[L.active] ? L.hist[L.active].v : 0) + ')';
  }
  function setActive(i) { L.active = i; const h = L.hist[i]; L.st = { ...h.st }; L.files = { ...h.files }; renderCards(); pending(); renderHist(); }
  $('#lab-bf').onclick = async () => { const d = await api.pickFolder('Sound pack folder'); if (d) $('#lab-path').value = d; };
  $('#lab-br').onclick = async () => { const p = await api.pickPath({ title: 'Select GTA V RPF Archives', filters: [{ name: 'RPF Archives (*.rpf)', extensions: ['rpf'] }, { name: 'ZIP', extensions: ['zip'] }] }); if (p) $('#lab-path').value = p; };
  async function loadPack(p) {
    let msg = 'Sound pack loaded into isolated working session.';
    if (p) { try { const r = await api.sndImport(p); if (r.encrypted) msg = 'Encrypted RPF - the built-in copy of the same game sounds is used.'; else if (!r.found.some((f) => f.ok)) msg = 'Loaded - no plain .awc inside, the built-in game sounds are used.'; } catch (e) { return toast(e.message, 'error'); } }
    else await api.sndClearPack();
    await SND.refresh(); L.loaded = true; L.path = p; resetState();
    L.hist = [{ v: 0, label: 'Original Imported Pack', time: now(), st: { ...L.st }, files: {}, edits: null }]; L.active = 0;
    setActive(0); renderFound(); toast(msg);
  }
  $('#lab-load').onclick = () => loadPack($('#lab-path').value.trim());
  // render a buffer into a target stream (length = min(source, 3 s), short fade)
  async function fit(buf, t) {
    const secs = Math.min(3, buf.duration); const off = new OfflineAudioContext(Math.max(1, t.ch), Math.max(1, Math.ceil(secs * t.rate)), t.rate);
    const s = off.createBufferSource(); s.buffer = buf; const g = off.createGain(); g.gain.setValueAtTime(1, Math.max(0, secs - 0.04)); g.gain.linearRampToValueAtTime(0, secs); s.connect(g); g.connect(off.destination); s.start();
    const b = await off.startRendering(); return { rate: t.rate, pcm: Array.from({ length: t.ch }, (_, c) => SND.toPcm(b, c)) };
  }
  async function buildEdits(st, files) {
    const edits = {}; const put = (t, v) => ((edits[t.awc] ||= {})[t.name] = v);
    // copies first, replacements on top
    if (st.copy !== 'keep') { const H = P().heavy.get(), M = P().mk2.get(); const hb = await SND.origBuf(H[0]), mb = await SND.origBuf(M[0]);
      if (st.copy === 'h2m' || st.copy === 'dual') for (const t of M) put(t, await fit(hb, t));
      if (st.copy === 'm2h' || st.copy === 'dual') for (const t of H) put(t, await fit(mb, t)); }
    for (const c of CARDS) { if (!c.get) continue; const v = st[c.id];
      if (v === 'mute') c.get().forEach((t) => put(t, 'mute'));
      if (v === 'replace') { if (!files[c.id]) throw new Error('Choose an audio file for ' + c.title); for (const t of c.get()) put(t, await fit(files[c.id].buf, t)); } }
    return edits;
  }
  $('#lab-apply').onclick = async () => {
    if (!L.loaded) return toast('Load a sound pack first', 'error');
    if (!changes().length) return toast('Nothing to apply - every card is Keep', 'error');
    const btn = $('#lab-apply'); btn.textContent = 'APPLYING...'; btn.classList.add('dis');
    try { const edits = await buildEdits(L.st, L.files); const v = L.hist[L.hist.length - 1].v + 1; L.hist = L.hist.slice(0, L.active + 1); L.hist.push({ v, label: changes().join(', '), time: now(), st: { ...L.st }, files: { ...L.files }, edits }); L.active = L.hist.length - 1; renderHist(); toast('Modifications applied to Working Copy - v' + v); }
    catch (e) { toast(e.message, 'error'); }
    btn.textContent = 'APPLY CHANGES'; btn.classList.remove('dis');
  };
  $('#lab-undo').onclick = () => { if (L.active > 0) setActive(L.active - 1); };
  $('#lab-redo').onclick = () => { if (L.active < L.hist.length - 1) setActive(L.active + 1); };
  $('#lab-reset').onclick = () => { if (L.hist.length) setActive(0); };
  const out = $('#lab-out'); out.value = store.get('labOut', '');
  $('#lab-ob').onclick = async () => { const d = await api.pickFolder('Output folder'); if (d) { out.value = d; store.set('labOut', d); } };
  $('#lab-oo').onclick = () => out.value && api.openFolder(out.value);
  async function exportActive(asZip) {
    const h = L.hist[L.active]; if (!h || !h.edits) return toast('Apply a change first (v1 or later must be active)', 'error');
    let dir = out.value, zipName = null;
    if (asZip) { const zp = await api.savePath({ title: 'Download ZIP', defaultName: 'Sound_Lab_v' + h.v + '.zip', filters: [{ name: 'ZIP', extensions: ['zip'] }] }); if (!zp) return; dir = zp.replace(/[\\/][^\\/]+$/, ''); zipName = zp.split(/[\\/]/).pop(); }
    else if (!dir) { dir = await api.pickFolder('Output folder'); if (!dir) return; out.value = dir; store.set('labOut', dir); }
    try { const files = await SND.commit(h.edits, dir, zipName); toast('Exported ' + files.length + ' ready file(s)'); if (files[0]) api.openPath(files[0]); } catch (e) { toast(e.message, 'error'); }
  }
  $('#lab-export').onclick = () => exportActive(false);
  $('#lab-zip').onclick = () => exportActive(true);
  seg($('#lab-mode'), (v) => { $('#lab-mod').style.display = v === 'mod' ? '' : 'none'; $('#lab-lib').style.display = v === 'lib' ? '' : 'none'; renderLib(); });

  // ===================== BATCH AUDIO LIBRARY =====================
  const B = { packs: [], sel: new Set(), type: 'all' };
  function itemsFor(packName) {
    const P = SND.PROFILES; const up = packName.toUpperCase(); const res = /RESIDENT/.test(up), wp = /WEAPON/.test(up) || !res;
    const keep = (list) => list.filter((t) => (res && t.awc.startsWith('RESIDENT/')) || (wp && t.awc.startsWith('WEAPONS_PLAYER/')));
    const items = [];
    const heavy = keep(P.heavy.get()), mk2 = keep(P.mk2.get()), head = keep(P.head.get()), rel = keep(P.reload.get());
    const st = (l) => { const lr = l.filter((s) => /\.(L|R)$/i.test(s.name)); return lr.length >= 2 ? lr.slice(0, 2) : l.slice(0, 1); };
    if (heavy.length) { const s = st(heavy); items.push({ id: 'heavy', name: 'Heavy 50Cal' + (s.length > 1 ? ' (Stereo)' : ''), type: 'Heavy', sub: s[0].awc.split('/').pop() + '.awc', streams: s }); }
    if (mk2.length) { const s = st(mk2); items.push({ id: 'mk2', name: 'MK2 Pistol' + (s.length > 1 ? ' (Stereo)' : ''), type: 'MK2', sub: s[0].awc.split('/').pop() + '.awc', streams: s }); }
    head.forEach((t, i) => items.push({ id: 'head' + i, name: 'Headshot (' + t.name + ')', type: 'Headshot', sub: 'collision.awc', streams: [t] }));
    rel.forEach((t, i) => items.push({ id: 'rel' + i, name: 'Reload (' + t.name.replace(/^PTL_/, '') + ')', type: 'Reload', sub: 'weapons.awc', streams: [t] }));
    return items;
  }
  async function addPack(p) {
    const name = p.split(/[\\/]/).pop().replace(/\.rpf$/i, ''); if (B.packs.some((x) => x.path === p)) return toast('Already in the workspace', 'error');
    B.packs.push({ name, path: p, items: itemsFor(name) }); renderLib(); toast('Added 1 sound pack(s) to workspace.');
  }
  $('#lib-addrpf').onclick = async () => { const p = await api.pickPath({ title: 'Select GTA V RPF Archives', filters: [{ name: 'RPF Archives (*.rpf)', extensions: ['rpf'] }] }); if (p) addPack(p); };
  $('#lib-addfolder').onclick = async () => { const d = await api.pickFolder('Sound pack folder'); if (d) addPack(d); };
  $('#lib-clear').onclick = () => { B.packs = []; B.sel.clear(); renderLib(); };
  seg($('#lib-type'), (v) => { B.type = v; renderLib(); });
  $('#lib-q').oninput = renderLib; $('#lib-pack').onchange = renderLib; $('#lib-selonly').onchange = renderLib;
  const visible = () => { const q = $('#lib-q').value.toLowerCase(), pk = $('#lib-pack').value, T = { heavy: 'Heavy', mk2: 'MK2', head: 'Headshot', reload: 'Reload' }[B.type];
    const out = []; for (const p of B.packs) { if (pk && p.path !== pk) continue; for (const it of p.items) { const key = p.path + '|' + it.id; if (T && it.type !== T) continue; if (q && !it.name.toLowerCase().includes(q)) continue; if ($('#lib-selonly').checked && !B.sel.has(key)) continue; out.push({ p, it, key }); } } return out; };
  const durOf = (it) => { const s = it.streams[0]; return (s.samples / s.rate).toFixed(2) + 's | ' + (it.streams.length > 1 || s.ch === 2 ? 'Stereo (2-CH)' : 'Mono'); };
  function renderLib() {
    $('#lib-n').textContent = B.packs.length + ' Pack' + (B.packs.length === 1 ? '' : 's') + ' Loaded';
    const ps = $('#lib-pack'), cur = ps.value; ps.innerHTML = ''; ps.append(el('option', { value: '' }, 'All Packs')); B.packs.forEach((p) => ps.append(el('option', { value: p.path }, p.name))); ps.value = cur;
    const chips = $('#lib-chips'); chips.innerHTML = ''; B.packs.forEach((p, i) => chips.append(el('span', { class: 'pkchip' }, p.name, el('span', { class: 'dim' }, '(' + p.items.length + ')'), el('button', { class: 'btn xs', onclick: () => { $('#lab-path').value = p.path; U.$('#lab-mode span[data-v=mod]').click(); loadPack(p.path); } }, 'Modifier'), el('span', { style: 'cursor:pointer;color:#ff6b73', onclick: () => { B.packs.splice(i, 1); renderLib(); } }, '×'))));
    const tb = $('#lib-rows'); tb.innerHTML = ''; const vis = visible(); $('#lib-empty').style.display = B.packs.length ? 'none' : '';
    let lastPack = null;
    for (const { p, it, key } of vis) {
      if (p !== lastPack) { lastPack = p; const has = (t) => p.items.some((x) => x.type === t);
        tb.append(el('tr', { class: 'pack' }, el('td', {}, ''), el('td', {}, p.name), el('td', { colspan: 4, style: 'text-align:right' }, ...['Heavy', 'MK2'].map((t) => el('span', { class: 'tag', style: 'margin-left:6px' + (has(t) ? '' : ';opacity:.35') }, t + ': ' + (has(t) ? '✓' : '×'))), el('span', { class: 'tag', style: 'margin-left:6px' }, 'Headshot: ' + (has('Headshot') ? 'BREAK_1' : '×')), el('span', { class: 'tag', style: 'margin-left:6px' + (has('Reload') ? '' : ';opacity:.35') }, 'Reload: ' + (has('Reload') ? '✓' : '×')),
          el('button', { class: 'btn xs', style: 'margin-left:6px', onclick: () => { p.items.forEach((x) => B.sel.add(p.path + '|' + x.id)); renderLib(); } }, 'Select Pack'), el('button', { class: 'btn xs', style: 'margin-left:6px', onclick: () => { $('#lab-path').value = p.path; U.$('#lab-mode span[data-v=mod]').click(); loadPack(p.path); } }, 'Modifier')))); }
      const cb = el('input', { type: 'checkbox', ...(B.sel.has(key) ? { checked: '' } : {}), onchange: () => { cb.checked ? B.sel.add(key) : B.sel.delete(key); count(); } });
      tb.append(el('tr', {}, el('td', {}, cb), el('td', {}, el('b', {}, it.name), el('small', {}, it.sub)), el('td', {}, el('span', { class: 'tag' }, it.type)), el('td', { class: 'mono dim', style: 'font-size:11px' }, durOf(it)),
        el('td', {}, el('button', { class: 'play', onclick: async () => SND.play(await itemBuf(it)) }, '▶')), el('td', {}, el('button', { class: 'btn xs', onclick: () => download(it) }, 'Download'))));
    }
    count();
  }
  const count = () => ($('#lib-exsel').textContent = `EXPORT SELECTED ( ${B.sel.size} )`);
  $('#lib-selall').onclick = () => { visible().forEach((v) => B.sel.add(v.key)); renderLib(); };
  $('#lib-all').onchange = (e) => { visible().forEach((v) => (e.target.checked ? B.sel.add(v.key) : B.sel.delete(v.key))); renderLib(); };
  // audio of an item (stereo items join their .L / .R streams)
  async function itemBuf(it) {
    const bufs = []; for (const s of it.streams) bufs.push(await SND.origBuf(s));
    if (bufs.length < 2) return bufs[0]; const n = Math.max(...bufs.map((b) => b.length)); const o = ac().createBuffer(2, n, bufs[0].sampleRate);
    const L0 = bufs.find((b, i) => /\.L$/i.test(it.streams[i].name)) || bufs[0], R0 = bufs.find((b, i) => /\.R$/i.test(it.streams[i].name)) || bufs[1];
    o.copyToChannel(L0.getChannelData(0), 0); o.copyToChannel(R0.getChannelData(0), 1); return o;
  }
  function wav(b) {
    const ch = b.numberOfChannels, n = b.length, buf = new ArrayBuffer(44 + n * ch * 2), v = new DataView(buf); const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); v.setUint32(4, 36 + n * ch * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true); v.setUint32(24, b.sampleRate, true); v.setUint32(28, b.sampleRate * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * ch * 2, true);
    const cs = [...Array(ch)].map((_, c) => b.getChannelData(c)); let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { v.setInt16(o, Math.max(-32768, Math.min(32767, Math.round(cs[c][i] * 32767))), true); o += 2; }
    return new Uint8Array(buf);
  }
  const fname = (it) => it.name.replace(/[^\w()-]+/g, '_').replace(/_+/g, '_') + '.wav';
  async function download(it) { const p = await api.saveFile({ title: 'Download sound', defaultName: fname(it), filters: [{ name: 'WAV', extensions: ['wav'] }], data: wav(await itemBuf(it)) }); if (p) toast('Exported ' + p.split(/[\\/]/).pop()); }
  const lout = $('#lib-out'); lout.value = store.get('libOut', '');
  $('#lib-ob').onclick = async () => { const d = await api.pickFolder('Export folder'); if (d) { lout.value = d; store.set('libOut', d); } };
  $('#lib-oo').onclick = () => lout.value && api.openFolder(lout.value);
  async function exportList(list) {
    if (!list.length) return toast('Nothing selected', 'error');
    let dir = lout.value; if (!dir) { dir = await api.pickFolder('Export folder'); if (!dir) return; lout.value = dir; store.set('libOut', dir); }
    const files = []; for (const { p, it } of list) files.push({ name: p.name + '/' + fname(it), data: wav(await itemBuf(it)) });
    const r = await api.writeFiles({ dir, files, zipName: $('#lib-zip').checked ? 'Sound_Lab_Extracted.zip' : null }); toast('Exported ' + (r.length > 1 ? r.length + ' sounds' : r[0].split(/[\\/]/).pop())); api.openFolder(dir);
  }
  $('#lib-exsel').onclick = () => exportList(B.packs.flatMap((p) => p.items.filter((it) => B.sel.has(p.path + '|' + it.id)).map((it) => ({ p, it }))));
  $('#lib-exall').onclick = () => exportList(B.packs.flatMap((p) => p.items.map((it) => ({ p, it }))));
  window.LabBoot = async () => { renderCards(); renderFound(); renderHist(); pending(); renderLib(); };
}
