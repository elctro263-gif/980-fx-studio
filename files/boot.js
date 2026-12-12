// 980 FX Studio — start: runs the newest downloaded update, otherwise the version inside the exe — © 980
const { app } = require('electron');
const path = require('path'), fs = require('fs');
const BUNDLED = require('./package.json').version;
const cmp = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
const own = path.join(__dirname, 'main.js');
global.FX980_BASE = __dirname; global.FX980_VERSION = BUNDLED;
let entry = own;
try {
  const cur = path.join(app.getPath('userData'), 'update', 'current');
  const m = JSON.parse(fs.readFileSync(path.join(cur, 'manifest.json'), 'utf8'));
  if (cmp(m.version, BUNDLED) > 0 && fs.existsSync(path.join(cur, 'main.js')) && !fs.existsSync(path.join(cur, '.bad'))) { entry = path.join(cur, 'main.js'); global.FX980_VERSION = m.version; }
} catch (e) {}
try { require(entry); }
catch (e) {
  // a broken update never stops the tool: mark it and start the version inside the exe
  if (entry === own) throw e;
  try { fs.writeFileSync(path.join(path.dirname(entry), '.bad'), String(e && e.stack)); } catch (x) {}
  global.FX980_VERSION = BUNDLED; require(own);
}
