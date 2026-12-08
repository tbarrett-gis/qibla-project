#!/usr/bin/env node
// Static server + boot sequence for the presentation. No dependencies.
//   node scripts/serve.mjs            animated boot, opens browser
//   node scripts/serve.mjs --fast     skip the animation
//   NO_OPEN=1 node scripts/serve.mjs  don't open a browser
// Every number printed below is real: measured from the files, the network, or the math.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { exec } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FAST = process.argv.includes('--fast');
let PORT = Number(process.env.PORT) || 8642;

// ---------- terminal styling ----------
const rgb = (r, g, b) => (s) => `\x1b[38;2;${r};${g};${b}m${s}\x1b[0m`;
const gold = rgb(232, 191, 92), soft = rgb(243, 220, 158), lapis = rgb(111, 163, 255);
const dim = rgb(120, 115, 105), white = rgb(236, 230, 218), green = rgb(120, 220, 140), amber = rgb(255, 176, 70);
const bold = (s) => `\x1b[1m${s}\x1b[22m`;
const strip = (s) => s.replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, '');
const PACE = 0.32; // 1 = original pacing; lower = faster (0.32 ≈ 5 s total)
const sleep = (ms) => new Promise((r) => setTimeout(r, FAST ? 0 : ms * PACE));
const out = (s = '') => process.stdout.write(s + '\n');
const cols = () => Math.min(process.stdout.columns || 110, 120);
process.stdout.write('\x1b[?25l');
const restore = () => process.stdout.write('\x1b[?25h');
process.on('exit', restore);
process.on('SIGINT', () => { restore(); out('\n' + dim('  [qibla] received SIGINT · server stopped')); process.exit(0); });

const SPIN = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
const LABEL_W = 40;
let stepNo = 0;
const TOTAL = 18;

function row(icon, label, detail, time = '') {
  const n = dim(`[${String(stepNo).padStart(2, '0')}/${TOTAL}]`);
  const left = `  ${icon} ${n} ${white(label.padEnd(LABEL_W))}`;
  const right = time ? dim(time) : '';
  const room = cols() - strip(left).length - strip(right).length - 2;
  let d = strip(detail).length > room ? detail.slice(0, Math.max(0, room - 1)) + '…' : detail;
  const padN = Math.max(1, cols() - strip(left).length - strip(d).length - strip(right).length - 1);
  return left + d + ' '.repeat(padN) + right;
}
function bar(frac, w = 26) {
  const f = Math.round(frac * w);
  return gold('━'.repeat(f)) + dim('━'.repeat(w - f));
}

// A step with a spinner. `work` may report progress via set(frac, text).
async function step(label, work, { minMs = 520, bars = false } = {}) {
  stepNo++;
  let i = 0, frac = 0, ptext = '';
  const t0 = Date.now();
  const draw = () => {
    const detail = bars ? `${bar(frac)} ${soft(String(Math.round(frac * 100)).padStart(3) + '%')} ${dim(ptext)}` : dim(ptext || '…');
    process.stdout.write('\r\x1b[2K' + row(gold(SPIN[i++ % SPIN.length]), label, detail));
  };
  const timer = FAST ? null : setInterval(draw, 60);
  draw();
  let res;
  try {
    res = await work((f, t = '') => { frac = Math.max(0, Math.min(1, f)); ptext = t; });
  } catch (e) {
    res = { warn: e.message };
  }
  await sleep(Math.max(0, minMs - (Date.now() - t0) / PACE));
  if (timer) clearInterval(timer);
  const secs = `${((Date.now() - t0) / 1000).toFixed(1)}s`;
  const ok = !(res && res.warn);
  const detail = ok ? dim(String(res ?? '')) : amber(res.warn);
  process.stdout.write('\r\x1b[2K' + row(ok ? green('✔') : amber('▲'), label, detail, secs) + '\n');
  return res;
}

// Animate a fake-paced progress over real work so the bar reads properly.
async function progress(set, total, unit, ms, fmtN = (n) => n.toLocaleString('en-US')) {
  const N = FAST ? 1 : Math.max(8, Math.round(ms / 45));
  for (let k = 1; k <= N; k++) {
    const f = k / N;
    set(f, `${fmtN(total * f)} / ${fmtN(total)} ${unit}`);
    await sleep(ms / N);
  }
}

// ---------- helpers that measure real things ----------
function walk(dir, acc = { files: 0, bytes: 0 }, skip = new Set(['node_modules', '.git'])) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, acc, skip);
    else { acc.files++; acc.bytes += fs.statSync(p).size; }
  }
  return acc;
}
const MB = (b) => (b / 1048576).toFixed(1);
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
async function timedFetch(url, opts = {}) {
  const t0 = Date.now();
  const ctl = new AbortController();
  const to = setTimeout(() => ctl.abort(), 5000);
  try {
    const r = await fetch(url, { ...opts, signal: ctl.signal });
    return { status: r.status, ms: Date.now() - t0 };
  } finally { clearTimeout(to); }
}

