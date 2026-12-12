// 980 FX Studio v5 — Sounds (multi-track editor) + shared sound targets — © 980
{
  const { $, $$, el, toast, store, api, onPage, bindSlider } = U;
  const joaat = (s) => { let h = 0; s = s.toLowerCase(); for (let i = 0; i < s.length; i++) { h = (h + s.charCodeAt(i)) >>> 0; h = (h + (h << 10)) >>> 0; h = (h ^ (h >>> 6)) >>> 0; } h = (h + (h << 3)) >>> 0; h = (h ^ (h >>> 11)) >>> 0; h = (h + (h << 15)) >>> 0; return h >>> 0; };
  const hexId = (n) => '0x' + ((joaat(n) & 0x1fffffff) >>> 0).toString(16).toUpperCase().padStart(8, '0');
  const SND = { list: null, session: {} }; // session: what was replaced in this run (for the report)
  window.SND = SND;
  // stream name (or its stereo partner / hashed export name) -> real entry
  function pick(awc, names) {
    const L = SND.list[awc] || []; const out = [];
    for (const n of names) for (const v of [n, n + '.L', n + '.R']) { const hit = L.find((s) => s.name.toUpperCase() === v.toUpperCase()) || L.find((s) => s.name === hexId(v)); if (hit && !out.includes(hit)) out.push(hit); }
    return out.map((s) => ({ awc, ...s }));
  }
  const all = (awc) => (SND.list[awc] || []).map((s) => ({ awc, ...s }));
  const RELOAD = ['PTL_DESERTEAGLE_CLIPOUT_PRT_1', 'PTL_DESERTEAGLE_CLIPOUT_PRT_2', 'PTL_M1911_CLIPIN', 'PTL_DESERTEAGLE_CHAMBER_PRT1', 'PTL_DESERTEAGLE_CHAMBER_PRT2_VERA', 'PTL_DESERTEAGLE_CHAMBER_PRT2_VERB', 'PTL_HK45C_CHAMBER_PRT1'];
  const ENEMY = ['GUN_DSTNT_FAR_50CAL_1', 'GUN_DSTNT_FAR_50CAL_2', 'GUN_DSTNT_FAR_50CAL_3', 'PTL_PISTOL_FAR_1', 'PTL_PISTOL_FAR_2', 'PTL_PISTOL_MID_1', 'PTL_PISTOL_MID_2', 'RFL_ASSAULT_NPC_RPRT', 'SHT_FAR_COLORED_NPC_1', 'SHT_FAR_COLORED_NPC_2', 'SHT_FAR_COLORED_NPC_3', 'SHT_MID_VERB_NPC_1', 'SHT_MID_VERB_NPC_2'];
  const BREAKS = Array.from({ length: 11 }, (_, i) => 'BREAK_' + (i + 1));
  const PROFILES = {
    heavy: { label: 'Heavy 50Cal', tip: 'صوت الهيفي (Pistol .50) — ptl_50cal.awc + weapons.awc', get: () => [...all('WEAPONS_PLAYER/ptl_50cal'), ...pick('RESIDENT/weapons', ['PTL_50CAL_SHOT_VER4'])] },
    mk2: { label: 'MK2 Pistol', tip: 'صوت المسدس MK2 — ptl_pistol.awc + weapons.awc', get: () => [...all('WEAPONS_PLAYER/ptl_pistol'), ...pick('RESIDENT/weapons', ['PTL_PISTOL_SHOT'])] },
    head: { label: 'Headshot Collision', tip: 'الصوت اللي يطلع لما تجيب هيدشوت — BREAK_1 إلى BREAK_11 في collision.awc', get: () => pick('RESIDENT/collision', BREAKS) },
    reload: { label: 'Reload', tip: 'أصوات الريلود (7 أصوات) في weapons.awc', get: () => pick('RESIDENT/weapons', RELOAD) },
    dual: { label: 'Dual (50Cal + MK2)', tip: 'نفس الصوت للهيفي والـ MK2 مع بعض', get: () => [...PROFILES.heavy.get(), ...PROFILES.mk2.get()] },
    enemy: { label: 'Enemy Gunfire', tip: 'أصوات طلق الأعداء من بعيد (13 صوت) في weapons.awc', get: () => pick('RESIDENT/weapons', ENEMY) },
  };
  SND.PROFILES = PROFILES; SND.pick = pick; SND.all = all;
  const S = { prof: store.get('sdProf', 'heavy'), other: null, tracks: [], speed: 1, vol: 1, echo: 0, bass: 0, len: 1 };
  const ac = new AudioContext(); SND.ac = ac;
  const targets = () => (S.prof === 'other' ? all(S.other) : PROFILES[S.prof].get());
  // ---------- profiles bar (5 like the original + any other weapon) ----------
  const MAIN = ['heavy', 'mk2', 'head', 'reload', 'dual', 'enemy'];
  function renderProfiles() {
    const bar = $('#sd-profiles'); bar.innerHTML = '';
    for (const k of MAIN) bar.append(el('button', { class: 'prof' + (S.prof === k ? ' on' : ''), 'data-tip': PROFILES[k].tip, onclick: () => { S.prof = k; store.set('sdProf', k); renderProfiles(); renderTarget(); } }, PROFILES[k].label));
    // other weapons (not in the EQQ bar): small picker next to the editor title
    const sel = $('#sd-other'); sel.innerHTML = ''; sel.append(el('option', { value: '' }, 'Other weapon...'));
    Object.keys(SND.list).filter((k) => k.startsWith('WEAPONS_PLAYER/')).forEach((k) => sel.append(el('option', { value: k }, k.split('/')[1])));
    sel.value = S.prof === 'other' ? S.other : '';
    sel.onchange = () => { if (!sel.value) return; S.prof = 'other'; S.other = sel.value; renderProfiles(); renderTarget(); };
  }
  // ---------- audio helpers ----------
  const origCache = {};
  async function origBuf(t) { const k = t.awc + '/' + t.name; if (!origCache[k]) { const d = await api.sndWav({ awc: t.awc, name: t.name }); origCache[k] = d ? await ac.decodeAudioData(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)) : null; } return origCache[k]; }
  SND.origBuf = origBuf; SND.clearCache = () => { for (const k in origCache) delete origCache[k]; };
  function wave(cv, buf, color = '#fff') {
    const c = cv.getContext('2d'), w = (cv.width = cv.clientWidth * 2), h = (cv.height = cv.clientHeight * 2); c.clearRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke();
    if (!buf) return; const d = buf.getChannelData(0), step = Math.max(1, Math.floor(d.length / w)); c.fillStyle = color;
    for (let x = 0; x < w; x++) { let m = 0; for (let i = x * step; i < (x + 1) * step && i < d.length; i++) m = Math.max(m, Math.abs(d[i])); const hh = Math.max(1, m * h * 0.9); c.fillRect(x, (h - hh) / 2, 1, hh); }
  }
  SND.wave = wave;
  let playing = null;
  function play(buf) { if (!buf) return; ac.resume(); if (playing) try { playing.stop(); } catch (e) {} const s = ac.createBufferSource(); s.buffer = buf; s.connect(ac.destination); s.start(); playing = s; }
  SND.play = play;
  // trim silence at the start / end of a buffer
  function trimmed(b) { const d = b.getChannelData(0); let a = 0, z = d.length - 1; while (a < z && Math.abs(d[a]) < 0.01) a++; while (z > a && Math.abs(d[z]) < 0.01) z--; const n = Math.max(1, z - a + 1); const o = ac.createBuffer(b.numberOfChannels, n, b.sampleRate); for (let c = 0; c < b.numberOfChannels; c++) o.copyToChannel(b.getChannelData(c).subarray(a, a + n), c); return o; }
  const srcOf = (t) => (t.trim ? (t._tr ||= trimmed(t.buf)) : t.buf);
  const mixLen = () => Math.min(4, Math.max(0.05, ...S.tracks.filter((t) => !t.mute).map((t) => Math.max(0, t.offset) + srcOf(t).duration / S.speed)));
  /** mix all tracks with the master settings at rate / channels */
  async function render(rate, ch, seconds = mixLen()) {
    const len = Math.max(1, Math.ceil(seconds * rate)); const off = new OfflineAudioContext(ch, len, rate);
    const bass = off.createBiquadFilter(); bass.type = 'lowshelf'; bass.frequency.value = 120; bass.gain.value = S.bass;
    const master = off.createGain(); master.gain.value = S.vol; const fade = off.createGain(); fade.gain.setValueAtTime(1, Math.max(0, seconds - 0.03)); fade.gain.linearRampToValueAtTime(0, seconds);
    const sum = off.createGain(); sum.connect(bass); bass.connect(master); master.connect(fade);
    if (S.echo > 0) { const d = off.createDelay(1); d.delayTime.value = 0.16; const fb = off.createGain(); fb.gain.value = 0.25 + S.echo * 0.4; const wet = off.createGain(); wet.gain.value = S.echo * 0.8; master.connect(d); d.connect(fb); fb.connect(d); d.connect(wet); wet.connect(fade); }
    fade.connect(off.destination);
    for (const t of S.tracks) { if (t.mute) continue; const s = off.createBufferSource(); s.buffer = srcOf(t); s.playbackRate.value = S.speed; const g = off.createGain(); g.gain.value = t.vol; s.connect(g); g.connect(sum); s.start(Math.max(0, t.offset), Math.max(0, -t.offset)); }
    return off.startRendering();
  }
  SND.render = render;
  const toPcm = (b, c) => { const d = b.getChannelData(Math.min(c, b.numberOfChannels - 1)); const a = new Int16Array(d.length); for (let i = 0; i < d.length; i++) a[i] = Math.max(-32768, Math.min(32767, Math.round(d[i] * 32767))); return a; };
  SND.toPcm = toPcm;
  // ---------- tracks ----------
  function renderTracks() {
    const box = $('#sd-tracks'); box.innerHTML = '';
    if (!S.tracks.length) {
      const z = el('div', { class: 'dropz', onclick: () => $('#sd-file').click() }, el('b', {}, 'CLICK TO SELECT AUDIO / MEDIA FILE (WAV / MP3 / MP4 / MOV / AWC)'), el('small', {}, 'or drag and drop audio file here'));
      z.addEventListener('dragover', (e) => { e.preventDefault(); z.classList.add('over'); }); z.addEventListener('dragleave', () => z.classList.remove('over')); z.addEventListener('drop', (e) => { e.preventDefault(); z.classList.remove('over'); addFiles(e.dataTransfer.files); });
      box.append(el('div', { class: 'trk' }, z, el('div', { class: 'nowave' }, 'NO WAVEFORM DATA'))); return;
    }
    S.tracks.forEach((t, i) => {
      const cv = el('canvas'); const src = srcOf(t);
      const [o, ov] = U.rng(t.offset, -0.5, 1, 0.005, (v) => (v >= 0 ? '+' : '') + v.toFixed(3) + 's', (v) => { t.offset = v; changed(); });
      const [vv, vvv] = U.rng(t.vol, 0, 2, 0.01, (v) => Math.round(v * 100) + '%', (v) => { t.vol = v; changed(); });
      box.append(el('div', { class: 'trk' },
        el('div', { class: 'row' }, el('button', { class: 'btn xs', 'data-tip': 'يرجّع إعدادات التراك', onclick: () => { t.offset = 0; t.vol = 1; t.trim = false; renderTracks(); changed(); } }, 'Reset'), el('span', { class: 'grow' }),
          el('button', { class: 'btn xs' + (t.trim ? ' on' : ' dim'), 'data-tip': 'يقص السكوت من بداية ونهاية الصوت', onclick: () => { t.trim = !t.trim; renderTracks(); changed(); } }, 'TRIM'),
          el('button', { class: 'btn xs' + (t.mute ? ' on' : ''), onclick: () => { t.mute = !t.mute; renderTracks(); changed(); } }, t.mute ? 'Muted' : 'Mute'),
          el('button', { class: 'btn xs p', onclick: () => { play(srcOf(t)); toast('Playing Track (Solo)', 'OK'); } }, 'Solo Play'),
          el('button', { class: 'btn xs danger', onclick: () => { S.tracks.splice(i, 1); renderTracks(); changed(); } }, '×')),
        el('div', { class: 'meta' }, el('b', {}, t.name), el('small', {}, `Duration: ${src.duration.toFixed(2)}s | ${(src.sampleRate / 1000).toFixed(1)}kHz PCM`)),
        cv, el('div', { class: 'knobs' }, el('span', {}, 'Offset'), o, ov, el('span', {}, 'Volume'), vv, vvv)));
      requestAnimationFrame(() => wave(cv, src, '#ffffff'));
    });
  }
  async function addFiles(files) { for (const f of files) { try { const buf = await ac.decodeAudioData(await f.arrayBuffer()); S.tracks.push({ name: f.name, buf, offset: 0, vol: 1, mute: false, trim: false }); toast('Loaded ' + f.name, 'OK'); } catch (e) { toast('Could not read ' + f.name, 'error'); } } renderTracks(); changed(); }
  $('#sd-file').onchange = (e) => { addFiles(e.target.files); e.target.value = ''; };
  const add = $('#sd-add'); add.addEventListener('dragover', (e) => { e.preventDefault(); add.classList.add('over'); }); add.addEventListener('dragleave', () => add.classList.remove('over')); add.addEventListener('drop', (e) => { e.preventDefault(); add.classList.remove('over'); addFiles(e.dataTransfer.files); });
  let lt = 0; const changed = () => { clearTimeout(lt); lt = setTimeout(updateOac, 150); };
  async function renderTarget() {
    const T = targets(); const f = T[0];
    $('#sd-rate').textContent = f ? f.rate.toLocaleString() + ' Hz' : '—'; $('#sd-ch').textContent = f ? (f.ch === 2 ? '● Stereo (2-CH)' : '● Mono (1-CH)') : '—';
    updateOac();
  }
  function updateOac() {
    const T = targets(); const by = {}; T.forEach((t) => (by[t.awc] ||= []).push(t.name));
    $('#oac-sound').textContent = S.tracks.filter((t) => !t.mute).map((t) => t.name).join('\n') || '—';
    $('#oac-arch').textContent = Object.entries(by).map(([k, v]) => k + '.awc (' + v.length + ')').join('\n') || '—';
    $('#oac-dir').textContent = $('#sd-out').value || '—';
  }
  $('#sd-playall').onclick = async () => { if (!S.tracks.some((t) => !t.mute)) return toast('Add an audio track first', 'error'); play(await render(ac.sampleRate, 2)); toast('Playing Track (Master Settings Applied)', 'OK'); };
  bindSlider('sd-speed', null, null, null, 1, (v) => v.toFixed(1) + 'x', (v) => { S.speed = v; changed(); });
  bindSlider('sd-vol', null, null, null, 1, (v) => Math.round(v * 100) + '%', (v) => { S.vol = v; changed(); });
  bindSlider('sd-echo', null, null, null, 0, (v) => (v ? Math.round(v * 100) + '%' : 'OFF'), (v) => { S.echo = v; $('#sd-ce').textContent = v ? Math.round(v * 100) + '%' : 'OFF'; changed(); });
  bindSlider('sd-bass', null, null, null, 0, (v) => (v ? '+' + v.toFixed(1) + 'dB (' + Math.round(v / 12 * 100) + '%)' : 'OFF'), (v) => { S.bass = v; $('#sd-sb').textContent = v ? '+' + v.toFixed(1) + 'dB' : 'OFF'; changed(); });
  // ---------- folder ----------
  const out = $('#sd-out'); out.value = store.get('sdOut', ''); out.oninput = updateOac;
  $('#sd-browse').onclick = async () => { const d = await api.pickFolder('OpenIV / sounds folder'); if (d) { out.value = d; store.set('sdOut', d); updateOac(); } };
  $('#sd-open').onclick = () => out.value && api.openFolder(out.value);
  $('#sd-paste').onclick = async () => { try { out.value = (await navigator.clipboard.readText()).trim(); updateOac(); } catch (e) {} };
  $('#sd-save').onclick = () => { store.set('sdOut', out.value); toast('Folder saved'); };
  const log = (m, c) => { const l = $('#sd-log'); l.append(el('div', { style: c ? 'color:' + c : '' }, m)); l.scrollTop = 1e9; };
  $('#sd-diag').onclick = () => {
    const T = targets(); $('#sd-log').innerHTML = ''; log('[تقرير] الصوت: ' + (S.prof === 'other' ? S.other : PROFILES[S.prof].label), '#fff');
    const by = {}; T.forEach((t) => (by[t.awc] ||= []).push(t.name + ' (' + t.rate + ' Hz, ' + t.ch + 'ch)'));
    for (const k in by) log('  ' + k + '.awc → ' + by[k].length + ' stream(s)');
    log('[تقرير] التراكات: ' + S.tracks.length + ' · الطول: ' + (S.tracks.length ? mixLen().toFixed(2) + 's' : '—'));
    log('[تقرير] المجلد: ' + (out.value || 'غير محدد'), out.value ? '' : '#ffb648');
    log('[تقرير] تم استبدال في هذي الجلسة: ' + (Object.keys(SND.session).map((k) => k + ' (' + Object.keys(SND.session[k]).length + ')').join(', ') || 'لا شي'));
  };
  async function buildEdits(T, mode) {
    const edits = {};
    for (const t of T) { if (mode === 'mute') { (edits[t.awc] ||= {})[t.name] = 'mute'; continue; } const b = await render(t.rate, Math.max(1, t.ch)); (edits[t.awc] ||= {})[t.name] = { rate: t.rate, pcm: Array.from({ length: t.ch }, (_, c) => toPcm(b, c)) }; }
    return edits;
  }
  SND.buildEdits = buildEdits;
  SND.mem = {};
  SND.commit = async (edits, dir, zipName, onlyLoose) => {
    for (const a in edits) { SND.mem[a] = { ...(SND.mem[a] || {}), ...edits[a] }; for (const n in edits[a]) (SND.session[a] ||= {})[n] = 1; }
    const send = {}; for (const a in edits) send[a] = SND.mem[a];
    return api.sndBuild({ dir, zipName, edits: send, onlyLoose });
  };
  async function doReplace(oac, asZip) {
    if (!S.tracks.some((t) => !t.mute)) return toast('Add an audio track first', 'error');
    let dir = out.value, zipName = null;
    if (asZip) { const zp = await api.savePath({ title: 'Download ZIP', defaultName: (oac ? 'OAC_' : 'Sounds_') + String(PROFILES[S.prof] ? PROFILES[S.prof].label : S.other || '980').replace(/[^\w]+/g, '_') + '.zip', filters: [{ name: 'ZIP', extensions: ['zip'] }] }); if (!zp) return; dir = zp.replace(/[\\/][^\\/]+$/, ''); zipName = zp.split(/[\\/]/).pop(); }
    else if (!dir) { dir = await api.pickFolder('OpenIV / sounds folder'); if (!dir) return; out.value = dir; store.set('sdOut', dir); }
    const btn = asZip ? (oac ? $('#sd-oaczip') : $('#sd-zip')) : oac ? $('#sd-oac') : $('#sd-replace'); const lbl = btn.textContent; btn.textContent = oac ? 'PROCESSING OAC...' : 'PROCESSING...'; btn.classList.add('dis');
    $('#sd-log').innerHTML = ''; log('[PROCESSING] Sound replacement in progress...');
    try {
      const T = targets(); const files = await SND.commit(await buildEdits(T), dir, zipName, oac);
      files.forEach((f) => log('[OK] ' + f, '#5ee38f')); log(oac ? '[DONE] Modified .awc files written into the folder.' : '[DONE] Ready WEAPONS_PLAYER.rpf / RESIDENT.rpf written into the folder.', '#fff');
      toast('Sounds replaced (' + files.length + ' file' + (files.length > 1 ? 's' : '') + ')'); if (files[0]) api.openPath(files[0]);
    } catch (e) { log('[ERROR] ' + e.message, '#ff6b73'); toast(e.message, 'error'); }
    btn.textContent = lbl; btn.classList.remove('dis');
  }
  $('#sd-replace').onclick = () => doReplace(false, false);
  $('#sd-zip').onclick = () => doReplace(false, true);
  $('#sd-oac').onclick = () => doReplace(true, false);
  $('#sd-oaczip').onclick = () => doReplace(true, true);
  U.progressFns.add((d) => { if (U.active('sounds')) log('[..] ' + d.name); });
  window.SoundsBoot = async () => { SND.list = await api.sndList(); renderProfiles(); renderTracks(); renderTarget(); };
  SND.refresh = async () => { SND.list = await api.sndList(); SND.clearCache(); renderTarget(); };
}
