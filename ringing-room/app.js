'use strict';
const R = window.Ring, $ = id => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)');
let m, all = false, bell = 3, mine = false, dt = .3, rows = [], calls = new Map(), lead = 1, pre = 1;   // pre: rows of rounds rung before the method starts, less one
let ctx = null, out = null, sounds = [], bank = '', playing = false, t0 = 0, b0 = 0, pos = 0, next = 0, queue = [], strikes = [], hit = new Map(), timer = 0, frame = 0;

/* ---- what is being rung */
const n = () => m.n, total = () => rows.length, beatOf = (r, p) => R.beat(r, p, n()), rowAt = b => { let r = Math.max(0, Math.floor(b / (n() + .5)) - 1); while (r < total() - 1 && beatOf(r + 1, 0) - .5 <= b) r++; return r; };
function load() {
  const x = R.ring(m, all ? m.all : ''); pre = mine ? 3 : 1; lead = x.lead; rows = [...Array.from({ length: pre }, () => R.rounds(m.n)), ...x.rows]; calls = new Map(x.calls.map(c => [c.row + pre, c.call]));
  pos = 0; hit = new Map(); strikes = []; if (bell > m.n) bell = m.n; $('at').max = total() - 1 - pre; $('about').textContent = m.about;
  $('len').innerHTML = `<option value="">Plain course, ${m.course} rows</option>${m.all ? `<option value="all">Every order, ${R.rounds(m.n).reduce((a, b) => a * b)} rows</option>` : ''}`; $('len').value = all ? 'all' : '';
  $('bells').innerHTML = R.rounds(m.n).map(b => `<button data-b="${b}" aria-pressed="${b === bell}">${b}</button>`).join(''); document.body.classList.toggle('mine', mine); words(); draw();
}
function words() {
  const r = rowAt(pos), k = r - pre; $('at').value = Math.max(0, k); $('at').setAttribute('aria-valuetext', `Row ${Math.max(0, k)}, ${rows[r].join(' ')}`); $('where').textContent = k <= 0 ? `Rounds: ${rows[r].join(' ')}` : `Row ${k} of ${total() - 1 - pre}: ${rows[r].join(' ')}`;
}

/* ---- sound: blows are handed to the audio clock a little ahead of time */
function wake() {
  if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); const c = ctx.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 5; out = ctx.createGain(); out.gain.value = .3; out.connect(c).connect(ctx.destination); } ctx.resume();
  if (bank !== `${n()}`) { bank = `${n()}`; sounds = R.rounds(n()).map(b => { const d = R.toll(b, n()), q = ctx.createBuffer(1, d.length, R.SR); q.copyToChannel(d, 0); return q; }); }
}
function strike(b, t, soft = 1) { const s = ctx.createBufferSource(), g = ctx.createGain(), q = ctx.createStereoPanner ? ctx.createStereoPanner() : null; s.buffer = sounds[b - 1]; g.gain.value = soft; s.connect(g); if (q) { q.pan.value = (b - (n() + 1) / 2) / n() * 1.1; g.connect(q).connect(out); } else g.connect(out); s.start(t); queue.push(s); s.onended = () => { queue = queue.filter(z => z !== s); }; return s; }
const now = () => b0 + (ctx.currentTime - t0) / dt, heard = () => now() - (ctx.outputLatency || ctx.baseLatency || 0) / dt, timeOf = b => t0 + (b - b0) * dt;
function feed() {
  if (!playing) return; const ahead = now() + (document.hidden ? 1.6 : .28) / dt, N = n();
  while (next < total() * N) { const r = Math.floor(next / N), p = next % N, b = beatOf(r, p), who = rows[r][p]; if (b > ahead) break; next++; if (b < now() - .6) continue; if (mine && who === bell) continue; strike(who, Math.max(ctx.currentTime, timeOf(b))); }
  if (mine) for (let r = Math.max(0, rowAt(heard()) - 2); r < total(); r++) { const b = beatOf(r, rows[r].indexOf(bell)); if (b > heard() - 1.6) break; if (b >= first && !hit.has(r)) { hit.set(r, null); say(); } }
  if (heard() > beatOf(total() - 1, N - 1) + 2) stop(true);
}
let first = 0;
function start() { wake(); if (rowAt(pos) >= total() - 1 || mine) { pos = 0; } hit = new Map(); const r = rowAt(pos); pos = beatOf(r, 0) - 1; first = pos; next = r * n(); b0 = pos; t0 = ctx.currentTime + .12; playing = true; $('play').textContent = 'Stop'; $('tell').textContent = mine ? 'Four rounds in order first, to find the beat.' : ''; timer = setInterval(feed, 40); feed(); loop(); }
function stop(end) {
  if (!playing) return; playing = false; clearInterval(timer); cancelAnimationFrame(frame); $('play').textContent = 'Ring'; if (!end) { pos = Math.max(0, heard()); for (const s of queue) try { s.stop(ctx.currentTime + .03); } catch {} } else pos = beatOf(total() - 1, n() - 1) + .4;
  queue = []; if (mine && hit.size) report(end); else if (end) $('tell').textContent = `${total() - 1 - pre} rows, no two the same, and home again.`; words(); draw();
}
function loop() { if (!playing) return; pos = Math.max(first, heard()); words(); draw(); frame = requestAnimationFrame(loop); }

