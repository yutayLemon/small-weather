const E = window.Script, $ = id => document.getElementById(id), F = window.LetterFont, { SURFACES, YEARS, STEP } = E;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, NAMES = ['Home school', 'North school', 'South school'], COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
/* what each surface looks like: ground, ink, pen width in letter heights */
const LOOK = {
  stone: { bg: '#c9c3b8', ink: '#4c453c', w: .085, lit: '#f1ede4', cap: 'butt' }, wood: { bg: '#a87244', ink: '#321a0a', w: .07, lit: '#cf9a68', cap: 'butt' }, palm: { bg: '#dcbf80', ink: '#2b2013', w: .048, cap: 'round' },
  wax: { bg: '#2d2a2c', ink: '#ecd3a4', w: .05, cap: 'round' }, skin: { bg: '#f1e3c4', ink: '#3b1a10', w: .13, nib: 1, cap: 'round' }, paper: { bg: '#fbfaf5', ink: '#1d2f66', w: .055, cap: 'round' } };
const TAB = { stone: '#c9c3b8', wood: '#c08a59', palm: '#dcbf80', wax: '#9d9396', skin: '#f1e3c4', paper: '#fbfaf5' };
const WHY = { stone: 'Curves are slow to carve, so letters turn into straight cuts. Lifting the chisel costs nothing.', wood: 'Cuts along the grain hardly show, so level strokes tilt or disappear.', palm: 'Long straight cuts can split the leaf, so everything bows and curls.', wax: 'Short scratches work best, and pushing the point upwards raises crumbs.', skin: 'A broad pen pulls well and pushes badly. Skins are dear, so letters squeeze up.', paper: 'The pen glides any way it likes. Lifting it is what takes time, so strokes run together.' };

let seed = 1, kind = 'roman', start, own = null, pick = '', schools = [], sel = 0, era = 0, year = YEARS, letter = 1, text = 'The quick hand bends every letter', playing = 0, writing = null, nextId = 1;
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
const spell = t => E.spell(t, start.keys).map(w => w.filter(i => i !== null)).filter(w => w.length);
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
  const s = schools[sel], c = $('descent'), n = start.keys.length, W = Math.max(920, c.parentElement.clientWidth, n * 34 + 64), cell = Math.min(80, (W - 64) / n), z = cell * .5, H = Math.round(11 * cell * 1.02 + 44), g = canvas(c, W, H); c.style.width = W + 'px'; c.cell = cell; g.clearRect(0, 0, W, H);
  const now = Math.round(year / 100); g.textBaseline = 'middle';
  g.fillStyle = '#ffffff12'; g.fillRect(56 + letter * cell, 0, cell, H); g.fillRect(0, 34 + now * cell * 1.02, W, cell * 1.02);
  start.keys.forEach((k, i) => { g.font = `${i === letter ? 600 : 400} 15px Commissioner, sans-serif`; g.fillStyle = i === letter ? '#ffd08a' : '#e0b9ad'; g.textAlign = 'center'; g.fillText(kind === 'invented' ? i + 1 : k, 56 + (i + .5) * cell, 18); });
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
const cap = t => t[0].toUpperCase() + t.slice(1), name = i => kind === 'invented' ? `sign ${i + 1}` : start.keys[i], strokes = n => `${COUNT[n] || n} ${n === 1 ? 'stroke' : 'strokes'}`;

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
  const f = frame(s), n = E.reads({ letters: start.letters, same: start.same }, f).filter(Boolean).length, a = E.alive(f), all = start.letters.length, bits = [`A reader from year 0 would know ${n} of the ${all} letters.`];
  if (a < all) bits.push(`${all - a} ${a === all - 1 ? 'letter has' : 'letters have'} been lost.`);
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
function all() { pictures(); if (schools.some(s => !s.frames.length)) return; /* still being written; work() comes back here */ keep(); schools.forEach((s, k) => s.el.facts.textContent = facts(s, k)); descent(); big(); story(); here(); }

