// Headless Chrome screenshots of slides, for checking changes without clicking through by hand.
//   node scripts/shoot.mjs http://localhost:8650/ _temp/shots 5,6,7 15000 tag
// Saves <outDir>/slide<N>-<tag>.jpg and prints console errors. Options (env):
//   W, H      viewport size in CSS px (default 1600x900)    DPR    pixel ratio (2 = retina)
//   WRAP=ms   after the shot, press → and save 6 frames of the transition, ms apart (wrap<N>-<k>.jpg)
// Uses software WebGL, so it is slow: give close-up slides 15-25 s.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const [base, out, list, waitMs = '9000', style = 'a'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new', '--remote-debugging-port=9333', `--user-data-dir=${out}/profile`, `--window-size=${process.env.W || 1600},${process.env.H || 900}`,
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-first-run', 'about:blank',
], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ver;
for (let i = 0; i < 40; i++) { try { ver = await (await fetch('http://127.0.0.1:9333/json/list')).json(); break; } catch { await sleep(250); } }
const page = ver.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pending = new Map(); const logs = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result || m.error); pending.delete(m.id); }
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) logs.push(`${m.params.type}: ${m.params.args.map((a) => a.value ?? a.description).join(' ')}`);
  if (m.method === 'Runtime.exceptionThrown') logs.push('EXC: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: Number(process.env.W || 1600), height: Number(process.env.H || 900), deviceScaleFactor: Number(process.env.DPR || 1), mobile: false });
for (const n of list.split(',')) {
  await send('Page.navigate', { url: 'about:blank' });
  await sleep(300);
  await send('Runtime.evaluate', { expression: `localStorage.setItem('qibla-style','${style}')` });
  await send('Page.navigate', { url: `${base}#${n}` });
  await sleep(+waitMs);
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 70 });
  fs.writeFileSync(`${out}/slide${n}-${style}.jpg`, Buffer.from(shot.data, 'base64'));
  if (process.env.WRAP) {   // press → and film the transition
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
    for (let f = 0; f < 6; f++) {
      await sleep(+process.env.WRAP);
      const s2 = await send('Page.captureScreenshot', { format: 'jpeg', quality: 50 });
      fs.writeFileSync(`${out}/wrap${n}-${f}.jpg`, Buffer.from(s2.data, 'base64'));
    }
  }
  console.log(`slide ${n} saved`);
}
console.log(logs.length ? logs.join('\n') : 'no console errors');
ws.close(); chrome.kill();
process.exit(0);
