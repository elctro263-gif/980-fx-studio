// 980 FX Studio — BloodFX Studio (bloodfx.dat) — © 980
{
  const { $, el, toast, store, api, seg } = U;
  const WHERE = { head: ['105', '505', '202', '702', '405', '805', '081', '581'], body: ['101', '501', '102', '502', '103', '503', '104', '504', '106', '506', '108', '508', '201', '701', '401', '801', '402', '802', '403', '803', '404', '804', '406', '806'] };
  WHERE.all = [...WHERE.head, ...WHERE.body];
  const FXK = ['fx', 'fxArmour', 'fxHeavy', 'fxWater'];
  let baseText = '', baseName = 'default', PT = new Set(), where = store.get('bxWhere', 'head');
  const fx = $('#bx-fx'); fx.value = store.get('bxFx', 'blood_headshot'); $('#bx-author').value = store.get('bxAuthor', '980');
  function build() {
    const doc = BloodFx.parse(baseText); const on = new Set(WHERE[where]); const n = fx.value.trim();
    for (const id of WHERE.all) { const r = BloodFx.find(doc, 'BLOODFX_ENTRY_INFO', id); if (!r || !on.has(r.id)) continue; FXK.forEach((k) => BloodFx.set(r, k, n)); BloodFx.set(r, 'fxProb', '1.0'); }
    let text = BloodFx.serialize(doc); const a = $('#bx-author').value.trim();
    if (a) { const i = text.indexOf('\n'); text = text.slice(0, i + 1) + '# Made by ' + a + ' - 980 FX Studio\r\n' + text.slice(i + 1); }
    return text;
  }
  function check() { const n = fx.value.trim(); $('#bx-check').textContent = !n ? '' : PT.has(n) ? 'Particle found in core ✓' : 'Not in the base core — make sure your core has it'; $('#bx-check').style.color = PT.has(n) ? 'var(--ok)' : 'var(--warn)'; store.set('bxFx', n); }
  fx.oninput = check; $('#bx-author').oninput = () => store.set('bxAuthor', $('#bx-author').value);
  seg($('#bx-where'), (v) => { where = v; store.set('bxWhere', v); }).set(where);
  $('#bx-paste').onclick = async () => { try { fx.value = (await navigator.clipboard.readText()).trim(); check(); } catch (e) {} };
  $('#bx-clear').onclick = () => { fx.value = ''; check(); fx.focus(); };
  $('#bx-download').onclick = async () => { if (!fx.value.trim()) return toast('Write a particle name first', 'error'); const p = await api.saveFile({ title: 'Save bloodfx.dat', defaultName: $('#bx-name').value || 'bloodfx.dat', filters: [{ name: 'bloodfx', extensions: ['dat'] }], data: new TextEncoder().encode(build().replace(/\r?\n/g, '\r\n')) }); if (p) toast('Saved ' + p.split(/[\\/]/).pop() + ' — put it in citizen/common/data/effects'); };
  $('#bx-copy').onclick = async () => { const t = build().split(/\r?\n/).filter((l) => new RegExp('^\\s*(' + WHERE[where].join('|') + ')\\s').test(l)).join('\n'); await api.copyText(t); toast('Code copied'); };
  $('#bx-reset').onclick = async () => { baseText = await api.dataFile('bloodfx_default.dat'); baseName = 'default'; store.set('bxBase', null); fx.value = 'blood_headshot'; $('#bx-author').value = '980'; $('#bx-base').textContent = 'base: default bloodfx.dat'; check(); toast('Reset to default'); };
  $('#bx-open').onclick = async () => { const f = await api.openFile({ title: 'Open bloodfx.dat', filters: [{ name: 'bloodfx', extensions: ['dat', 'txt'] }] }); if (!f) return; baseText = new TextDecoder().decode(f.data); store.set('bxBase', baseText); $('#bx-base').textContent = 'base: ' + f.name; toast('Using your bloodfx.dat'); };
  window.BloodfxBoot = async () => {
    baseText = store.get('bxBase') || (await api.dataFile('bloodfx_default.dat')); $('#bx-base').textContent = store.get('bxBase') ? 'base: your bloodfx.dat' : 'base: default bloodfx.dat';
    PT = new Set(JSON.parse(await api.dataFile('ptfx_core.json'))); const dl = $('#bx-list'); [...PT].sort().forEach((n) => dl.append(el('option', { value: n }))); check();
  };
}
