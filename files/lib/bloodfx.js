// 980 FX Studio — bloodfx.dat parser / writer — © 980
(function (root) {
  'use strict';
  // column map for ENTRY / EXIT info rows (0-based token index)
  const COL = {
    id: 0, prob: 1, splatNorm: 2, splatSoak: 3, sprayNorm: 4, spraySoak: 5, mistNorm: 6, mistSoak: 7,
    r: 8, g: 9, b: 10, sprayDot: 11, mistThresh: 12, lodHi: 13, lodLo: 14, probesHi: 15, probesLo: 16,
    probeVar: 17, probeDistA: 18, probeDistB: 19, sizeFirst: 20, sizeLast: 27, lifeMin: 28, lifeMax: 29,
    fadeIn: 30, growthMin: 31, growthMax: 32, fx: 34, fxArmour: 35, fxHeavy: 36, fxWater: 37, sizeEvo: 38, fxProb: 39,
    dmg: 40, dmgArmour: 41, dmgHeavy: 42,
  };
  const SECTIONS = ['BLOODFX_ENTRY_INFO', 'BLOODFX_EXIT_INFO'];

  function parse(text) {
    const lines = text.split(/\r?\n/);
    const rows = []; let section = null, group = '';
    lines.forEach((line, i) => {
      const t = line.trim();
      for (const s of SECTIONS) { if (t.startsWith(s + '_START')) section = s; if (t.startsWith(s + '_END')) section = null; }
      if (!section) return;
      if (t.startsWith('#')) { const g = t.replace(/^#+\s*/, '').trim(); if (g && !/^[#-]/.test(g) && !/^(ID|DECALS|NORM)/.test(g) && g.length < 40) group = g; return; }
      const tok = t.split(/\s+/);
      if (tok.length >= 40 && /^\d+$/.test(tok[0])) rows.push({ line: i, section, group, tok, id: tok[0] });
    });
    return { lines, rows };
  }
  function serialize(doc) {
    const lines = doc.lines.slice();
    for (const r of doc.rows) if (r.dirty) lines[r.line] = r.tok.map((x, i) => (i < 34 ? x : x.padEnd(i >= 34 && i <= 37 ? 22 : 10))).join('\t\t').replace(/\s+$/, '');
    return lines.join('\r\n');
  }
  function find(doc, section, id) { return doc.rows.find((r) => r.section === section && r.id === String(id).padStart(3, '0')); }
  function set(row, key, val) { row.tok[COL[key]] = String(val); row.dirty = true; }
  function get(row, key) { return row.tok[COL[key]]; }
  const api = { COL, parse, serialize, find, set, get };
  if (typeof module !== 'undefined') module.exports = api; else root.BloodFx = api;
})(this);