/* ---- the visitor's own bell */
function pull() {
  if (!mine) return; if (!playing) return start(); const h = heard(), a = rowAt(h); let best = null;
  for (let r = Math.max(0, a - 1); r <= Math.min(total() - 1, a + 1); r++) { if (hit.has(r)) continue; const e = h - beatOf(r, rows[r].indexOf(bell)); if (Math.abs(e) < n() * .45 && (!best || Math.abs(e) < Math.abs(best.e))) best = { r, e }; }
  if (!best) return; strike(bell, ctx.currentTime, 1.1); hit.set(best.r, best.e); say(best.e);
}
const good = e => e !== null && Math.abs(e) < .3;
function say(e) { const t = $('tell'); if (e === undefined) { t.textContent = 'Missed one. Listen for your gap.'; return; } const ms = Math.round(Math.abs(e) * dt * 1000); t.textContent = Math.abs(e) < .12 ? 'Right in place.' : `${ms} ms ${e < 0 ? 'early' : 'late'}.`; }
function report(end) {
  const v = [...hit.values()], rung = v.filter(e => e !== null), ms = rung.map(e => e * dt * 1000), mean = ms.reduce((a, b) => a + b, 0) / (ms.length || 1), off = ms.reduce((a, b) => a + Math.abs(b), 0) / (ms.length || 1), ok = rung.filter(good).length;
  $('tell').textContent = !rung.length ? 'You missed every blow. Try the slow pace, and start with bell 1 in Plain Hunt.' : `${end ? 'That’s all. ' : ''}You struck ${ok} of ${v.length} in place${v.length > rung.length ? ` and missed ${v.length - rung.length}` : ''}. On average you were ${Math.round(off)} ms out${Math.abs(mean) > 25 ? `, mostly ${mean < 0 ? 'early' : 'late'}` : ''}.`;
}

