'use strict';
const S = window.Snow, $ = id => document.getElementById(id), P = 720, R = 200, END = R * .93, cv = $('cv'), g = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)');
let f = null, plan = null, past = [], shelf = [], seed = Date.now() % 99991, running = true, viewing = null, frame = 0, owed = 0, last = 0;
const toHumid = v => .3 + .5 * v / 100, toFeed = v => 10 ** (-4 + 2.1 * v / 100), fromHumid = h => (h - .3) / .5 * 100, fromFeed = q => (Math.log10(q) + 4) / 2.1 * 100;

/* ---- picture: for each pixel, the three cells around it and their shares, worked out once */
const ZOOM = (R * .98) / (P / 2), I0 = new Int32Array(P * P), I1 = new Int32Array(P * P), I2 = new Int32Array(P * P), W1 = new Float32Array(P * P), W2 = new Float32Array(P * P), H = new Float32Array(P * P), img = g.createImageData(P, P), base = new Uint8ClampedArray(P * P * 4);
{ const N = 2 * R + 3, mid = (R + 1) * N + R + 1; for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) { const i = y * P + x, X = (x + .5 - P / 2) * ZOOM, Y = (y + .5 - P / 2) * ZOOM / .8660254, B = Y, A = X - Y / 2, a = Math.floor(A), b = Math.floor(B), u = A - a, v = B - b, q = Math.max(Math.abs(a), Math.abs(b), Math.abs(a + b)) < R - 2 ? mid + b * N + a : 0; if (q) { if (u + v < 1) { I0[i] = q; I1[i] = q + 1; I2[i] = q + N; W1[i] = u; W2[i] = v; } else { I0[i] = q + N + 1; I1[i] = q + N; I2[i] = q + 1; W1[i] = 1 - u; W2[i] = 1 - v; } }
  const d = Math.hypot(x - P * .42, y - P * .36) / P, k = Math.max(0, 1 - d * 1.15); base[i * 4] = 9 + 20 * k; base[i * 4 + 1] = 19 + 36 * k; base[i * 4 + 2] = 34 + 56 * k; base[i * 4 + 3] = 255; } }
