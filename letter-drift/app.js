const E = window.Script, $ = id => document.getElementById(id), { KEYS, SURFACES, YEARS, STEP } = E;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, NAMES = ['Home school', 'North school', 'South school'], COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
/* what each surface looks like: ground, ink, pen width in letter heights */
const LOOK = {
  stone: { bg: '#c9c3b8', ink: '#4c453c', w: .085, lit: '#f1ede4', cap: 'butt' }, wood: { bg: '#a87244', ink: '#321a0a', w: .07, lit: '#cf9a68', cap: 'butt' }, palm: { bg: '#dcbf80', ink: '#2b2013', w: .048, cap: 'round' },
  wax: { bg: '#2d2a2c', ink: '#ecd3a4', w: .05, cap: 'round' }, skin: { bg: '#f1e3c4', ink: '#3b1a10', w: .13, nib: 1, cap: 'round' }, paper: { bg: '#fbfaf5', ink: '#1d2f66', w: .055, cap: 'round' } };
const TAB = { stone: '#c9c3b8', wood: '#c08a59', palm: '#dcbf80', wax: '#9d9396', skin: '#f1e3c4', paper: '#fbfaf5' };
const WHY = { stone: 'Curves are slow to carve, so letters turn into straight cuts. Lifting the chisel costs nothing.', wood: 'Cuts along the grain hardly show, so level strokes tilt or disappear.', palm: 'Long straight cuts can split the leaf, so everything bows and curls.', wax: 'Short scratches work best, and pushing the point upwards raises crumbs.', skin: 'A broad pen pulls well and pushes badly. Skins are dear, so letters squeeze up.', paper: 'The pen glides any way it likes. Lifting it is what takes time, so strokes run together.' };

let seed = 1, kind = 'roman', start, schools = [], sel = 0, era = 0, year = YEARS, letter = 1, text = 'The quick hand bends every letter', playing = 0, writing = null, nextId = 1;
const fresh = (from, set) => ({ id: nextId++, from, sets: [{ year: from, ...set }], frames: [], log: [] });
const frame = (s, y = year) => s.frames[Math.min(s.frames.length - 1, Math.round(y / STEP))];