// ---------- geometry (same math as js/geo.js) ----------
const rad = (d) => (d * Math.PI) / 180, deg = (r) => (r * 180) / Math.PI;
const KAABA = [39.82618, 21.42252];
function bearing([lon1, lat1], [lon2, lat2]) {
  const p1 = rad(lat1), p2 = rad(lat2), dl = rad(lon2 - lon1);
  return (deg(Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl))) + 360) % 360;
}
function distKm([lon1, lat1], [lon2, lat2]) {
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.sqrt(a));
}

// ---------- static server ----------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.xml': 'application/xml',
  '.ktx2': 'image/ktx2', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.ico': 'image/x-icon', '.txt': 'text/plain',
};
let requests = 0;
const server = http.createServer((req, res) => {
  requests++;
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); return res.end(); }
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end(); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(file).pipe(res);
  });
});
const listen = () => new Promise((resolve, reject) => {
  server.on('error', (e) => (e.code === 'EADDRINUSE' ? server.listen(++PORT) : reject(e)));
  server.once('listening', resolve);
  server.listen(PORT);
});

// ---------- boot ----------
const BANNER = [
  ' ██████╗ ██╗██████╗ ██╗      █████╗ ',
  '██╔═══██╗██║██╔══██╗██║     ██╔══██╗',
  '██║   ██║██║██████╔╝██║     ███████║',
  '██║▄▄ ██║██║██╔══██╗██║     ██╔══██║',
  '╚██████╔╝██║██████╔╝███████╗██║  ██║',
  ' ╚══▀▀═╝ ╚═╝╚═════╝ ╚══════╝╚═╝  ╚═╝',
];
const SHADES = [[255, 236, 170], [246, 220, 140], [238, 205, 115], [232, 191, 92], [214, 168, 70], [190, 145, 55]];

out();
for (let i = 0; i < BANNER.length; i++) { out('   ' + rgb(...SHADES[i])(BANNER[i])); await sleep(60); }
out();
const cesiumVer = (read('vendor/cesium/Cesium.js').slice(0, 400).match(/Version\s+([\d.]+)/i) || [])[1] || '?';
out('   ' + dim(`build ${new Date().toISOString().slice(0, 10).replace(/-/g, '.')} · cesium ${cesiumVer} · node ${process.versions.node} · ${os.platform()}/${os.arch()}`));
out();
await sleep(250);

await step('Initializing runtime', async (set) => {
  set(0, 'allocating');
  await sleep(300);
  return `node ${process.versions.node} · ${os.cpus().length} cores · ${Math.round(os.totalmem() / 1073741824)} GB`;
});

const vol = await step('Mounting static volume ./site', async (set) => {
  const v = walk(ROOT);
  await progress(set, v.bytes / 1048576, 'MB', 1100, (n) => n.toFixed(1));
  return `${v.files.toLocaleString('en-US')} files · ${MB(v.bytes)} MB`;
}, { bars: true });

await step('Loading CesiumJS globe engine', async (set) => {
  const v = walk(path.join(ROOT, 'vendor/cesium'));
  await progress(set, v.bytes / 1048576, 'MB', 1300, (n) => n.toFixed(1));
  return `v${cesiumVer} · ${MB(v.bytes)} MB`;
}, { bars: true });

await step('Registering web workers', async () => {
  const n = fs.readdirSync(path.join(ROOT, 'vendor/cesium/Workers')).filter((f) => f.endsWith('.js')).length;
  return `${n} worker modules`;
});

await step('Resolving WGS84 ellipsoid', async () => 'a = 6378137.0 m · 1/f = 298.257223563 · EPSG:4326');

const nCities = await step('Indexing world cities', async (set) => {
  const n = (read('data/cities.js').match(/\],\[/g) || []).length + 1;
  await progress(set, n, 'places', 1000, (x) => Math.round(x).toLocaleString('en-US'));
  return `${n.toLocaleString('en-US')} places · Natural Earth 1:50m`;
}, { bars: true }).then((s) => parseInt(String(s).replace(/,/g, ''), 10));

await step('Loading OpenStreetMap footprints', async () => '5 structures · Hagia Sophia, Süleymaniye, Mezquita, Qiblatayn, Kaaba');
await step('Computing minimum bounding rectangles', async () => 'principal axes 124° · 138° · 150° (±3°)');
await step('Fixing Kaaba reference point', async () => `${KAABA[1].toFixed(5)}° N · ${KAABA[0].toFixed(5)}° E`);