let hgt = new Float32Array((2 * R + 3) ** 2);
function paint() {
  const D = img.data; D.set(base); const lim = Math.ceil((f.reach + 3) / ZOOM), a = Math.max(1, P / 2 - lim), z = Math.min(P - 1, P / 2 + lim), { s, ice, cells } = f;
  for (let k = 0; k < cells.length; k++) { const i = cells[k]; hgt[i] = ice[i] ? .5 + .22 * Math.log1p(5 * (s[i] - 1)) : 0; }
  for (let y = a - 1; y <= z; y++) for (let x = a - 1; x <= z; x++) { const i = y * P + x, q = I0[i]; H[i] = q ? hgt[q] * (1 - W1[i] - W2[i]) + hgt[I1[i]] * W1[i] + hgt[I2[i]] * W2[i] : 0; }
  for (let y = a; y < z; y++) for (let x = a; x < z; x++) { const i = y * P + x, h = H[i]; if (h < .1) continue; const dx = H[i + 1] - H[i - 1], dy = H[i + P] - H[i - P], lit = -(dx + dy * 1.25) * 1.15, c = Math.min(1, (h - .1) / .22), o = i * 4, thick = Math.max(0, Math.min(1, (h - .45) / .7)), body = 108 + 112 * thick, l = body + lit * 150, al = c * (.6 + .36 * thick); D[o] += (l * .9 + 4 - D[o]) * al; D[o + 1] += (l + 12 - D[o + 1]) * al; D[o + 2] += (l + 34 - D[o + 2]) * al; }
  g.putImageData(img, 0, 0);
}
/* ---- the crystal's weather, drawn under its right arm: centre on the left, tip on the right */
function chart(list) {
  const c = $('past'), d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (!w) return; c.width = w * d; c.height = h * d; const q = c.getContext('2d'), x = r => w / 2 + r / R / .98 * w / 2, y = v => h - 24 - v / 100 * (h - 34); q.scale(d, d);
  const dim = getComputedStyle(document.querySelector('header p')).color, line = getComputedStyle($('shelf')).borderColor; q.strokeStyle = line; q.beginPath(); q.moveTo(w / 2, h - 23.5); q.lineTo(x(END), h - 23.5); q.stroke(); q.font = '15px Mulish,sans-serif'; q.fillStyle = dim; q.fillText('centre', w / 2, h - 6); q.textAlign = 'right'; q.fillText('tip', x(END), h - 6);
  q.textAlign = 'right'; for (const [k, name, id] of [[1, 'Air: dry to damp', 'humid'], [2, 'Edges: fine to broad', 'feed']]) { const color = getComputedStyle($(id)).accentColor; q.strokeStyle = q.fillStyle = color; q.lineWidth = 2.5; q.lineJoin = 'round'; q.fillText(name, w / 2 - 16, k * 24 + 2); q.beginPath(); list.forEach((p, i) => { i ? q.lineTo(x(p[0]), y(p[k])) : q.moveTo(x(p[0]), y(p[k])); }); q.stroke(); }
}
/* ---- growing */
function fresh() { viewing = null; seed++; plan = S.wind(S.rng(seed)); if ($('wind').checked) { $('humid').value = fromHumid(plan[0].humid); $('feed').value = fromFeed(plan[0].feed); } f = new S.Flake(R, toHumid(+$('humid').value), toFeed(+$('feed').value)); past = [[0, +$('humid').value, +$('feed').value]]; owed = 0; paint(); run(true); marks(); $('say').textContent = $('wind').checked ? 'The wind is steering. Move a slider to take over.' : 'You are steering. Move the sliders as it grows.'; }
function steer() {                                      // the wind moves the sliders towards each stage in turn
  if (!$('wind').checked) return; const t = f.reach / END, q = plan.find(z => t <= z.to) || plan[plan.length - 1], go = (id, v) => { const e = $(id), d = v - e.value, m = 7; if (Math.abs(d) > .5) e.value = +e.value + Math.max(-m, Math.min(m, d)); }; go('humid', fromHumid(q.humid)); go('feed', fromFeed(q.feed));
}
const soon = () => still.matches ? setTimeout(() => tick(performance.now()), 8) : requestAnimationFrame(tick);
function run(on) { running = on; $('hold').textContent = on ? 'Pause' : 'Carry on'; $('hold').hidden = !f || f.full; cancelAnimationFrame(frame); clearTimeout(frame); if (on) { last = performance.now(); frame = soon(); } }
const pushPast = () => { const p = [f.reach, +$('humid').value, +$('feed').value], q = past[past.length - 1]; if (q[0] === p[0]) past[past.length - 1] = p; else past.push(p); };
function tick(t) {
  if (!running || !f) return; const dt = Math.min(100, t - last); last = t; owed = still.matches ? 24 : Math.min(6, owed + dt * .0125); const t0 = performance.now(), was = f.reach;   // about 12 cells further out each second
  while (owed >= 1 && !f.full && performance.now() - t0 < 26) { const r = f.reach; f.step(); if (f.reach > r) { owed--; steer(); f.air(toHumid(+$('humid').value), toFeed(+$('feed').value)); pushPast(); } }
  // with reduced motion the crystal appears in about eight still stages instead of growing smoothly
  if (f.reach > was && (!still.matches || Math.floor(f.reach / 24) > Math.floor(was / 24))) { paint(); chart(past); } if (f.full) return finish(); frame = soon();
}
function finish() {
  running = false; paint(); chart(past); $('hold').hidden = true; const c = document.createElement('canvas'); c.width = c.height = P; c.getContext('2d').drawImage(cv, 0, 0); shelf.unshift({ c, past }); if (shelf.length > 12) shelf.pop(); viewing = shelf[0]; marks(); $('say').textContent = 'Landed. Read it from the middle outwards: each change of air left its mark on all six arms.';
}
function marks() { $('kept').hidden = !shelf.length; $('shelf').innerHTML = ''; shelf.forEach((s, i) => { const b = document.createElement('button'), c = document.createElement('canvas'); c.width = c.height = 180; c.getContext('2d').drawImage(s.c, 0, 0, 180, 180); b.append(c); b.setAttribute('aria-label', `Snowflake ${shelf.length - i}`); b.setAttribute('aria-pressed', viewing === s); b.onclick = () => { if (f && !f.full) run(false); viewing = s; g.drawImage(s.c, 0, 0); chart(s.past); for (const e of $('shelf').children) e.setAttribute('aria-pressed', e === b); }; $('shelf').append(b); }); }
$('new').onclick = fresh;
$('hold').onclick = () => { if (!running) { viewing = null; paint(); chart(past); marks(); } run(!running); };
for (const id of ['humid', 'feed']) $(id).oninput = () => { if ($('wind').checked) { $('wind').checked = false; $('say').textContent = 'You are steering now.'; } if (f && !f.full) f.air(toHumid(+$('humid').value), toFeed(+$('feed').value)); };
$('wind').onchange = () => { if (f && !f.full) $('say').textContent = $('wind').checked ? 'The wind is steering.' : 'You are steering now.'; };
const again = () => chart(viewing ? viewing.past : past); new ResizeObserver(again).observe($('past')); new MutationObserver(again).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', again); document.fonts?.ready.then(again);
fresh();
