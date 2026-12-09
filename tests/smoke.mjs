// Headless-Chrome smoke test for Sonargaon BD.
// Drives the Playwright-cached headless_shell over CDP with Node's built-in
// WebSocket (no npm deps). Run from the project root:
//   node tests/smoke.mjs [1280|390]
// Exits 0 only if all pass.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = path.join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1187/chrome-linux/headless_shell');
const PORT = 9262;
const WIDTH = parseInt(process.argv[2] || '1280', 10);
const HEIGHT = WIDTH <= 480 ? 844 : 800;
const URL = 'file://' + path.join(ROOT, 'index.html');

let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log('  PASS ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra ? ' :: ' + extra : '')); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(fn, timeout = 15000, label = 'condition') {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try { if (await fn()) return true; } catch { /* retry */ }
    await sleep(150);
  }
  throw new Error('timeout waiting for ' + label);
}

let chrome = null, ws = null;
const promptAnswer = 'DELETE';
try {
  chrome = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu',
    `--remote-debugging-port=${PORT}`, '--no-first-run', 'about:blank',
  ], { stdio: 'ignore' });
  await sleep(1500);
  let targets = null;
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      targets = await res.json();
      if (targets && targets.length) break;
    } catch { /* retry */ }
    await sleep(250);
  }
  if (!targets) throw new Error('DevTools endpoint never came up');

  const pageTarget = targets.find((t) => t.type === 'page');
  ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

  let id = 0;
  const pending = new Map();
  const consoleErrors = [];
  const failedReqs = [];
  const netReqs = [];
  const send = (method, params = {}) => new Promise((resolve) => {
    const mid = ++id;
    pending.set(mid, resolve);
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    if (msg.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description || ''));
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      consoleErrors.push(msg.params.args.map((a) => a.value || a.description || '').join(' '));
    }
    if (msg.method === 'Network.loadingFailed') {
      failedReqs.push(msg.params.errorText);
    }
    if (msg.method === 'Network.requestWillBeSent') {
      const u = msg.params.request.url || '';
      if (u.startsWith('http://') || u.startsWith('https://')) netReqs.push(u);
    }
    if (msg.method === 'Page.javascriptDialogOpening') {
      send('Page.handleJavaScriptDialog', { accept: true, promptText: promptAnswer });
    }
  };
  const evalJs = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result?.exceptionDetails) throw new Error('page JS error: ' + JSON.stringify(r.result.exceptionDetails));
    return r.result?.result?.value;
  };

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: WIDTH <= 480 });
  await send('Page.navigate', { url: URL });
  await waitFor(async () => (await evalJs('document.readyState')) === 'complete', 15000, 'page load');
  await sleep(600);
  await evalJs('localStorage.clear()');
  await send('Page.navigate', { url: URL });
  await waitFor(async () => (await evalJs('document.readyState')) === 'complete', 15000, 'reload');
  await sleep(600);

  const tab = async (name) => {
    await evalJs(`document.getElementById("tabbtn-${name}").click()`);
    await sleep(400);
  };
  const setVal = async (id, value) => {
    await evalJs(`(() => { const el = document.getElementById("${id}"); el.value = ${JSON.stringify(value)}; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); })()`);
    await sleep(150);
  };
  const click = async (id) => { await evalJs(`document.getElementById("${id}").click()`); await sleep(400); };
  const text = async (id) => await evalJs(`document.getElementById("${id}").textContent`);

  console.log(`smoke @ ${WIDTH}x${HEIGHT}: ${URL}`);
  check('page title mentions Twenty-Nine', (await evalJs('document.title')).includes('Twenty-Nine'));
  check('h1 is Twenty-Nine', (await evalJs('document.querySelector("h1").textContent')).includes('Twenty-Nine'));
  check('3 tab buttons (Scorekeeper / Point Counter / Rules)',
    (await evalJs('[...document.querySelectorAll(".tab-btn")].map(b=>b.textContent).join("|")')).includes('Rules'));
  check('scoreboard starts Team A +0 vs Team B +0, target 6',
    (await text('scoreA')) === '+0' && (await text('scoreB')) === '+0'
    && (await text('targetLine')).includes('6'));
  check('no console errors on load', consoleErrors.length === 0, consoleErrors.join(' | '));
  check('no failed requests on load', failedReqs.length === 0, failedReqs.join(' | '));
  check('zero network requests on load', netReqs.length === 0, netReqs.join(' | '));

  // ---- Settings: rename teams ----
  await setVal('teamNameA', 'North');
  await setVal('teamNameB', 'South');
  await click('saveSettings');
  check('renaming teams updates scoreboard + saved message',
    (await text('nameA')) === 'North' && (await text('nameB')) === 'South'
    && (await text('settingsMsg')).includes('saved'));

  // ---- Scorekeeper: hand 1 (North calls 18, takes 20 -> made, +1) ----
  await setVal('bidderSel', '0');
  await setVal('callInput', '18');
  await setVal('bidderPts', '20');
  await click('addHandBtn');
  check('hand 1 recorded: score +1 : +0, 1 row, Made',
    (await text('scoreA')) === '+1' && (await text('scoreB')) === '+0'
    && (await evalJs('document.querySelectorAll("#handsBody tr").length')) === 1
    && (await text('handsBody')).includes('Made'));

  // ---- Validation: call below minimum rejected ----
  await setVal('callInput', '15');
  await setVal('bidderPts', '20');
  await click('addHandBtn');
  check('call 15 rejected with error, still 1 row',
    (await evalJs('document.querySelectorAll("#handsBody tr").length')) === 1
    && (await text('handMsg')).includes('16'));
  await setVal('callInput', '18');

  // ---- Validation: points above deck total rejected ----
  await setVal('bidderPts', '29');
  await click('addHandBtn');
  check('29 points rejected with error, still 1 row',
    (await evalJs('document.querySelectorAll("#handsBody tr").length')) === 1
    && (await text('handMsg')).includes('28'));
  await setVal('bidderPts', '20');

  // ---- Hand 2 (South calls 20, Double, takes 19 -> missed, -2) ----
  await setVal('bidderSel', '1');
  await setVal('callInput', '20');
  await evalJs('document.querySelector(\'input[name="stake"][value="2"]\').click()');
  await sleep(200);
  await setVal('bidderPts', '19');
  await click('addHandBtn');
  check('hand 2: Double missed -> score +1 : -2, 2 rows',
    (await text('scoreA')) === '+1' && (await text('scoreB')) === '-2'
    && (await evalJs('document.querySelectorAll("#handsBody tr").length')) === 2
    && (await text('handsBody')).includes('Missed'));

  // ---- Hand 3 (North calls 20, caller Pair -> target 16, takes 17 -> made) ----
  await setVal('bidderSel', '0');
  await setVal('callInput', '20');
  await evalJs('document.querySelector(\'input[name="stake"][value="1"]\').click()');
  await sleep(200);
  await setVal('pairSel', 'caller');
  await setVal('bidderPts', '17');
  await click('addHandBtn');
  check('hand 3: caller Pair lowers target 20->16, 17 pts made -> +2 : -2',
    (await text('scoreA')) === '+2' && (await text('scoreB')) === '-2'
    && (await evalJs('document.querySelectorAll("#handsBody tr").length')) === 3);
  check('stats: 3 hands, 2 made, 1 missed, doubles 1/0/0',
    (await text('statHands')) === '3'
    && (await text('statMade')).startsWith('2')
    && (await text('statMissed')).startsWith('1')
    && (await text('statStakes')) === '1 / 0 / 0');
  check('settings locked while hands exist',
    (await evalJs('document.getElementById("teamNameA").disabled')) === true
    && (await evalJs('document.getElementById("settingsLockedNote").hidden')) === false);

  // ---- Undo ----
  await click('undoBtn');
  check('undo removes hand 3: score +1 : -2, 2 rows',
    (await text('scoreA')) === '+1' && (await text('scoreB')) === '-2'
    && (await evalJs('document.querySelectorAll("#handsBody tr").length')) === 2);

  // ---- Persistence across reload ----
  await send('Page.navigate', { url: URL });
  await waitFor(async () => (await evalJs('document.readyState')) === 'complete', 15000, 'reload 2');
  await sleep(600);
  check('hands + scores survive reload',
    (await evalJs('document.querySelectorAll("#handsBody tr").length')) === 2
    && (await text('scoreA')) === '+1' && (await text('scoreB')) === '-2'
    && (await text('nameA')) === 'North');

  // ---- Winner: 5 more made hands for North -> +6, banner, add disabled ----
  for (let i = 0; i < 5; i++) {
    await setVal('bidderSel', '0');
    await setVal('callInput', '16');
    await setVal('pairSel', 'none');
    await setVal('bidderPts', '16');
    await click('addHandBtn');
  }
  check('North reaches +6: winner banner shown, Add disabled',
    (await text('scoreA')) === '+6'
    && (await evalJs('document.getElementById("winnerBanner").hidden')) === false
    && (await text('winnerBanner')).includes('North')
    && (await evalJs('document.getElementById("addHandBtn").disabled')) === true);

  // ---- New match ----
  await click('newMatchBtn');
  check('new match asks for confirmation', (await evalJs('document.getElementById("confirmBox").hidden')) === false);
  await click('confirmYes');
  check('new match resets scores + hands, settings unlocked',
    (await text('scoreA')) === '+0' && (await text('scoreB')) === '+0'
    && (await evalJs('document.querySelectorAll("#handsBody tr").length')) === 0
    && (await evalJs('document.getElementById("teamNameA").disabled')) === false);

  // ---- Point counter ----
  await tab('counter');
  check('counter grid has 32 card buttons',
    (await evalJs('document.querySelectorAll("#counterGrid .card-btn").length')) === 32);
  await evalJs('document.querySelector(\'[data-card="S-J"]\').click()');
  await evalJs('document.querySelector(\'[data-card="H-9"]\').click()');
  await evalJs('document.querySelector(\'[data-card="D-A"]\').click()');
  await evalJs('document.querySelector(\'[data-card="C-10"]\').click()');
  await sleep(400);
  check('J+9+A+10 selected = 7 points, 21 left',
    (await text('counterSummary')).includes('7')
    && (await text('counterRemaining')).includes('21'));
  await click('clearCounterBtn');
  check('clear resets counter to 0 points',
    (await text('counterSummary')).includes('0'));

  // ---- Bid helper ----
  await setVal('helperCall', '18');
  check('bid helper call 18: need 18 of 28, opponents need 11',
    (await text('helperOut')).includes('18') && (await text('helperOut')).includes('11'));
  await setVal('helperCall', '20');
  await setVal('helperPair', 'caller');
  check('bid helper call 20 + caller Pair: target 16, opponents need 13',
    (await text('helperOut')).includes('16') && (await text('helperOut')).includes('13'));

  // ---- Rules ----
  await tab('rules');
  const rulesText = await evalJs('document.getElementById("rulesWrap").textContent');
  check('rules has 7 sections + points table + Pair table + glossary',
    (await evalJs('document.querySelectorAll("#rulesWrap h3").length')) === 10
    && (await evalJs('document.querySelectorAll("#rulesWrap table").length')) === 3
    && rulesText.includes('Ditto') && rulesText.includes('Show Trump')
    && rulesText.includes('Single hand') && rulesText.includes('16 + 13 = 29'));
  check('glossary has 21 rows incl. Trump / Pair',
    (await evalJs('document.querySelectorAll("#rulesWrap table")[2].querySelectorAll("tbody tr").length')) === 21);

  // ---- Import: valid file, then invalid file ----
  await tab('score');
  await evalJs(`(() => {
    const state = { lang: 'en', teams: ['Red', 'Blue'], target: 6, lastTrick: false, minBid: 16, scores: [0, 0], hands: [], counter: [] };
    const hands = [
      { bidder: 0, call: 18, pair: 'none', stake: 1, single: false, singleWon: false, bidderPts: 20 },
      { bidder: 1, call: 17, pair: 'none', stake: 1, single: false, singleWon: false, bidderPts: 10 }
    ];
    const f = new File([JSON.stringify({ app: 'twenty-nine-bd', version: 1, state: { ...state, hands } })], 'x.json', { type: 'application/json' });
    const dt = new DataTransfer(); dt.items.add(f);
    const input = document.getElementById('importFile'); input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await sleep(600);
  check('valid import: Red +1, Blue -1, 2 rows',
    (await text('scoreA')) === '+1' && (await text('scoreB')) === '-1'
    && (await evalJs('document.querySelectorAll("#handsBody tr").length')) === 2
    && (await text('nameA')) === 'Red');
  await evalJs(`(() => {
    const f = new File([JSON.stringify({ app: 'something-else', state: {} })], 'bad.json', { type: 'application/json' });
    const dt = new DataTransfer(); dt.items.add(f);
    const input = document.getElementById('importFile'); input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await sleep(600);
  check('invalid import rejected, data intact',
    (await text('dataMsg')).includes('not a valid')
    && (await evalJs('document.querySelectorAll("#handsBody tr").length')) === 2);

  // ---- Erase with typed DELETE ----
  await click('eraseBtn');
  check('erase box appears', (await evalJs('document.getElementById("eraseBox").hidden')) === false);
  await setVal('eraseInput', 'DELETE');
  await click('eraseConfirm');
  check('erase clears storage + resets to defaults',
    (await evalJs('localStorage.getItem("twentynine-bd-v1")')) === null
    && (await text('scoreA')) === '+0'
    && (await text('nameA')) === 'Team A');

  // ---- Bangla toggle ----
  await click('langBtn');
  await sleep(500);
  check('BN toggle: Bengali h1 + Bengali digits in score',
    (await evalJs('document.querySelector("h1").textContent')).includes('টুয়েন্টি')
    && /[০-৯]/.test(await text('scoreA'))
    && (await evalJs('document.getElementById("langBtn").textContent')) === 'English');
  await tab('rules');
  check('BN rules show ডাকদার glossary + Bengali section titles',
    (await evalJs('document.getElementById("rulesWrap").textContent')).includes('ডাকদার'));
  await click('langBtn');
  await sleep(500);
  check('toggle back to English',
    (await evalJs('document.querySelector("h1").textContent')).includes('Twenty-Nine'));

  // ---- Layout ----
  check('no horizontal overflow', (await evalJs('document.documentElement.scrollWidth <= window.innerWidth')) === true,
    'scrollWidth=' + (await evalJs('document.documentElement.scrollWidth')) + ' innerWidth=' + WIDTH);
  check('no console errors at end', consoleErrors.length === 0, consoleErrors.join(' | '));
  check('no failed requests at end', failedReqs.length === 0, failedReqs.join(' | '));
  check('zero network requests at end', netReqs.length === 0, netReqs.join(' | '));
} catch (err) {
  console.error('SMOKE ERROR:', err.message);
  fail++;
} finally {
  try { if (ws) ws.close(); } catch { /* ignore */ }
  try { if (chrome) chrome.kill(); } catch { /* ignore */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