/* ---- time ---- */
let job = 0;
function work() { /* write history a few scribes at a time: the home school first, since the others set out from it */
  clearTimeout(job); let shown = 0; const ready = s => s.frames.length || E.begin(s, s.root ? frameAt(s) : start); ready(schools[0]);
  const tick = () => { const t = performance.now(); let more = true; while (more && performance.now() - t < 24) { more = false; for (const s of schools) if (ready(s) && E.grow(s, seed)) { more = true; break; } } if (more) { if (performance.now() - shown > 120) { pictures(); shown = performance.now(); } job = setTimeout(tick); } else all(); }; tick();
}
const frameAt = s => s.root.frames[Math.round(s.from / STEP)];
/* a change at home before a daughter school left changes what it took with it */
function changed(s, from) { E.begin(s, s.root ? frameAt(s) : start, from); for (const d of schools) if (d.root === s && d.from > from) d.frames = []; work(); }
function reset(set = { on: 'skin', hurry: .65, care: .3 }) { halt(); start = origin(); nextId = 1; schools = [fresh(0, set)]; sel = era = 0; names(); build(); work(); }
function names() { letter = Math.min(letter, start.keys.length - 1); $('letter').replaceChildren(...start.keys.map((_, i) => new Option(cap(name(i)), i))); $('letter').value = letter; }
function halt() { cancelAnimationFrame(playing); playing = 0; writing = null; $('play').textContent = 'Play'; $('write').textContent = 'Watch it written'; }
function play() { if (playing) { halt(); all(); return; } halt(); if (year >= YEARS) year = 0; $('play').textContent = 'Pause'; let last = performance.now(); const go = t => { if (t - last > (still ? 700 : 95)) { last = t; year = Math.min(YEARS, year + (still ? 100 : STEP)); pictures(); if (year % 100 === 0) all(); if (year >= YEARS) { halt(); all(); return; } } playing = requestAnimationFrame(go); }; playing = requestAnimationFrame(go); }
function write() { if (writing) { halt(); all(); return; } halt(); writing = { t: 0 }; schools.forEach(s => s.done = false); $('write').textContent = 'Stop'; let last = performance.now(); const go = t => { if (!writing) return; writing.t += Math.min(.1, (t - last) / 1000) * 9; last = t; pictures(); if (schools.every(s => s.done || year < s.from)) { halt(); pictures(); return; } playing = requestAnimationFrame(go); }; playing = requestAnimationFrame(go); }

/* ---- controls ---- */
$('on').replaceChildren(...Object.entries(SURFACES).map(([k, s]) => { const b = document.createElement('button'); b.dataset.on = k; b.textContent = s.name; return b; }));
const edit = d => { halt(); const s = schools[sel]; Object.assign(s.sets[era], d); build(); changed(s, s.sets[era].year); };
$('on').onclick = e => { const b = e.target.closest('button'); if (b) edit({ on: b.dataset.on }); };
$('hurry').onchange = e => edit({ hurry: +e.target.value }); $('care').onchange = e => edit({ care: +e.target.value });
$('year').oninput = e => { halt(); year = +e.target.value; pictures(); here(); clearTimeout($('year').t); $('year').t = setTimeout(all, 90); };
$('text').oninput = e => { text = e.target.value; pictures(); lacking(); };
$('kind').onchange = e => { const was = start; kind = e.target.value; if (kind === 'own') { own ||= stored() || owned(was); pick = Object.keys(own)[0]; } reset(schools[0].sets[0]); desk(); };
$('again').onclick = () => { halt(); seed = seed % 99999 + 1; start = origin(); for (const s of schools) s.frames = []; work(); };
$('play').onclick = play; $('write').onclick = write; $('letter').onchange = e => { letter = +e.target.value; descent(); big(); };
$('descent').onclick = e => { const r = e.target.getBoundingClientRect(), i = Math.floor((e.clientX - r.left - 56) / e.target.cell); if (i >= 0 && i < start.keys.length) { letter = i; $('letter').value = i; descent(); big(); } };
const other = on => { const k = ['paper', 'palm', 'wood', 'stone', 'wax', 'skin'], used = schools.map(s => E.setAt(s, YEARS).on); return k.find(q => q !== on && !used.includes(q)); };
$('split').onclick = () => { halt(); const s = schools[sel], q = E.setAt(s, year); s.sets.push({ ...q, year, on: other(q.on) }); s.sets.sort((a, b) => a.year - b.year); era = s.sets.findIndex(x => x.year === year); build(); changed(s, year); $('ph').scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' }); };
$('found').onclick = () => { halt(); const h = schools[0], q = E.setAt(h, year), s = fresh(year, { on: other(q.on), hurry: q.hurry, care: q.care }); s.root = h; schools.push(s); sel = schools.length - 1; era = 0; year = YEARS; build(); work(); };
$('drop').onclick = () => { halt(); const s = schools[sel]; if (era) { const [q] = s.sets.splice(era, 1); era--; build(); changed(s, q.year); } else { schools.splice(sel, 1); sel = 0; build(); all(); } };
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { all(); pad(); }, 120); });

