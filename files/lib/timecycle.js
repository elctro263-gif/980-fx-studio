// 980 FX Studio — timecycle_mods editor — © 980
(function (root) {
  'use strict';
  const MOD_RE = /<modifier\s+name="([^"]+)"([^>]*?)(\/>|>([\s\S]*?)<\/modifier>)/g;
  function clean(text) { const i = text.lastIndexOf('</timecycle_modifier_data>'); return i >= 0 ? text.slice(0, i + 26) + '\r\n' : text; }
  function list(text) { const out = []; let m; MOD_RE.lastIndex = 0; while ((m = MOD_RE.exec(text))) out.push(m[1]); return out; }
  function locate(text, name) {
    MOD_RE.lastIndex = 0; let m;
    while ((m = MOD_RE.exec(text))) if (m[1] === name) return { start: m.index, end: m.index + m[0].length, attrs: m[2], selfClose: m[3] === '/>', body: m[4] || '' };
    return null;
  }
  function params(text, name) {
    const loc = locate(text, name); if (!loc) return null;
    const out = {}; const re = /<([A-Za-z0-9_]+)>\s*([-\d.eE]+)\s+([-\d.eE]+)\s*<\/\1>/g; let m;
    while ((m = re.exec(loc.body))) out[m[1]] = [parseFloat(m[2]), parseFloat(m[3])];
    return out;
  }
  function write(text, name, values) {
    const loc = locate(text, name); if (!loc) throw new Error('modifier not found: ' + name);
    const cur = params(text, name);
    const merged = { ...cur }; for (const k in values) { if (values[k] === null) delete merged[k]; else merged[k] = [values[k], cur[k] ? cur[k][1] : 0]; }
    const keys = Object.keys(merged);
    const attrs = loc.attrs.replace(/numMods="\d+"/, `numMods="${keys.length}"`);
    const body = keys.map((k) => `\t\t<${k}>${merged[k][0].toFixed(3)} ${merged[k][1].toFixed(3)}</${k}>`).join('\r\n');
    const block = keys.length ? `<modifier name="${name}"${attrs}>\r\n${body}\r\n\t</modifier>` : `<modifier name="${name}"${attrs}/>`;
    return text.slice(0, loc.start) + block + text.slice(loc.end);
  }
  const api = { clean, list, params, write };
  if (typeof module !== 'undefined') module.exports = api; else root.Timecycle = api;
})(this);
