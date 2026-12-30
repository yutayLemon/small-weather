/* A hidden browser you can direct from a script. It gives a page a clock that only moves when told to, repeatable chance,
   and a tape recorder for its sound, so every frame is exact. Needs Node 22 and Edge, Chrome or Chromium. No packages */
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), sleep = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', json: 'application/json', mp4: 'video/mp4' };
/* whatever this script starts, it stops, even when interrupted */
const kids = new Set(), mind = c => { kids.add(c); c.once('exit', () => kids.delete(c)); return c; };
process.on('exit', () => { for (const c of kids) c.kill(); }); for (const q of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(q, () => process.exit(130));
function browser() {
  const P = process.env, tries = [P.STAGE_BROWSER, ...[P['ProgramFiles(x86)'], P.ProgramFiles, P.LOCALAPPDATA].filter(Boolean).flatMap(d => [path.join(d, 'Google/Chrome/Application/chrome.exe'), path.join(d, 'Microsoft/Edge/Application/msedge.exe')]), '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge'];
  const f = tries.find(f => f && fs.existsSync(f)); if (!f) throw Error('No Chrome, Edge or Chromium found. Set STAGE_BROWSER to its path'); return f;
}
const serve = () => new Promise(done => { const s = http.createServer((q, r) => { let f = path.normalize(path.join(ROOT, decodeURIComponent(q.url.split('?')[0]))); if (f !== ROOT && !f.startsWith(ROOT + path.sep)) { r.writeHead(403).end(); return; } if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); fs.readFile(f, (e, b) => e ? r.writeHead(404).end() : r.writeHead(200, { 'content-type': TYPES[path.extname(f).slice(1)] || 'application/octet-stream' }).end(b)); }); s.listen(0, '127.0.0.1', () => done(s)); });