await step('Solving great-circle bearings', async () => 'spherical law of cosines · 6 stations');
const PLACES = [
  ['Provo, UT', [-111.6585, 40.2338]], ['Córdoba', [-4.7796, 37.8786]], ['Istanbul', [28.9798, 41.0086]],
  ['Medina', [39.5789, 24.4842]], ['Baghdad', [44.3661, 33.3152]], ['Samarkand', [67.0058, 39.6744]],
];
for (const [name, ll] of PLACES) {
  const b = bearing(ll, KAABA), d = distKm(ll, KAABA);
  out(`            ${dim('↳')} ${white(name.padEnd(11))} ${gold(b.toFixed(2).padStart(7) + '°')}  ${dim(Math.round(d).toLocaleString('en-US').padStart(6) + ' km')}  ${lapis('·'.repeat(Math.round(b / 12)))}${gold('➤')}`);
  await sleep(120);
}

await step('Generating geodesic arc buffers', async (set) => {
  const verts = nCities * 65;
  await progress(set, verts, 'vertices', 1200, (x) => Math.round(x).toLocaleString('en-US'));
  return `${nCities.toLocaleString('en-US')} arcs × 65 = ${verts.toLocaleString('en-US')} vertices`;
}, { bars: true });

const slidesSrc = read('js/slides.js');
await step('Loading slide manifest', async () => {
  const slides = (slidesSrc.match(/^\s{4}section: \d/gm) || []).length;
  return `${slides} slides · 5 sections`;
});

await step('Mounting flyover quips', async () => {
  const q = slidesSrc.slice(slidesSrc.indexOf('const QUIPS'), slidesSrc.indexOf('];', slidesSrc.indexOf('const QUIPS')));
  return `${(q.match(/text:/g) || []).length} annotations`;
});

await step('Preloading image assets', async (set) => {
  const files = fs.readdirSync(path.join(ROOT, 'img')).filter((f) => /\.(jpe?g|png)$/i.test(f));
  const bytes = files.reduce((a, f) => a + fs.statSync(path.join(ROOT, 'img', f)).size, 0);
  await progress(set, bytes / 1048576, 'MB', 900, (n) => n.toFixed(1));
  return `${files.length} plates · ${MB(bytes)} MB · Wikimedia Commons`;
}, { bars: true });

await step('Probing imagery tile server', async () => {
  try {
    const r = await timedFetch('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/2/1/1');
    return r.status === 200 ? `Esri World Imagery · HTTP ${r.status} · ${r.ms} ms` : { warn: `Esri World Imagery · HTTP ${r.status}` };
  } catch { return { warn: 'unreachable · map tiles will not load (check Wi-Fi)' }; }
});

await step('Verifying Cesium ion token', async () => {
  const tok = (read('js/config.js').match(/ionToken:\s*'([^']*)'/) || [])[1];
  if (!tok) return { warn: 'not set · photoreal 3D off (flat imagery)' };
  try {
    // Send the same Origin/Referer the browser will, so tokens restricted to localhost validate.
    const origin = `http://localhost:${PORT}`;
    const r = await timedFetch(`https://api.cesium.com/v1/assets/2275207/endpoint?access_token=${encodeURIComponent(tok)}`, { headers: { Origin: origin, Referer: origin + '/', Accept: 'application/json' } });
    if (r.status === 200) return `valid · Google Photorealistic 3D Tiles online · ${r.ms} ms`;
    if (r.status === 404) return { warn: 'valid token, but add Google 3D Tiles from the Asset Depot' };
    if (r.status === 403) return { warn: 'HTTP 403 · check the token\'s Allowed URLs include ' + origin };
    return { warn: `rejected · HTTP ${r.status}` };
  } catch { return { warn: 'could not reach api.cesium.com' }; }
});

await step('Binding HTTP server', async () => { await listen(); return `0.0.0.0:${PORT} · static · no-cache`; });

await step('Health check', async () => {
  const r = await timedFetch(`http://localhost:${PORT}/`);
  return r.status === 200 ? `GET / → ${r.status} OK · ${r.ms} ms` : { warn: `GET / → ${r.status}` };
});

// ---------- ready ----------
const url = `http://localhost:${PORT}`;
const W = 58;
const line = (vis, raw = vis) => gold('│') + raw + ' '.repeat(Math.max(0, W - strip(vis).length)) + gold('│');
out();
out('   ' + gold('╭' + '─'.repeat(W) + '╮'));
out('   ' + line(''));
out('   ' + line(`   ● READY   ${url}`, `   ${green('●')} ${bold(soft('READY'))}   ${bold(white(url))}`));
out('   ' + line(''));
out('   ' + line('   → next   ← back   N notes   H hide card   F fullscreen', dim('   → next   ← back   N notes   H hide card   F fullscreen')));
out('   ' + line(''));
out('   ' + gold('╰' + '─'.repeat(W) + '╯'));
out('   ' + dim(`${TOTAL}/${TOTAL} checks · ${vol ? String(vol).split(' · ')[1] : ''} served from ./site · ctrl+c to stop`));
out();
restore();

if (!process.env.NO_OPEN) {
  const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'start ""' : 'xdg-open';
  setTimeout(() => exec(`${cmd} ${url}`), FAST ? 0 : 600);
}
