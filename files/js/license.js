// 980 FX Studio — license screens (gate, Change Key, owner key maker) + update status — © 980
{
  const { $, el, toast, api } = U;
  const WHY = {
    none: 'Enter your license key to unlock 980 FX Studio.',
    invalid: 'This key is not valid. Copy the whole key (it starts with 980-).',
    'other-pc': 'This key was made for another PC. Send your Machine ID to the seller to get a key for this PC.',
    expired: 'Your license has ended. Get a new key to keep using 980 FX Studio.',
    banned: 'This key was stopped by 980.',
    offline: 'Connect to the internet. 980 FX Studio checks your key at least once a day - it opens again by itself once you are online.',
    clock: 'Your PC clock was moved back. Set the correct date and time, then open the tool again.',
  };
  const AR = { invalid: 'المفتاح غلط', 'other-pc': 'المفتاح لجهاز ثاني', expired: 'المفتاح خلص', banned: 'المفتاح موقوف', offline: 'لازم إنترنت عشان يتأكد من المفتاح', clock: 'ساعة الجهاز مرجعة لورا' };
  const left = (t) => { const ms = t - Date.now(); if (ms <= 0) return 'ended'; const d = Math.floor(ms / 86400000), h = Math.floor(ms / 3600000) % 24; return d ? d + ' day' + (d > 1 ? 's' : '') + ' ' + h + ' h' : Math.max(1, Math.floor(ms / 3600000)) + ' h ' + Math.floor(ms / 60000) % 60 + ' min'; };
  const msg = (e) => String((e && e.message) || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
  const fmtDate = (t) => new Date(t).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  // ---------- gate (blocks the tool until a valid key) ----------
  function showGate(st) {
    $('#gate').style.display = 'flex'; document.body.classList.add('locked'); $('#g-mid').textContent = st.mid || '-';
    $('#g-title').textContent = { expired: 'License Ended', banned: 'Key Stopped', offline: 'Internet Needed' }[st.reason] || 'License Required';
    $('#g-msg').textContent = WHY[st.reason] || WHY.none; $('#g-err').textContent = '';
  }
  async function activate(key, errEl) {
    errEl.className = 'gerr'; errEl.textContent = 'Checking...';
    let st; try { st = await api.licActivate(key); } catch (e) { errEl.textContent = e.message; return null; }
    if (!st.ok) { errEl.textContent = (WHY[st.reason] || 'Not valid') + (AR[st.reason] ? '  (' + AR[st.reason] + ')' : ''); return null; }
    errEl.className = 'gerr ok'; errEl.textContent = 'Activated' + (st.expires ? ' - ends ' + fmtDate(st.expires) : ' - lifetime'); return st;
  }
  $('#g-copy').onclick = async () => { await api.copyText($('#g-mid').textContent); toast('Machine ID copied'); };
  $('#g-act').onclick = async () => { const st = await activate($('#g-key').value, $('#g-err')); if (st) setTimeout(() => location.reload(), 700); };
  $('#g-key').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#g-act').click(); } });
  $('#g-owner').onclick = async () => { try { const st = await api.licOwner(); if (st && st.ok) { $('#g-err').className = 'gerr ok'; $('#g-err').textContent = 'Owner key loaded'; setTimeout(() => location.reload(), 600); } } catch (e) { $('#g-err').className = 'gerr'; $('#g-err').textContent = msg(e); } };
  api.onLicLock((st) => showGate(st));
  // the key works again (resumed by the owner, or back online): open the tool again
  api.onLicOk(() => { if ($('#gate').style.display === 'none') return; if (window.FX_BOOTED) { $('#gate').style.display = 'none'; document.body.classList.remove('locked'); toast('License OK'); } else location.reload(); });

  // ---------- Change Key page ----------
  async function renderKey() {
    const st = await api.licStatus(); const box = $('#k2-stat'); box.innerHTML = ''; $('#k2-mid').textContent = st.mid || '-';
    const row = (k, v) => box.append(el('span', {}, k), el('b', {}, v));
    if (st.owner) { box.append(el('div', { class: 'big ok' }, 'Owner')); row('Access', 'Full, no expiry'); $('#k2-badge').textContent = 'OWNER'; }
    else if (st.ok) {
      box.append(el('div', { class: 'big ok' }, 'Active')); row('Key', st.key); row('Key ID', st.id); row('Locked to', st.locked ? 'This PC' : 'Any PC');
      row('Ends', st.expires ? fmtDate(st.expires) : 'Never (lifetime)'); if (st.expires) row('Time left', left(st.expires)); $('#k2-badge').textContent = st.expires ? left(st.expires) + ' left' : 'LIFETIME';
    } else { box.append(el('div', { class: 'big bad' }, 'Not active')); row('Why', WHY[st.reason] || st.reason); $('#k2-badge').textContent = 'NO LICENSE'; }
    const ow = !!st.owner; $('#k2-owner').style.display = ow ? '' : 'none'; $('#k2-ownerbtn').style.display = ow ? 'none' : ''; $('#o-locked').style.display = ow ? 'none' : ''; $('#o-panel').style.display = ow ? '' : 'none'; $('#o-load').style.display = ow ? 'none' : ''; $('#o-off').style.display = ow ? '' : 'none';
    if (ow) { renderLog(); renderStop(); }
    const info = await api.appInfo(); $('#k2-ver').textContent = 'Version ' + info.version; updText(await api.updStatus(), info);
  }
  $('#k2-copy').onclick = async () => { await api.copyText($('#k2-mid').textContent); toast('Machine ID copied'); };
  $('#k2-act').onclick = async () => { const st = await activate($('#k2-key').value, $('#k2-err')); if (st) { $('#k2-key').value = ''; renderKey(); toast('License changed'); } };
  $('#k2-remove').onclick = async () => { if (!confirm('Remove the license from this PC? You will need the key again to use the tool.')) return; const st = await api.licRemove(); if (!st.ok) showGate(st); renderKey(); };
  $('#k2-ownerbtn').onclick = () => $('#o-load').click();
  $('#o-load').onclick = async () => { try { const st = await api.licOwner(); if (st) { toast('Owner key loaded'); renderKey(); } } catch (e) { toast(msg(e), 'error'); } };
  $('#o-off').onclick = async () => { const st = await api.licOwnerOff(); renderKey(); if (!st.ok) showGate(st); };
  $('#o-this').onclick = async () => { $('#o-mid').value = (await api.licStatus()).mid; };
  $('#o-lock').onchange = () => ($('#o-mid').disabled = !$('#o-lock').checked);
  $('#o-make').onclick = async () => {
    try { const r = await api.licMake({ mid: $('#o-mid').value, locked: $('#o-lock').checked, hours: +$('#o-dur').value, note: $('#o-note').value });
      $('#o-out').value = r.key; await api.copyText(r.key); toast('Key made and copied - ' + ($('#o-dur').selectedOptions[0].textContent) + ', ' + r.mid); renderLog(); }
    catch (e) { toast(msg(e), 'error'); }
  };
  $('#o-copy').onclick = async () => { if (!$('#o-out').value) return; await api.copyText($('#o-out').value); toast('Key copied'); };
  $('#o-export').onclick = async () => { const d = await api.licExport(); if (d) toast('Saved 980-keys.csv and bans.json in ' + d); };
  async function renderLog() {
    const [log, bans] = await Promise.all([api.licLog(), api.licBans()]); const B = new Set(bans); const tb = $('#o-log'); tb.innerHTML = '';
    if (!log.length) { tb.append(el('tr', {}, el('td', { colspan: 6, class: 'dim' }, 'No keys yet'))); return; }
    for (const x of log.slice(0, 300)) {
      const banned = B.has(x.id);
      tb.append(el('tr', { class: banned ? 'ban' : '' }, el('td', {}, new Date(x.t).toLocaleDateString('en-GB')), el('td', {}, x.note || '-'), el('td', { class: 'm' }, x.mid), el('td', {}, x.hours ? (x.hours >= 48 ? Math.round(x.hours / 24) + ' days' : x.hours + ' h') : 'Lifetime'), el('td', { class: 'm' }, x.id),
        el('td', { style: 'white-space:nowrap' }, el('button', { class: 'btn xs', onclick: async () => { await api.copyText(x.key); toast('Key copied'); } }, 'Copy'), ' ',
          el('button', { class: 'btn xs' + (banned ? '' : ' danger'), 'data-tip': banned ? 'يرجع المفتاح يشتغل' : 'يوقف المفتاح عند الزبون خلال ثواني', onclick: () => (banned ? resumeKey(x.id) : stopKey(x.id)) }, banned ? 'Resume' : 'Stop'))));
    }
  }
  // ---------- instant stop (owner): signed list on GitHub, every tool checks it every 30 s ----------
  const ago = (t) => { if (!t) return 'not yet'; const x = Math.max(0, Math.round((Date.now() - t) / 1000)); return x < 60 ? x + ' s ago' : x < 3600 ? Math.round(x / 60) + ' min ago' : Math.round(x / 3600) + ' h ago'; };
  async function renderStop() {
    let k, ids; try { [k, ids] = await Promise.all([api.ksStatus(), api.licBans()]); } catch (e) { return; }
    const c = k.connected; $('#s-state').textContent = c ? 'Connected' : 'Not connected'; $('#s-state').className = 'chiplbl' + (c ? ' ok' : '');
    for (const id of ['#s-repo', '#s-how', '#s-setup']) $(id).style.display = c ? 'none' : ''; $('#s-off').style.display = c ? '' : 'none';
    $('#s-note').textContent = c ? 'A stopped key locks within 30 seconds on every PC that is online. Last check ' + ago(k.lastOk) + (k.error ? ' (' + k.error + ')' : '') + '.'
      : 'Connect GitHub once (steps 1-3) to stop keys instantly. Until then Stop only works on this PC.';
    const box = $('#s-list'); box.innerHTML = '';
    if (ids.length) box.append(el('span', { class: 'lbl', style: 'margin:0' }, 'Stopped keys (' + ids.length + ')'));
    for (const id of ids) box.append(el('span', { class: 'schip' }, el('b', {}, id), el('button', { class: 'btn xs', 'data-tip': 'يرجع المفتاح يشتغل', onclick: () => resumeKey(id) }, 'Resume')));
  }
  const refreshOwner = () => { renderStop(); renderLog(); };
  async function stopKey(text) {
    const b = $('#s-stop'); b.disabled = true; $('#s-note').textContent = 'Stopping...';
    try { const r = await api.ksStop(text); $('#s-key').value = '';
      toast(r.instant ? 'Key ' + r.id + ' stopped - it locks on every PC within 30 seconds' : 'Key ' + r.id + ' stopped on this PC only - connect GitHub to stop it everywhere', r.instant ? 'success' : 'error'); }
    catch (e) { toast(msg(e), 'error'); }
    b.disabled = false; refreshOwner();
  }
  async function resumeKey(id) {
    try { await api.ksResume(id); toast('Key ' + id + ' works again'); } catch (e) { toast(msg(e), 'error'); }
    refreshOwner();
  }
  $('#s-stop').onclick = () => { const t = $('#s-key').value.trim(); if (!t) return toast('Paste a key or its Key ID first', 'error'); stopKey(t); };
  $('#s-key').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#s-stop').click(); } });
  $('#s-connect').onclick = async () => {
    const t = $('#s-token').value.trim(); if (!t) return toast('Paste the GitHub token first', 'error');
    const b = $('#s-connect'); b.disabled = true; $('#s-note').textContent = 'Connecting to GitHub...';
    try { await api.ksConnect(t); $('#s-token').value = ''; toast('GitHub connected - Stop is instant now'); refreshOwner(); }
    catch (e) { const m = msg(e); toast(m, 'error'); renderStop().then(() => ($('#s-note').textContent = m)); }
    b.disabled = false;
  };
  $('#s-token').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#s-connect').click(); } });
  $('#s-off').onclick = async () => { if (!confirm('Disconnect GitHub on this PC? Stop will not be instant until you connect again.')) return; await api.ksDisconnect(); refreshOwner(); };
  $('#s-repo').onclick = () => api.ksHow('repo');
  $('#s-how').onclick = () => api.ksHow('token');

  // ---------- updates ----------
  function updText(s, info) {
    const t = $('#k2-upd'), bar = $('#k2-bar');
    const map = { off: 'Automatic updates are not connected yet', idle: 'Up to date', checking: 'Checking...', latest: 'Up to date (' + (s.version || '') + ')', downloading: 'Downloading ' + s.version + '... ' + Math.round((s.progress || 0) * 100) + '%', ready: 'Updated to ' + s.version + ' - restarting', error: 'Update failed: ' + (s.error || ''), download: 'Version ' + s.version + ' is out - download the new exe' };
    t.textContent = map[s.state] || s.state; bar.style.display = s.state === 'downloading' ? 'block' : 'none'; bar.firstChild.style.width = Math.round((s.progress || 0) * 100) + '%';
    if (info && !info.feed) t.textContent = map.off;
  }
  $('#k2-check').onclick = async () => updText(await api.updCheck());
  api.onUpdate((s) => {
    updText(s);
    if (s.state === 'downloading' && s.progress === 0) toast('Downloading update ' + s.version + '...', 'update');
    if (s.state === 'ready') toast('980 FX Studio updated to ' + s.version + ' - restarting...', 'update');
    if (s.state === 'download') toast('New version ' + s.version + ' is out - download the new exe', 'update');
  });
  U.onPage('key', renderKey);
  window.LicenseGate = { show: showGate, refresh: renderKey };
}