/* runs in the page before anything else */
function rig(seed, date, state) {
  /* every project here can save and restore itself through this hook, so a script can read it or start it anywhere */
  let peek = null; window.claude = { hot: { snapshot: f => { peek = f; }, ready: f => f(state || {}) } };
  let now = 0, id = 1, a = seed >>> 0, frames = new Map(), sounds = []; const timers = new Map(), T0 = date, RealDate = Date, began = new WeakMap();
  Math.random = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  performance.now = () => now; window.Date = class extends RealDate { constructor(...q) { q.length ? super(...q) : super(T0 + now); } static now() { return T0 + now; } };
  window.requestAnimationFrame = f => { frames.set(id, f); return id++; }; window.cancelAnimationFrame = i => { frames.delete(i); };
  window.setTimeout = (f, ms = 0, ...q) => { timers.set(id, { f, q, at: now + Math.max(1, +ms || 0) }); return id++; }; window.setInterval = (f, ms = 0, ...q) => { const e = Math.max(4, +ms || 0); timers.set(id, { f, q, at: now + e, every: e }); return id++; }; window.clearTimeout = window.clearInterval = i => { timers.delete(i); };
  const call = (f, ...q) => { try { f(...q); } catch (e) { console.error(e); } };
  /* sound: the page plays into an offline recording whose clock is the pretend one */
  const Off = window.OfflineAudioContext, LONG = 240; let tape = null; if (Off) { const AC = function () { const c = new Off(2, 48000 * LONG, 48000), from = now; Object.defineProperties(c, { currentTime: { get: () => (now - from) / 1000 }, state: { get: () => 'running' }, baseLatency: { get: () => 0 } }); c.resume = c.suspend = c.close = () => Promise.resolve(); tape = c; sounds.push({ c, from }); return c; }; window.AudioContext = window.webkitAudioContext = AC;
    const S = AudioScheduledSourceNode.prototype, start = S.start, B = AudioBufferSourceNode.prototype, bs = B.start; S.start = function (w = 0) { start.call(this, Math.max(w, this.context.currentTime)); }; B.start = function (w = 0, ...q) { bs.call(this, Math.max(w, this.context.currentTime), ...q); };
    const V = Object.getOwnPropertyDescriptor(AudioParam.prototype, 'value'); Object.defineProperty(AudioParam.prototype, 'value', { get: V.get, set(v) { if (tape && tape.currentTime > 0) { try { this.setValueAtTime(v, tape.currentTime); return; } catch {} } V.set.call(this, v); } }); }
  let hand = null; const cursor = () => { if (hand) return hand; hand = document.createElement('div'); hand.setAttribute('aria-hidden', 'true'); hand.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;z-index:2147483647;pointer-events:none;display:none'; hand.innerHTML = '<i style="position:absolute;left:-20px;top:-20px;width:40px;height:40px;border-radius:50%;background:#fff6;border:2px solid #0008;box-sizing:border-box;opacity:0"></i><svg width="26" height="32" viewBox="0 0 26 32" style="position:absolute;left:-2px;top:-2px;filter:drop-shadow(0 2px 3px #0007)"><path d="M2 2v23l6-5.4 4 9.4 4.600-2-4-9.200H21z" fill="#fff" stroke="#111" stroke-width="2" stroke-linejoin="round"/></svg>'; document.documentElement.append(hand); return hand; };
  window.__stage = {
    get now() { return now; }, state: () => peek ? JSON.parse(JSON.stringify(peek())) : null,
    tick(ms) {
      const end = now + ms; for (let guard = 0; guard < 20000; guard++) { let next = null, key; for (const [k, t] of timers) if (t.at <= end && (!next || t.at < next.at)) { next = t; key = k; } if (!next) break; now = Math.max(now, next.at); if (next.every) next.at += next.every; else timers.delete(key); if (typeof next.f === 'function') call(next.f, ...next.q); } now = end;
      const run = frames; frames = new Map(); for (const [k, f] of run) call(f, now);
      for (const q of document.getAnimations()) { if (!began.has(q)) { began.set(q, now); q.pause(); } const t = now - began.get(q), e = q.effect?.getComputedTiming?.().endTime ?? Infinity; if (t >= e && isFinite(e)) q.finish(); else q.currentTime = t; }
    },
    cursor(x, y, press) { const c = cursor(); c.style.display = 'block'; c.style.transform = `translate(${x}px,${y}px)`; const r = c.firstChild; r.style.opacity = press; r.style.transform = `scale(${1.5 - press * .6})`; }, hide() { if (hand) hand.style.display = 'none'; },
    async sound() { /* everything the page played, as 16-bit stereo, in base64 */
      const n = Math.ceil(now * 48), out = new Float32Array(n * 2); let any = false; for (const { c, from } of sounds) { const b = await c.startRendering(), at = Math.round(from * 48); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < d.length && i + at < n; i++) if (d[i]) { out[(i + at) * 2 + ch] += d[i]; any = true; } } } if (!any) return '';
      const p = new Uint8Array(n * 4), v = new DataView(p.buffer); for (let i = 0; i < n * 2; i++) v.setInt16(i * 2, Math.max(-1, Math.min(1, out[i])) * 32767, true); let s = ''; for (let i = 0; i < p.length; i += 32766) s += btoa(String.fromCharCode(...p.subarray(i, i + 32766))); return s; } };
}