/* ---- drawing */
const dark = () => getComputedStyle(document.documentElement).colorScheme === 'dark' || (getComputedStyle(document.documentElement).colorScheme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
const paint = () => dark() ? { ink: '#e6ece9', dim: '#a3b3af', line: '#38504c', red: '#ff7b80', blue: '#8fb9ff', wall: '#13201f', panel: '#1a2a29', rope: '#c9b993', a: '#d8434e', b: '#e9e6dc', c: '#4a7fd0', floor: '#0d1716' } : { ink: '#15211f', dim: '#4c5c59', line: '#b9c6c3', red: '#b01e2c', blue: '#1b4a94', wall: '#e3eae8', panel: '#f6f9f8', rope: '#a08a5b', a: '#c0212f', b: '#fbfaf5', c: '#24529f', floor: '#cfd9d6' };
function fit(cv) { const d = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); } const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return [g, w, h]; }
const ease = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
/* A hand stroke sends the rope up to the ceiling; the back stroke brings it down to the hands again. */
function height(b) {
  const N = n(), W = N * .9; let r = Math.min(total() - 1, rowAt(pos) + 1), s; for (; r >= 0; r--) { s = beatOf(r, rows[r].indexOf(b)); if (pos >= s - W * .75) break; } if (r < 0) return 0;
  const u = (pos - s + W * .75) / W, hand = r % 2 === 0; if (still.matches) return hand ? 1 : 0; return hand ? ease((u - .12) / .88) - .16 * Math.sin(Math.PI * Math.min(1, u / .4)) : 1 - ease(u);
}
const spot = (b, w, h) => { const N = n(), u = N === 1 ? .5 : (b - 1) / (N - 1), pad = Math.max(26, w * .07); return [pad + u * (w - 2 * pad), h * .86 + Math.sin(u * Math.PI) * h * .07]; };
function drawRopes() {
  const [g, w, h] = fit($('ropes')), k = paint(), N = n(), r = rowAt(pos); g.fillStyle = k.floor; g.fillRect(0, h * .8, w, h * .2); g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let b = 1; b <= N; b++) {
    const [x, y] = spot(b, w, h), L = h * .2, wide = Math.max(6, Math.min(11, w / N * .13)), low = h * .5, top = h * .03, yy = low + (top - low) * height(b), s = beatOf(r, rows[r].indexOf(b)), rung = playing || pos > 0 ? pos - s : -1, near = rung >= 0 && rung < 1.6 ? 1 - rung / 1.6 : 0;
    g.strokeStyle = k.rope; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, yy + L); const end = Math.min(yy + L + h * .3, y - 26); g.lineTo(x, end); g.stroke();
    g.save(); g.beginPath(); g.roundRect(x - wide, yy, wide * 2, L, wide * .9); g.clip(); g.fillStyle = k.b; g.fillRect(x - wide, yy, wide * 2, L); const st = L / 7.5; for (let i = -1; i < 10; i++) { g.fillStyle = i % 2 ? k.a : k.c; g.beginPath(); const q = yy + i * st; g.moveTo(x - wide, q + wide * .8); g.lineTo(x + wide, q - wide * .8); g.lineTo(x + wide, q - wide * .8 + st * .62); g.lineTo(x - wide, q + wide * .8 + st * .62); g.fill(); } g.restore();
    const me = b === bell; g.beginPath(); g.arc(x, y, 17 + near * 5, 0, 7); g.fillStyle = near ? (b === 1 ? k.red : me ? k.blue : k.ink) : k.wall; g.fill(); g.lineWidth = me || b === 1 ? 3 : 1.5; g.strokeStyle = me ? k.blue : b === 1 ? k.red : k.dim; g.stroke(); g.fillStyle = near ? k.wall : k.ink; g.font = '700 17px Cabin,sans-serif'; g.fillText(b, x, y + 1);
  }
  if (mine) { const q = rows[Math.min(total() - 1, r + (pos > beatOf(r, rows[r].indexOf(bell)) + .4 ? 1 : 0))], p = q.indexOf(bell); g.fillStyle = k.blue; g.font = '600 16px Cabin,sans-serif'; g.textAlign = 'left'; const cue = p ? `Next: just after ${q[p - 1]}` : 'Next: you lead', cw = g.measureText(cue).width; g.fillStyle = k.blue; g.fillRect(0, 0, cw + 24, 32); g.fillStyle = k.wall; g.fillText(cue, 12, 17); }
}
function drawRows() {
  const [g, w, h] = fit($('rows')), k = paint(), N = n(), H = 24, gap = Math.min(34, (w - 110) / N), x0 = (w - gap * (N - 1)) / 2, r = rowAt(pos), f = still.matches ? r : Math.max(0, Math.min(total() - 1, r + Math.max(-.5, Math.min(1, (pos - beatOf(r, 0)) / (N + .5))) - .5)), Y = i => h * .5 + (i - f) * H, X = p => x0 + p * gap, a = Math.max(0, Math.floor(f - h / H / 2 - 1)), z = Math.min(total() - 1, Math.ceil(f + h / H / 2 + 1));
  g.fillStyle = dark() ? '#24403c' : '#dbe6e3'; g.fillRect(0, Y(r) - H / 2, w, H); g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = a; i <= z; i++) if (i > pre && (i - pre) % lead === 0) { g.strokeStyle = k.line; g.lineWidth = 1; g.beginPath(); g.moveTo(x0 - gap * .6, Y(i) + H / 2); g.lineTo(X(N - 1) + gap * .6, Y(i) + H / 2); g.stroke(); }
  for (const [b, c, t] of [[1, k.red, 2.5], [bell, k.blue, 4]]) { if (b === 1 && bell === 1 && c === k.red) continue; g.strokeStyle = c; g.lineWidth = t; g.lineJoin = 'round'; g.beginPath(); for (let i = a; i <= z; i++) { const x = X(rows[i].indexOf(b)); i === a ? g.moveTo(x, Y(i)) : g.lineTo(x, Y(i)); } g.stroke(); }
  for (let i = a; i <= z; i++) { rows[i].forEach((b, p) => { const on = b === bell || b === 1, done = beatOf(i, p) <= pos; if (on) { g.fillStyle = k.panel; g.beginPath(); g.arc(X(p), Y(i), 9.5, 0, 7); g.fill(); } g.font = `${on ? 700 : 400} 16px Cabin,sans-serif`; g.fillStyle = b === bell ? k.blue : b === 1 ? k.red : done ? k.ink : k.dim; g.fillText(b, X(p), Y(i) + 1);
      if (b === bell && hit.has(i)) { const e = hit.get(i); g.lineWidth = 2; g.strokeStyle = k.blue; if (e === null) { g.beginPath(); g.moveTo(X(p) - 9, Y(i) + 9); g.lineTo(X(p) + 9, Y(i) - 9); g.stroke(); } else { g.beginPath(); g.arc(X(p), Y(i), 10.5, 0, 7); if (good(e)) { g.fillStyle = k.blue; g.fill(); g.fillStyle = k.panel; g.fillText(b, X(p), Y(i) + 1); } else g.stroke(); } } });
    if (calls.has(i)) { g.textAlign = 'left'; g.font = '700 15px Cabin,sans-serif'; g.fillStyle = k.ink; g.fillText(calls.get(i), X(N - 1) + gap * .6, Y(i)); g.textAlign = 'center'; } }
}
function draw() { if (!m) return; drawRopes(); drawRows(); }