/* ---- an alphabet of your own: { A: [stroke, ...] }, drawn on a pad 1.5 letters wide ---- */
const PAD = 1.5, OVER = .36, HIGH = 1.78, drawn = () => Object.fromEntries(Object.entries(own).filter(q => q[1].length)), few = n => Math.round(n * 1000) / 1000;
const owned = a => Object.fromEntries(a.keys.map((k, i) => { const l = a.letters[i], b = E.box(l), dx = PAD / 2 - (b.x0 + b.x1) / 2; return [k, l.map(s => s.map(p => [few(p[0] + dx), few(p[1])]))]; }));
function stored() { try { const all = JSON.parse(localStorage.getItem('letter-drift-own')), some = owned(E.custom(Object.fromEntries(Object.entries(all).filter(q => q[1].length)))); return Object.fromEntries(Object.keys(all).map(k => [k, some[k] || []])); } catch { return null; } }
function origin() { if (kind !== 'own') return E.first(kind, seed); try { return E.custom(drawn()); } catch { return start || E.first('roman', seed); } }
let line = null, late = 0, bin = null;
const note = t => $('ownsay').textContent = t;
function lacking() { const gone = new Set(kind === 'own' ? [...text.toUpperCase()].filter(c => c.trim() && E.spell(c, start.keys)[0]?.includes(null) && /[\p{L}\p{N}]/u.test(c)) : []); $('gone').textContent = gone.size ? `Your alphabet has no ${[...gone].join(', ')} yet, so ${gone.size > 1 ? 'they’re' : 'it’s'} left out of your words.` : ''; }
function pad() {
  if (kind !== 'own') return; const c = $('pad'), W = c.parentElement.clientWidth; if (!W) return; const z = W / PAD, H = Math.round(HIGH * z), g = canvas(c, W, H), l = [...own[pick], ...(line ? [line] : [])]; g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#8fa3c4'; g.lineWidth = 1; for (const y of [0, 1]) { g.beginPath(); g.moveTo(0, (OVER + y) * z); g.lineTo(W, (OVER + y) * z); g.stroke(); }
  if (!l.length) { g.fillStyle = '#1d2f6620'; g.font = `500 ${z * 1.42}px Literata, Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(pick, W / 2, (OVER + 1) * z); }
  ink(g, l.filter(s => s.length > 1), 0, OVER * z, z, 'paper'); c.setAttribute('aria-label', `Drawing pad for ${pick}`);
}
function tile(b) { const k = b.dataset.k, l = own[k], g = canvas(b.firstChild, 40, 44); g.clearRect(0, 0, 40, 44); if (l.length) { const q = E.box(l), z = Math.min(24, 34 / Math.max(q.w, .1)); ink(g, l, 20 - (q.x0 + q.x1) / 2 * z, 10, z, 'paper', null, '#fbeee6'); } b.setAttribute('aria-pressed', k === pick); b.classList.toggle('blank', !l.length); b.setAttribute('aria-label', `${k}, ${l.length ? strokes(l.length) : 'not drawn'}`); }
function desk() {
  $('own').hidden = kind !== 'own'; lacking(); if (kind !== 'own') return;
  $('tiles').replaceChildren(...Object.keys(own).map(k => { const b = document.createElement('button'), t = document.createElement('span'); b.dataset.k = k; t.textContent = k; b.append(document.createElement('canvas'), t); tile(b); return b; })); pen();
}
function pen() { $('padt').textContent = `Draw ${pick}`; $('unstroke').disabled = $('blank').disabled = !own[pick].length; $('wipe').textContent = bin ? 'Bring them back' : 'Clear every letter'; pad(); for (const b of $('tiles').children) if (b.dataset.k === pick || b.getAttribute('aria-pressed') === 'true') tile(b); }
function redo() { /* the alphabet changed: write history again, a moment after the last stroke */
  pen(); clearTimeout(late); const n = Object.keys(drawn()).length; note(n < 2 ? 'Draw at least two letters to start their history.' : ''); try { localStorage.setItem('letter-drift-own', JSON.stringify(own)); } catch {} if (n < 2) return;
  late = setTimeout(() => { if (kind !== 'own') return; halt(); start = origin(); names(); for (const s of schools) s.frames = []; work(); lacking(); }, 450);
}
const spot = e => { const r = $('pad').getBoundingClientRect(), z = r.width / PAD, m = (v, a, b) => few(Math.max(a, Math.min(b, v))); return [m((e.clientX - r.left) / z, .03, PAD - .03), m((e.clientY - r.top) / z - OVER, -OVER + .03, HIGH - OVER - .03)]; };
$('pad').onpointerdown = e => { if (line || e.button) return; if (own[pick].length > 11) { note('Twelve strokes is the most a letter can have.'); return; } e.preventDefault(); try { $('pad').setPointerCapture(e.pointerId); } catch {} line = [spot(e)]; };
$('pad').onpointermove = e => { if (!line) return; const many = e.getCoalescedEvents?.() || []; for (const q of many.length ? many : [e]) { const p = spot(q), o = line[line.length - 1]; if (Math.hypot(p[0] - o[0], p[1] - o[1]) > .012) line.push(p); } pad(); };
$('pad').onpointerup = $('pad').onpointercancel = () => { if (!line) return; let s = line; line = null; if (E.box([s]).w + E.box([s]).h < .05) { const [x, y] = s[0]; s = [[x - .03, y - .015], [x + .03, y + .015]]; } own[pick].push(s); bin = null; redo(); };
$('tiles').onclick = e => { const b = e.target.closest('button'); if (b) { pick = b.dataset.k; pen(); } };
$('next').onclick = () => { const k = Object.keys(own); pick = k[(k.indexOf(pick) + 1) % k.length]; pen(); };
$('unstroke').onclick = () => { own[pick].pop(); redo(); }; $('blank').onclick = () => { own[pick] = []; redo(); };
$('wipe').onclick = () => { if (bin) { own = bin; bin = null; } else { bin = own; own = Object.fromEntries(Object.keys(own).map(k => [k, []])); } if (!own[pick]) pick = Object.keys(own)[0]; desk(); redo(); };
$('adding').onsubmit = e => { e.preventDefault(); const k = $('add').value.trim().normalize('NFC').toUpperCase(); if ([...k].length !== 1) { note('Type one character to add.'); return; } if (!own[k] && Object.keys(own).length > 79) { note('80 letters is the most an alphabet can have.'); return; } own[k] ||= []; pick = k; $('add').value = ''; note(''); desk(); };
$('open').onclick = () => $('file').click();
$('file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const next = owned(E.custom(JSON.parse(await f.text()))); own = next; bin = null; pick = Object.keys(own)[0]; desk(); redo(); note(`Opened ${f.name}.`); } catch (x) { note(`That file can’t be used. ${x instanceof SyntaxError ? 'It isn’t valid JSON.' : x.message}`); } };

/* ---- taking it away ---- */
const inClaude = typeof window.claude?.use === 'function'; let saver = null, face = null, turn = 0; const told = t => $('kept').textContent = t;
if (inClaude) { told('Getting downloads ready…'); window.claude.use('downloads').catch(() => null).then(d => { saver = d; told(d ? '' : 'Downloads aren’t available in this view.'); if (schools.length) keep(); }); }
const now = () => { const s = schools[sel]; return { s, f: frame(s), on: E.setAt(s, Math.min(year, YEARS - 1)).on }; }, title = () => $('fname').value.trim() || 'Letter Drift';
const made = () => { const { f, on } = now(); return F.font(f, on, { name: title(), about: `Year ${year}, seed ${seed}` }); };
function keep() {
  const s = schools[sel], ok = year >= s.from; $('kh').textContent = ok ? `${NAMES[sel]}, year ${year}` : `${NAMES[sel]} hasn’t been founded yet`; for (const b of $('saves').children) b.disabled = !ok || inClaude && !saver; if (!ok) return;
  const id = ++turn, next = new FontFace(`Drift${id}`, made()); next.load().then(() => { if (id !== turn) return; document.fonts.add(next); $('try').style.fontFamily = `Drift${id}`; if (face) document.fonts.delete(face); face = next; }).catch(() => told('This browser couldn’t load the font.'));
}
async function give(ext, data, type) {
  const file = `${title().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'letter-drift'}-${year}.${ext}`;
  if (inClaude) { try { await saver.save({ filename: file, data }); told(`Saved ${file}.`); } catch (e) { told(e?.code === 'declined' ? '' : e?.code === 'rate_limited' ? 'Too many downloads at once. Try again in a moment.' : 'That file couldn’t be saved here.'); } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = file; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); told(`Saved ${file}.`);
}
$('ttf').onclick = () => give('ttf', made(), 'font/ttf'); $('svg').onclick = () => { const { f, on } = now(); give('svg', F.page(F.words(text || start.keys.join(''), f, on)), 'image/svg+xml'); };
$('json').onclick = () => { const { s, f } = now(); give('json', JSON.stringify({ about: { from: kind, seed, year, sets: s.sets }, ...E.save(f, start.keys) }) + '\n', 'application/json'); };

function begin(d) {
  if (d?.schools) { ({ seed, kind, text, year, letter } = d); if (kind === 'own') { own = d.own || stored() || owned(E.first('roman', 1)); pick = Object.keys(own)[0]; } reset(d.schools[0].sets[0]); schools = d.schools.map((q, i) => ({ id: q.id, from: q.from, sets: q.sets, frames: [], log: [] })); schools.forEach((s, i) => { if (i) s.root = schools[0]; }); nextId = Math.max(...schools.map(s => s.id)) + 1; build(); work(); } else reset();
  $('text').value = text; $('kind').value = kind; desk();
}
document.fonts?.ready.then(() => { if (schools.length) { all(); pad(); } });
window.claude?.hot?.snapshot?.(() => ({ seed, kind, text, year, letter, own, schools: schools.map(({ id, from, sets }) => ({ id, from, sets })) }));
if (window.claude?.hot?.ready) window.claude.hot.ready(begin); else begin(window.claude?.hot?.data);
