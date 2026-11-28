// Browser verification for Gobble Run: serves game/, drives headless Chrome over CDP
// (Node's built-in WebSocket, no puppeteer), captures the 4 shots from shots.json,
// plays the real game with dispatched keys, and records console errors + network hosts.
import { spawn, execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const ENTRY = '/home/hatch/workspace/money-task/makefun/turkey-game-entry';
const SHOTS = JSON.parse(readFileSync(`${ENTRY}/shots.json`, 'utf8'));
const OUT = `${ENTRY}/screenshots`;
mkdirSync(OUT, { recursive: true });

const server = spawn('node', ['serve.ts', '--port', '8080'], { cwd: ENTRY, stdio: 'ignore' });
await sleep(1500);
writeFileSync('/tmp/redirect.html',
  `<!doctype html><meta charset="utf-8"><script>location.replace("http://localhost:8080/${SHOTS[0].query}");</script>\n`);

const chrome = spawn('/opt/meta-chromium/chrome', [
  '--headless=new', '--remote-debugging-port=9222', '--window-size=1280,720',
  '--no-sandbox', '--disable-gpu', '--user-data-dir=/tmp/chrome-turkey',
  '--mute-audio', '--allow-file-access-from-files',
  '--hatch-webgl-allowed-domains-file=/tmp/webgl-policy.txt',
  '--hatch-webgl-allowed-domains-sha256=c5c85869591ff8b3491450f49cfd62912c6dd41e5cecada4e831191d3185035e',
  // Startup URL is a file:// redirect page: Chrome 157's Local Network Access
  // checks block about:blank (public) -> localhost (private) navigations, but a
  // file:// (local) initiator may reach localhost, and localhost -> localhost
  // navigations are allowed after that.
  'file:///tmp/redirect.html',
], { stdio: 'ignore' });
await sleep(4000);
process.on('uncaughtException', (err) => {
  console.error('FAILED:', err.message);
  try { chrome.kill('SIGKILL'); } catch { /* already gone */ }
  try { server.kill('SIGKILL'); } catch { /* already gone */ }
  process.exit(1);
});

const targets = await (await fetch('http://127.0.0.1:9222/json')).json();
const page = targets.find((t) => t.type === 'page');
if (!page) throw new Error('no page target');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });

let nextId = 1;
const pending = new Map();
const consoleErrors = [];
const networkUrls = new Set();
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(JSON.stringify(msg.error)));
    else resolve(msg.result);
  } else if (msg.method === 'Runtime.exceptionThrown') {
    consoleErrors.push(`EXCEPTION: ${JSON.stringify(msg.params.exceptionDetails).slice(0, 500)}`);
  } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    consoleErrors.push(`CONSOLE ERROR: ${msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`);
  } else if (msg.method === 'Network.requestWillBeSent') {
    networkUrls.add(msg.params.request.url);
  }
};
function send(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function waitFor(fn, timeoutMs, label) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await fn()) return true;
    await sleep(200);
  }
  throw new Error(`timeout waiting for ${label}`);
}
async function evalJs(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true });
  return r.result?.value;
}

await send('Page.enable');
await send('Runtime.enable');
await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

async function navigate(url) {
  // Page.navigate via CDP counts as initiated by a public page and Chrome 157's
  // Local Network Access checks block it; navigating from inside the page
  // (private -> private) is allowed.
  await evalJs(`location.href = ${JSON.stringify(url)}`);
}

// 1. The four staged shots. Every shot is reached by an in-page navigation, even
// the first: the startup page's first paint can race the screenshot, while a
// reload through location.href always paints before __shotReady.
for (let i = 0; i < SHOTS.length; i += 1) {
  const shot = SHOTS[i];
  await navigate(`http://localhost:8080/${shot.query}`);
  await waitFor(() => evalJs('window.__shotReady === true'), 15000, shot.name);
  await sleep(300);
  const shotRes = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${OUT}/${shot.name}`, Buffer.from(shotRes.data, 'base64'));
  console.log(`shot ${shot.name} captured`);
}

// 2. Real interactive play: load the game, press Space to start, jump a few times.
await navigate('http://localhost:8080/');
await sleep(1500);
async function key(type, code, keyName, keyCode) {
  await send('Input.dispatchKeyEvent', {
    type, code, key: keyName, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode,
  });
}
await key('keyDown', 'Space', ' ', 32);
await key('keyUp', 'Space', ' ', 32);
await sleep(1000);
for (let i = 0; i < 6; i += 1) {
  await key('keyDown', 'Space', ' ', 32);
  await key('keyUp', 'Space', ' ', 32);
  await sleep(1200);
}
// Slide once too.
await key('keyDown', 'ArrowDown', 'ArrowDown', 40);
await sleep(400);
await key('keyUp', 'ArrowDown', 'ArrowDown', 40);
await sleep(2000);
const playShot = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync('/tmp/live-play.png', Buffer.from(playShot.data, 'base64'));
console.log('live play captured to /tmp/live-play.png (kept out of screenshots/ so the dossier stays at 4)');

console.log('CONSOLE ERRORS:', consoleErrors.length ? consoleErrors : 'none');
console.log('NETWORK URLS:', [...networkUrls]);
console.log('localStorage best:', await evalJs('localStorage.getItem("gobble-run.best")'));

ws.close();
chrome.kill('SIGKILL');
server.kill('SIGKILL');