/* ---- controls */
$('method').innerHTML = R.METHODS.map(q => `<option value="${q.id}">${q.name}, ${q.n} bells</option>`).join('');
const swap = f => { stop(false); f(); load(); $('tell').textContent = mine ? 'Press Ring. Each time it is your turn, press the space bar, tap the ropes or use the Pull button.' : ''; };
$('method').onchange = e => swap(() => { m = R.METHODS.find(q => q.id === e.target.value); all = false; });
$('len').onchange = e => swap(() => { all = e.target.value === 'all'; });
$('pace').onchange = e => { const v = +e.target.value; if (playing) { const b = now(); for (const s of queue) try { s.stop(ctx.currentTime + .4); } catch {} b0 = b; t0 = ctx.currentTime; } dt = v; };
$('play').onclick = () => playing ? stop(false) : start();
$('at').oninput = e => { stop(false); pos = beatOf(+e.target.value + pre, n() - 1) + .2; hit = new Map(); words(); draw(); };
$('bells').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (mine) return swap(() => { bell = +b.dataset.b; }); bell = +b.dataset.b; for (const q of $('bells').children) q.setAttribute('aria-pressed', q === b); draw(); };
$('mine').onchange = e => swap(() => { mine = e.target.checked; });
$('pull').onpointerdown = e => { e.preventDefault(); pull(); };
$('pull').onclick = e => { if (e.detail === 0) pull(); };
$('ropes').onpointerdown = e => { if (mine) { e.preventDefault(); return pull(); } const q = $('ropes').getBoundingClientRect(); let b = 1, d = 1e9; for (let i = 1; i <= n(); i++) { const v = Math.abs(spot(i, q.width, q.height)[0] - (e.clientX - q.left)); if (v < d) { d = v; b = i; } } $('bells').children[b - 1].click(); };
addEventListener('keydown', e => { if (e.code !== 'Space' || !mine || e.target.closest?.('select')) return; if (!playing && e.target.closest?.('button,input')) return; e.preventDefault(); if (!e.repeat) pull(); });
addEventListener('keyup', e => { if (e.code === 'Space' && mine && playing) e.preventDefault(); });
new ResizeObserver(draw).observe($('ropes')); new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', draw); document.fonts?.ready.then(draw);
function begin(s) { m = R.METHODS.find(q => q.id === s?.m) || R.METHODS.find(q => q.id === 'bobm'); all = !!s?.all && !!m.all; bell = s?.bell || 3; mine = !!s?.mine; $('method').value = m.id; $('mine').checked = mine; load(); }
window.claude?.hot?.snapshot?.(() => ({ m: m.id, all, bell, mine }));
if (window.claude?.hot?.ready) window.claude.hot.ready(begin); else begin(window.claude?.hot?.data);