class Stage {
  /* page: a folder in this project, or a full address. width and height are the window; scale is pixels per CSS pixel */
  static async open(page, { width = 1280, height = 800, scale = 1.5, seed = 1, date = '2026-12-21T15:00:00', state = null, dark = false, motion = true, args = [] } = {}) {
    const s = new Stage(); Object.assign(s, { width, height, scale, errors: [], mouse: [width / 2, height * .6], press: 0 });
    s.dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stage-')); s.child = mind(spawn(browser(), ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${s.dir}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio', '--force-color-profile=srgb', '--disable-extensions', '--disable-sync', '--disable-background-timer-throttling', ...args, 'about:blank'], { stdio: 'ignore' }));
    try {
      const f = path.join(s.dir, 'DevToolsActivePort'); let port; for (let i = 0; i < 150 && !port; i++) { await sleep(100); try { port = fs.readFileSync(f, 'utf8').split('\n')[0]; } catch {} } if (!port) throw Error('The browser did not start');
      let tab; for (let i = 0; i < 50 && !tab; i++) { tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); if (!tab) await sleep(100); } s.ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((ok, no) => { s.ws.onopen = ok; s.ws.onerror = () => no(Error('Could not reach the browser')); });
      s.wait = new Map(); s.on = {}; s.n = 0; s.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const w = s.wait.get(m.id); s.wait.delete(m.id); m.error ? w.no(Error(`${w.method}: ${m.error.message}`)) : w.ok(m.result); } else s.on[m.method]?.(m.params); }; s.ws.onclose = () => { for (const w of s.wait.values()) w.no(Error('The browser closed')); };
      s.on['Runtime.exceptionThrown'] = p => s.errors.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text); s.on['Runtime.consoleAPICalled'] = p => { if (p.type === 'error') s.errors.push(p.args.map(a => a.description || a.value).join(' ')); };
      await s.send('Page.enable'); await s.send('Runtime.enable'); await s.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false }); await s.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: motion ? 'no-preference' : 'reduce' }, { name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] }); await s.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${rig})(${seed >>> 0},${new Date(date).getTime()},${JSON.stringify(state)})` });
      if (!/^https?:/.test(page)) { s.server = await serve(); page = `http://127.0.0.1:${s.server.address().port}/${page.replace(/^\/|\/$/g, '')}/`; } const loaded = new Promise(r => s.on['Page.loadEventFired'] = r); const nav = await s.send('Page.navigate', { url: page }); if (nav.errorText) throw Error(`Could not open ${page}: ${nav.errorText}`); await loaded; await s.eval('await document.fonts.ready.then(()=>1)'); return s;
    } catch (e) { await s.close(); throw e; }
  }
  send(method, params = {}) { return new Promise((ok, no) => { const id = ++this.n; this.wait.set(id, { ok, no, method }); this.ws.send(JSON.stringify({ id, method, params })); }); }
  /* run code in the page and get its value back; write await in it for promises. The page's own top-level names are in reach */
  async eval(code) { const r = await this.send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true, userGesture: true, replMode: true }); if (r.exceptionDetails) throw Error(`In the page: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}\n  running: ${code.slice(0, 160)}`); return r.result.value; }
  state() { return this.eval('__stage.state()'); }
  tick(ms) { return this.eval(`__stage.tick(${ms})`); }
  async box(sel) { const b = await this.eval(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;const r=e.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height}})()`); if (!b) throw Error(`Nothing on the page matches ${sel}`); return b; }
  /* a selector, {sel, at: [0..1, 0..1]}, or [x, y] in the window */
  async at(t) { if (Array.isArray(t)) return t; const { sel, at = [.5, .5] } = typeof t === 'string' ? { sel: t } : t, b = await this.box(sel); return [b.x + b.w * at[0], b.y + b.h * at[1]]; }
  async point(type, [x, y], down) { this.mouse = [x, y]; await this.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' && !down ? 'none' : 'left', buttons: down ? 1 : 0, clickCount: type === 'mouseMoved' ? 0 : 1 }); }
  async key(key, code = key, n = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Enter: 13, Escape: 27, ' ': 32 }[key] || key.toUpperCase().charCodeAt(0)) { const text = key.length === 1 ? key : key === 'Enter' ? '\r' : undefined; await this.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, text, windowsVirtualKeyCode: n }); await this.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: n }); }
  type(text) { return this.send('Input.insertText', { text }); }
  /* a picture of the window, or of view {x, y, w, h}, w pixels wide as given */
  async shot({ view, out, type = 'jpeg', quality = 94 } = {}) { const v = view || { x: 0, y: 0, w: this.width, h: this.height }, top = await this.eval('[scrollX,scrollY]'); const r = await this.send('Page.captureScreenshot', { format: type, ...(type === 'jpeg' ? { quality } : {}), optimizeForSpeed: true, clip: { x: v.x + top[0], y: v.y + top[1], width: v.w, height: v.h, scale: (out || v.w * this.scale) / (v.w * this.scale) } }); return Buffer.from(r.data, 'base64'); }
  async sound() { const s = await this.eval('await __stage.sound()'); return s ? Buffer.from(s, 'base64') : null; }
  async close() { try { if (this.ws?.readyState === 1) await Promise.race([this.send('Browser.close').catch(() => 0), sleep(2000)]); } catch {} this.ws?.close(); this.server?.close(); this.server?.closeAllConnections?.(); if (this.child && this.child.exitCode === null) { await Promise.race([new Promise(r => this.child.once('exit', r)), sleep(3000)]); if (this.child.exitCode === null) this.child.kill(); } for (let i = 0; i < 10; i++) try { fs.rmSync(this.dir, { recursive: true, force: true }); break; } catch { await sleep(200); } }
}
module.exports = { Stage, ROOT, sleep, mind };
