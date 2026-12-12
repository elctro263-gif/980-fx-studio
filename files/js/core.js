// 980 FX Studio v5 — shared UI helpers — © 980
'use strict';
window.U = (() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const x in a) { if (a[x] == null) continue; if (x === 'class') e.className = a[x]; else if (x === 'html') e.innerHTML = a[x]; else if (x.startsWith('on')) e.addEventListener(x.slice(2), a[x]); else e.setAttribute(x, a[x]); } k.flat().forEach((c) => c != null && e.append(c)); return e; };
  const hex2rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgb2hex = (r, g, b) => '#' + [r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
  const toast = (m, kind = 'success') => { const t = $('#toast'); t.innerHTML = ''; t.append(el('i', {}, kind), document.createTextNode(m)); t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 2800); };
  const status = (sel, m, cls = '') => { const s = $(sel); s.className = 'st-line ' + cls; s.textContent = m; };
  const store = { get(k, d) { try { const v = localStorage.getItem('fx980v5_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('fx980v5_' + k, JSON.stringify(v)); } catch (e) {} } };
  const api = window.api;
  const fmtBytes = (n) => (n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(2) + ' MB');
  // slider bound to #id + #id-v
  function bindSlider(id, min, max, step, val, fmt, onInput, onEnd) {
    const i = $('#' + id), v = $('#' + id + '-v'); if (min != null) Object.assign(i, { min, max, step }); i.value = val; if (v) v.textContent = fmt(+val);
    i.addEventListener('input', () => { if (v) v.textContent = fmt(+i.value); onInput && onInput(+i.value); }); if (onEnd) i.addEventListener('change', () => onEnd(+i.value));
    i.set = (x) => { i.value = x; if (v) v.textContent = fmt(+x); };
    return i;
  }
  function row(label, tipText, ...ctl) { return el('div', { class: 'field', 'data-tip': tipText || null }, el('label', {}, label), el('div', { class: 'ctl' }, ...ctl)); }
  function rng(val, min, max, step, fmt, onInput, onEnd) {
    const v = el('span', { class: 'val' }, fmt(val)); const i = el('input', { type: 'range', min, max, step }); i.value = val;
    i.addEventListener('input', () => { v.textContent = fmt(+i.value); onInput && onInput(+i.value); }); if (onEnd) i.addEventListener('change', () => onEnd(+i.value));
    return [i, v];
  }
  function colorIn(hex, onInput, onEnd) { const i = el('input', { type: 'color' }); i.value = hex; i.addEventListener('input', () => onInput && onInput(i.value)); if (onEnd) i.addEventListener('change', () => onEnd(i.value)); return i; }
  function seg(root, onPick) { $$('span', root).forEach((s) => s.addEventListener('click', () => { $$('span', root).forEach((x) => x.classList.toggle('on', x === s)); onPick(s.dataset.v, s); })); return { set(v) { $$('span', root).forEach((x) => x.classList.toggle('on', x.dataset.v === v)); }, get() { const o = $('span.on', root); return o && o.dataset.v; } }; }
  function picker(btn, menu, search, getItems, onPick) {
    const render = () => { const q = search.value.toLowerCase(); menu.querySelectorAll('.opt-row').forEach((r) => r.remove()); getItems(q).slice(0, 150).forEach(([val, label, small, on]) => menu.append(el('div', { class: 'opt-row' + (on ? ' on' : ''), onclick: () => { menu.classList.remove('open'); onPick(val); } }, el('b', {}, label), small ? el('small', {}, small) : null))); };
    btn.onclick = () => { menu.classList.toggle('open'); search.value = ''; render(); search.focus(); };
    search.oninput = render;
  }
  document.addEventListener('click', (e) => { if (!e.target.closest('.picker')) $$('.menu').forEach((m) => m.classList.remove('open')); });
  // tooltips (Arabic)
  const tip = $('#tip');
  document.addEventListener('mouseover', (e) => { const t = e.target.closest('[data-tip]'); if (!t || !t.dataset.tip) { tip.classList.remove('on'); return; } tip.textContent = t.dataset.tip; tip.classList.add('on'); });
  document.addEventListener('mousemove', (e) => { if (!tip.classList.contains('on')) return; tip.style.left = Math.min(innerWidth - tip.offsetWidth - 10, e.clientX + 14) + 'px'; tip.style.top = Math.min(innerHeight - tip.offsetHeight - 10, e.clientY + 16) + 'px'; });
  document.addEventListener('mouseleave', () => tip.classList.remove('on'));
  // image file -> HTMLImageElement
  const loadImg = (file) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Could not read image')); i.src = URL.createObjectURL(file); });
  const canvas = (w, h) => { const c = el('canvas'); c.width = w; c.height = h; return c; };
  const pages = {};
  function onPage(name, fn) { (pages[name] ||= []).push(fn); }
  function go(name) {
    $$('#nav button').forEach((b) => b.classList.toggle('active', b.dataset.pg === name));
    $$('.page').forEach((p) => p.classList.toggle('active', p.id === 'pg-' + name));
    (pages[name] || []).forEach((f) => f()); store.set('page', name);
  }
  $$('#nav button').forEach((b) => b.addEventListener('click', () => go(b.dataset.pg)));
  const active = (name) => $('#pg-' + name).classList.contains('active');
  // window buttons
  $('#w-min').onclick = () => api.win('min'); $('#w-max').onclick = () => api.win('max'); $('#w-close').onclick = () => api.win('close');
  // glass: the desktop wallpaper, positioned where the window is, blurred
  api.wallpaper().then((d) => { if (!d) return; const w = $('#wall'); w.classList.remove('none'); w.style.backgroundImage = `url(${URL.createObjectURL(new Blob([d]))})`; });
  api.onBounds((b) => { const w = $('#wall'); w.style.backgroundSize = b.dw + 'px ' + b.dh + 'px'; w.style.backgroundPosition = (b.dx - b.x + 60) + 'px ' + (b.dy - b.y + 60) + 'px'; });
  // single progress listener fan-out
  const progressFns = new Set(); api.onProgress((d) => progressFns.forEach((f) => f(d)));
  addEventListener('unhandledrejection', (e) => { if (e.reason && /cancelled|License required/.test(e.reason.message || '')) e.preventDefault(); });
  return { $, $$, el, hex2rgb, rgb2hex, toast, status, store, api, fmtBytes, bindSlider, row, rng, colorIn, seg, picker, loadImg, canvas, onPage, go, active, progressFns };
})();