/* ---- drawing ---- */
function smooth(s, soft) { if (!soft || s.length < 3) return s; const o = [s[0]]; for (let i = 1; i < s.length - 1; i++) { const a = i > 1 ? [(s[i - 1][0] + s[i][0]) / 2, (s[i - 1][1] + s[i][1]) / 2] : s[0], c = i < s.length - 2 ? [(s[i][0] + s[i + 1][0]) / 2, (s[i][1] + s[i + 1][1]) / 2] : s[s.length - 1]; for (let k = 1; k <= 4; k++) { const t = k / 4, u = 1 - t; o.push([u * u * a[0] + 2 * u * t * s[i][0] + t * t * c[0], u * u * a[1] + 2 * u * t * s[i][1] + t * t * c[1]]); } } return o; }
function ink(g, l, x, y, z, on, pen, col) {
  const L = LOOK[on], soft = !SURFACES[on].straight, w = Math.max(1.3, L.w * z); g.lineCap = L.cap; g.lineJoin = soft ? 'round' : 'miter'; g.miterLimit = 3;
  let last = null;
  for (const s0 of l) {
    let s = smooth(s0, soft);
    if (pen) { if (pen.left <= 0) return; if (last) pen.left -= .25 + Math.hypot(s[0][0] - last[0], s[0][1] - last[1]); const o = [s[0]]; for (let i = 1; i < s.length && pen.left > 0; i++) { pen.left -= Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); o.push(s[i]); } last = s[s.length - 1]; s = o; if (s.length < 2) continue; }
    const path = (dx, dy) => { g.beginPath(); s.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](x + p[0] * z + dx, y + p[1] * z + dy)); };
    if (L.nib) { const a = -.62, nx = Math.cos(a) * w / 2, ny = Math.sin(a) * w / 2; g.fillStyle = g.strokeStyle = col || L.ink; g.lineWidth = Math.max(1, w * .22); g.beginPath();
      for (let i = 1; i < s.length; i++) { const ax = x + s[i - 1][0] * z, ay = y + s[i - 1][1] * z, bx = x + s[i][0] * z, by = y + s[i][1] * z; const turn = (bx - ax) * ny - (by - ay) * nx > 0 ? 1 : -1; g.moveTo(ax - nx * turn, ay - ny * turn); g.lineTo(ax + nx * turn, ay + ny * turn); g.lineTo(bx + nx * turn, by + ny * turn); g.lineTo(bx - nx * turn, by - ny * turn); g.closePath(); } g.fill(); g.stroke(); continue; }
    if (L.lit && !col) { g.strokeStyle = L.lit; g.lineWidth = w; path(w * .22, w * .22); g.stroke(); }
    g.strokeStyle = col || L.ink; g.lineWidth = w; path(0, 0); g.stroke();
  }
}
function ground(g, w, h, on, id) {
  g.fillStyle = LOOK[on].bg; g.fillRect(0, 0, w, h); const R = E.rng(id * 31 + 5);
  if (on === 'stone') for (let i = 0; i < w * h / 160; i++) { g.fillStyle = R() < .5 ? '#ffffff30' : '#00000016'; const r = .6 + R() * 1.6; g.fillRect(R() * w, R() * h, r, r); }
  else if (on === 'wood') { g.strokeStyle = '#6b3f1c55'; g.lineWidth = 1; for (let y = 3; y < h; y += 5 + R() * 9) { const a = R() * 6, k = 1 + R() * 3; g.beginPath(); for (let x = 0; x < w + 24; x += 24) g.lineTo(x, y + Math.sin(x / 170 + a) * k); g.stroke(); } }
  else if (on === 'palm') { g.strokeStyle = '#a5813f3d'; g.lineWidth = 1; for (let y = 2; y < h; y += 4) { g.beginPath(); g.moveTo(0, y + R()); g.lineTo(w, y + R()); g.stroke(); } }
  else if (on === 'wax') { g.strokeStyle = '#7a5334'; g.lineWidth = 14; g.strokeRect(0, 0, w, h); }
  else if (on === 'skin') { for (let i = 0; i < 9; i++) { const x = R() * w, y = R() * h, r = 40 + R() * 140, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, '#c79a5a22'); q.addColorStop(1, '#c79a5a00'); g.fillStyle = q; g.fillRect(0, 0, w, h); } }
  else { g.strokeStyle = '#8fa3c42e'; g.lineWidth = 1; for (let y = 14; y < h; y += 14) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }
}
function canvas(c, w, h) { const d = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } c.style.height = h + 'px'; const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return g; }
const spell = t => t.normalize('NFD').toUpperCase().replace(/[^A-Z ]/g, '').replace(/J/g, 'I').replace(/U/g, 'V').replace(/W/g, 'VV').trim().split(/ +/).filter(Boolean).map(w => [...w].map(c => KEYS.indexOf(c)));
function setText(f, W) { /* the largest size that fits in the fewest lines */
  const words = spell(text), room = W - 56, wide = f.letters.map(l => E.box(l).w), len = w => w.reduce((a, i) => a + wide[i] + .24, -.24);
  for (let z = Math.min(92, W * .13); ; z *= .93) { const lines = [[]]; let x = 0, ok = true; for (const w of words) { const n = len(w) * z; if (n > room) ok = false; if (x && x + n > room) { lines.push([]); x = 0; } lines[lines.length - 1].push([w, x]); x += n + z * .62; } if (z < 15 || ok && lines.length <= (W < 600 ? 4 : 2)) return { z, lines, wide }; }
}
function specimen(s) {
  const c = s.el.canvas, W = c.parentElement.clientWidth, f = frame(s.frames.length ? s : schools[0]), on = E.setAt(s, Math.min(year, YEARS - 1)).on, { z, lines, wide } = setText(f, W), H = Math.round(lines.length * z * 1.72 + 44), g = canvas(c, W, H), before = year < s.from || !s.frames.length;
  ground(g, W, H, on, s.id); if (before) { g.fillStyle = '#38110fcc'; g.fillRect(0, 0, W, H); g.fillStyle = '#fbeee6'; g.font = '400 17px Commissioner, sans-serif'; g.fillText(`Founded in year ${s.from}`, 28, H / 2 + 6); return; }
  const pen = writing && { left: writing.t };
  lines.forEach((ln, k) => { for (const [w, x0] of ln) { let x = 28 + x0; for (const i of w) { if (pen) pen.left -= .3; ink(g, f.letters[i], x, 22 + z * .36 + k * z * 1.72, z, on, pen); x += (wide[i] + .24) * z; } } });
  if (pen && pen.left > 0) s.done = true;
}
function descent() {
  const s = schools[sel], c = $('descent'), W = Math.max(920, c.parentElement.clientWidth), cell = (W - 64) / KEYS.length, z = cell * .5, H = Math.round(11 * cell * 1.02 + 44), g = canvas(c, W, H); g.clearRect(0, 0, W, H);
  const now = Math.round(year / 100); g.textBaseline = 'middle';
  g.fillStyle = '#ffffff12'; g.fillRect(56 + letter * cell, 0, cell, H); g.fillRect(0, 34 + now * cell * 1.02, W, cell * 1.02);
  KEYS.forEach((k, i) => { g.font = `${i === letter ? 600 : 400} 15px Commissioner, sans-serif`; g.fillStyle = i === letter ? '#ffd08a' : '#e0b9ad'; g.textAlign = 'center'; g.fillText(kind === 'roman' ? k : i + 1, 56 + (i + .5) * cell, 18); });
  for (let q = 0; q <= 10; q++) { const y = q * 100, top = 34 + q * cell * 1.02; g.font = '400 14px Commissioner, sans-serif'; g.textAlign = 'right'; g.fillStyle = '#e0b9ad'; g.fillText(y, 44, top + cell / 2); const from = y < s.from ? s.root : s, f = from.frames[y / STEP], on = E.setAt(from, Math.max(0, y - 1)).on; if (!f) continue;
    f.letters.forEach((l, i) => { const w = E.box(l).w; g.globalAlpha = (f.same[i] === i ? 1 : .4) * (from === s ? 1 : .5); ink(g, l, 56 + (i + .5) * cell - w * z / 2, top + cell * .27, z, on, null, i === letter ? '#ffd08a' : '#fbeee6'); g.globalAlpha = 1; }); }
}
function big() {
  const s = schools[sel], f = frame(s), l = f.letters[letter], c = $('big'), W = c.parentElement.clientWidth, H = 250, on = E.setAt(s, Math.min(year, YEARS - 1)).on, g = canvas(c, W, H), b = E.box(l), z = Math.min(140, (W - 90) / Math.max(b.w, .4)), x = W / 2 - b.w * z / 2, y = H / 2 - (b.y0 + b.y1) / 2 * z;
  ground(g, W, H, on, s.id); ink(g, l, x, y, z, on); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 13px Commissioner, sans-serif';
  const put = []; l.forEach((q, i) => { let px = x + q[0][0] * z, py = y + q[0][1] * z; while (put.some(p => Math.hypot(p[0] - px, p[1] - py) < 23)) px += 24; put.push([px, py]); g.fillStyle = '#b3261e'; g.beginPath(); g.arc(px, py, 11, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillText(i + 1, px, py + 1); });
  const same = f.same.map((q, i) => i).filter(i => i !== letter && f.same[i] === f.same[letter]).map(name);
  $('bigt').textContent = `${l.length === 1 ? 'One stroke' : `${cap(COUNT[l.length] || l.length)} strokes`} in year ${year}. ${l.length === 1 ? 'The number marks where it starts.' : 'The numbers mark where each one starts.'}${same.length ? ` It’s now the same as ${same.join(' and ')}.` : ''}`;
}
const cap = t => t[0].toUpperCase() + t.slice(1), name = i => kind === 'roman' ? KEYS[i] : `sign ${i + 1}`, strokes = n => `${COUNT[n] || n} ${n === 1 ? 'stroke' : 'strokes'}`;

/* ---- words around the pictures ---- */
function story() {
  const s = schools[sel], low = start.letters.map((_, i) => s.frames[Math.round(s.from / STEP)].letters[i].length), out = [];
  for (const e of s.log) {
    if (e.type === 'join') { if (e.to >= low[e.i]) continue; out.push([e.year, `${cap(name(e.i))} is now written in ${strokes(e.to)} instead of ${COUNT[low[e.i]] || low[e.i]}.`]); low[e.i] = e.to; }
    else if (e.type === 'mark') out.push([e.year, `${cap(name(e.j))} gets an extra mark so it isn’t mistaken for ${name(e.i)}.`]);
    else out.push([e.year, `Nobody can tell ${name(e.j)} from ${name(e.i)} any more. They become one letter.`]);
  }
  for (const q of s.sets.slice(1)) out.push([q.year, `The school changes its ways: ${SURFACES[q.on].name.toLowerCase()} and ${SURFACES[q.on].tool}.`]);
  out.sort((a, b) => a[0] - b[0]); $('sh').textContent = `${NAMES[sel]}, year by year`;
  $('story').replaceChildren(...(out.length ? out : [[s.from, 'Nothing worth recording yet.']]).map(([y, t]) => { const li = document.createElement('li'), a = document.createElement('time'), b = document.createElement('span'); a.textContent = y; b.textContent = t; li.append(a, b); return li; }));
}
function facts(s, k) {
  if (year < s.from) return '';
  const f = frame(s), n = E.reads({ letters: start.letters, same: start.same }, f).filter(Boolean).length, a = E.alive(f), bits = [`A reader from year 0 would know ${n} of the 23 letters.`];
  if (a < 23) bits.push(`${23 - a} ${a === 22 ? 'letter has' : 'letters have'} been lost.`);
  if (k && year >= s.from) bits.push(`The home school would know ${E.reads(frame(schools[0]), f).filter(Boolean).length}.`);
  return bits.join(' ');
}
function build() {
  $('schools').replaceChildren(...schools.map((s, k) => {
    const el = document.createElement('section'); el.className = 'school'; const h = document.createElement('header'), t = document.createElement('h3'), p = document.createElement('p'); t.textContent = NAMES[k]; h.append(t, p);
    const c = document.createElement('canvas'); c.className = 'spec'; c.setAttribute('role', 'img'); const bar = document.createElement('div'); bar.className = 'eras'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', `${NAMES[k]}: periods`);
    if (s.from) { const gap = document.createElement('span'); gap.className = 'gap'; gap.style.width = s.from / 10 + '%'; bar.append(gap); }
    s.sets.forEach((q, i) => { const b = document.createElement('button'), end = s.sets[i + 1]?.year ?? YEARS; b.style.width = (end - q.year) / 10 + '%'; b.style.background = TAB[q.on]; b.textContent = SURFACES[q.on].name; b.title = `${SURFACES[q.on].name}, years ${q.year} to ${end}`; b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', k === sel && i === era); b.onclick = () => { sel = k; era = i; build(); all(); }; bar.append(b); });
    const cur = document.createElement('i'); bar.append(cur); el.append(h, c, bar); s.el = { canvas: c, facts: p, cur }; return el;
  })); panel();
}
function panel() {
  const s = schools[sel], q = s.sets[era], end = s.sets[era + 1]?.year ?? YEARS; $('ph').textContent = `${NAMES[sel]}, years ${q.year} to ${end}`;
  for (const b of $('on').children) b.setAttribute('aria-pressed', b.dataset.on === q.on); $('why').textContent = WHY[q.on]; $('hurry').value = q.hurry; $('care').value = q.care;
  const d = $('drop'); d.hidden = !era && !sel; d.textContent = era ? 'Undo this change' : `Close the ${NAMES[sel].toLowerCase()}`;
}
function here() {
  const s = schools[sel], ok = year > s.from && year < YEARS && !s.sets.some(q => q.year === year); $('split').disabled = !ok || s.sets.length > 4; $('found').disabled = schools.length > 2 || year <= schools[0].from || year >= YEARS;
  $('hint').textContent = year >= YEARS ? 'Slide back in time to change what happens next.' : year === 0 ? 'This is where it all starts.' : '';
}
function pictures() { $('yr').textContent = `Year ${year}`; $('year').value = year; schools.forEach((s, k) => { specimen(s); s.el.cur.style.left = year / 10 + '%'; s.el.canvas.setAttribute('aria-label', `Your words as the ${NAMES[k].toLowerCase()} writes them in year ${year}`); }); }
function all() { pictures(); schools.forEach((s, k) => s.el.facts.textContent = facts(s, k)); descent(); big(); story(); here(); }

/* ---- time ---- */
let job = 0;
function work() { /* write history a few scribes at a time: the home school first, since the others set out from it */
  clearTimeout(job); let shown = 0; const ready = s => s.frames.length || E.begin(s, s.root ? frameAt(s) : start); ready(schools[0]);
  const tick = () => { const t = performance.now(); let more = true; while (more && performance.now() - t < 24) { more = false; for (const s of schools) if (ready(s) && E.grow(s, seed)) { more = true; break; } } if (more) { if (performance.now() - shown > 120) { pictures(); shown = performance.now(); } job = setTimeout(tick); } else all(); }; tick();
}
const frameAt = s => s.root.frames[Math.round(s.from / STEP)];
/* a change at home before a daughter school left changes what it took with it */
function changed(s, from) { E.begin(s, s.root ? frameAt(s) : start, from); for (const d of schools) if (d.root === s && d.from > from) d.frames = []; work(); }
function reset(set = { on: 'skin', hurry: .65, care: .3 }) { halt(); start = E.first(kind, seed); nextId = 1; schools = [fresh(0, set)]; sel = era = 0; names(); build(); work(); }
function names() { $('letter').replaceChildren(...KEYS.map((_, i) => new Option(cap(name(i)), i))); $('letter').value = letter; }
function halt() { cancelAnimationFrame(playing); playing = 0; writing = null; $('play').textContent = 'Play'; $('write').textContent = 'Watch it written'; }
function play() { if (playing) { halt(); all(); return; } halt(); if (year >= YEARS) year = 0; $('play').textContent = 'Pause'; let last = performance.now(); const go = t => { if (t - last > (still ? 700 : 95)) { last = t; year = Math.min(YEARS, year + (still ? 100 : STEP)); pictures(); if (year % 100 === 0) all(); if (year >= YEARS) { halt(); all(); return; } } playing = requestAnimationFrame(go); }; playing = requestAnimationFrame(go); }
function write() { if (writing) { halt(); all(); return; } halt(); writing = { t: 0 }; schools.forEach(s => s.done = false); $('write').textContent = 'Stop'; let last = performance.now(); const go = t => { if (!writing) return; writing.t += Math.min(.1, (t - last) / 1000) * 9; last = t; pictures(); if (schools.every(s => s.done || year < s.from)) { halt(); pictures(); return; } playing = requestAnimationFrame(go); }; playing = requestAnimationFrame(go); }

/* ---- controls ---- */
$('on').replaceChildren(...Object.entries(SURFACES).map(([k, s]) => { const b = document.createElement('button'); b.dataset.on = k; b.textContent = s.name; return b; }));
const edit = d => { halt(); const s = schools[sel]; Object.assign(s.sets[era], d); build(); changed(s, s.sets[era].year); };
$('on').onclick = e => { const b = e.target.closest('button'); if (b) edit({ on: b.dataset.on }); };
$('hurry').onchange = e => edit({ hurry: +e.target.value }); $('care').onchange = e => edit({ care: +e.target.value });
$('year').oninput = e => { halt(); year = +e.target.value; pictures(); here(); clearTimeout($('year').t); $('year').t = setTimeout(all, 90); };
$('text').oninput = e => { text = e.target.value; pictures(); };
$('kind').onchange = e => { kind = e.target.value; reset(schools[0].sets[0]); };
$('again').onclick = () => { halt(); seed = seed % 99999 + 1; start = E.first(kind, seed); for (const s of schools) s.frames = []; work(); };
$('play').onclick = play; $('write').onclick = write; $('letter').onchange = e => { letter = +e.target.value; descent(); big(); };
$('descent').onclick = e => { const r = e.target.getBoundingClientRect(), i = Math.floor((e.clientX - r.left - 56) / ((r.width - 64) / KEYS.length)); if (i >= 0 && i < KEYS.length) { letter = i; $('letter').value = i; descent(); big(); } };
const other = on => { const k = ['paper', 'palm', 'wood', 'stone', 'wax', 'skin'], used = schools.map(s => E.setAt(s, YEARS).on); return k.find(q => q !== on && !used.includes(q)); };
$('split').onclick = () => { halt(); const s = schools[sel], q = E.setAt(s, year); s.sets.push({ ...q, year, on: other(q.on) }); s.sets.sort((a, b) => a.year - b.year); era = s.sets.findIndex(x => x.year === year); build(); changed(s, year); $('ph').scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' }); };
$('found').onclick = () => { halt(); const h = schools[0], q = E.setAt(h, year), s = fresh(year, { on: other(q.on), hurry: q.hurry, care: q.care }); s.root = h; schools.push(s); sel = schools.length - 1; era = 0; year = YEARS; build(); work(); };
$('drop').onclick = () => { halt(); const s = schools[sel]; if (era) { const [q] = s.sets.splice(era, 1); era--; build(); changed(s, q.year); } else { schools.splice(sel, 1); sel = 0; build(); all(); } };
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(all, 120); });

function begin(d) {
  if (d?.schools) { ({ seed, kind, text, year, letter } = d); reset(d.schools[0].sets[0]); schools = d.schools.map((q, i) => ({ id: q.id, from: q.from, sets: q.sets, frames: [], log: [] })); schools.forEach((s, i) => { if (i) s.root = schools[0]; }); nextId = Math.max(...schools.map(s => s.id)) + 1; build(); work(); } else reset();
  $('text').value = text; $('kind').value = kind;
}
document.fonts?.ready.then(() => schools.length && all());
window.claude?.hot?.snapshot?.(() => ({ seed, kind, text, year, letter, schools: schools.map(({ id, from, sets }) => ({ id, from, sets })) }));
if (window.claude?.hot?.ready) window.claude.hot.ready(begin); else begin(window.claude?.hot?.data);
