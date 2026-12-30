/* Letter Drift: the copying engine. No drawing here, so node can test it.
   A letter is a list of strokes; a stroke is a list of [x, y], y down, 0 = top line, 1 = foot line.
   Each scribe copies the last one. Small slips are tried, and a slip is kept when it makes the
   letter cheaper to write on this surface, without making it too hard to tell from its neighbours. */
(root => {
const KEYS = [...'ABCDEFGHIKLMNOPQRSTVXYZ'], YEARS = 1000, STEP = 10, FRAMES = YEARS / STEP + 1;

/* lift: raising the pen. bend: turning at all. soft: likes round, dislikes corners. flat: dislikes level strokes. push: dislikes upstrokes. wide: space is dear */
const SURFACES = {
  stone: { name: 'Stone', tool: 'chisel', lift: .05, bend: .5, soft: 0, flat: 0, push: 0, wide: .1, straight: 1 },
  wood: { name: 'Wood', tool: 'knife', lift: .05, bend: .5, soft: 0, flat: 1.3, push: 0, wide: .25, straight: 1 },
  palm: { name: 'Palm leaf', tool: 'needle', lift: .24, bend: 0, soft: .5, flat: 1.1, push: 0, wide: 0, straight: 0 },
  wax: { name: 'Wax', tool: 'stylus', lift: .07, bend: .22, soft: 0, flat: .15, push: .5, wide: .15, straight: .4 },
  skin: { name: 'Parchment', tool: 'broad pen', lift: .1, bend: .02, soft: .12, flat: 0, push: .7, wide: .4, straight: 0 },
  paper: { name: 'Paper', tool: 'quick pen', lift: .45, bend: 0, soft: .4, flat: 0, push: .05, wide: .1, straight: 0 },
};

const rng = s => { s = (s ^ 0x9e3779b9) >>> 0; return () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const mix = (...a) => a.reduce((h, v) => Math.imul(h ^ v, 0x01000193) ^ h >>> 13, 0x811c9dc5);
const hyp = Math.hypot;

/* ---- strokes ---- */
const lenOf = s => { let l = 0; for (let i = 1; i < s.length; i++) l += hyp(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); return l; };
function resample(s, n) {
  const L = lenOf(s); if (L < 1e-6) return Array.from({ length: n }, () => [...s[0]]);
  const out = [[...s[0]]]; let i = 1, done = 0;
  for (let k = 1; k < n - 1; k++) { const want = L * k / (n - 1); let seg = hyp(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
    while (done + seg < want && i < s.length - 1) { done += seg; i++; seg = hyp(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); }
    const t = seg ? (want - done) / seg : 0; out.push([s[i - 1][0] + (s[i][0] - s[i - 1][0]) * t, s[i - 1][1] + (s[i][1] - s[i - 1][1]) * t]); }
  out.push([...s[s.length - 1]]); return out;
}
const fit = s => resample(s, Math.max(5, Math.min(22, Math.round(lenOf(s) * 9) + 2)));
const box = l => { let x0 = 9, y0 = 9, x1 = -9, y1 = -9; for (const s of l) for (const [x, y] of s) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 }; };
const copy = l => l.map(s => s.map(p => [p[0], p[1]]));

/* ---- how alike two letters look: mean distance between two scatterings of points along the ink ---- */
const N = 24;
function cloud(l, sized) {
  const L = l.reduce((a, s) => a + lenOf(s), 0) || 1, b = box(l), k = sized ? 1 / Math.max(b.h, b.w * .8, .05) : 1, cx = (b.x0 + b.x1) / 2, cy = sized ? (b.y0 + b.y1) / 2 : .5, out = new Float64Array(N * 2);
  let n = 0, want = L / N / 2, done = 0;
  for (const s of l) for (let i = 1; i < s.length; i++) { const [ax, ay] = s[i - 1], dx = s[i][0] - ax, dy = s[i][1] - ay, g = hyp(dx, dy);
    while (n < N && done + g >= want - 1e-9) { const t = g ? (want - done) / g : 0; out[2 * n] = (ax + dx * t - cx) * k; out[2 * n + 1] = (ay + dy * t - cy) * k; n++; want += L / N; } done += g; }
  while (n < N) { out[2 * n] = n ? out[2 * n - 2] : 0; out[2 * n + 1] = n ? out[2 * n - 1] : 0; n++; }
  return out;
}
const far = new Float64Array(N);
function apart(a, b) {
  let sum = 0; far.fill(9);
  for (let i = 0; i < N; i++) { let m = 9; const x = a[2 * i], y = a[2 * i + 1]; for (let j = 0; j < N; j++) { const dx = x - b[2 * j], dy = y - b[2 * j + 1], d = dx * dx + dy * dy; if (d < m) m = d; if (d < far[j]) far[j] = d; } sum += Math.sqrt(m); }
  for (let j = 0; j < N; j++) sum += Math.sqrt(far[j]); return sum / (2 * N);
}

/* ---- what a letter costs to write ---- */
function effort(l, S, hurry, full = 1.6) {
  let ink = 0, air = 0, bend = 0, corner = 0, flat = 0, push = 0, stiff = 0;
  l.forEach((s, k) => {
    if (k) { const e = l[k - 1][l[k - 1].length - 1]; air += hyp(s[0][0] - e[0], s[0][1] - e[1]); }
    let pa = 0, had = false;
    for (let i = 1; i < s.length; i++) { const dx = s[i][0] - s[i - 1][0], dy = s[i][1] - s[i - 1][1], g = hyp(dx, dy); if (g < 1e-5) continue; ink += g;
      const c = Math.abs(dx) / g; if (c > .9) flat += g * (c - .9) * 10; if (dy < 0) push += g * (dy / g) ** 2;
      const a = Math.atan2(dy, dx); if (had) { let t = Math.abs(a - pa); if (t > Math.PI) t = 2 * Math.PI - t; bend += Math.min(t, .5) * (t > .08 ? 1 : .4); if (t > .75) corner += t - .75; stiff += t < .06 ? g : 0; } pa = a; had = true; }
  });
  const h = .35 + hurry, b = box(l);
  let slight = Math.max(0, full - ink) ** 2 * 3; for (const s of l) { const g = lenOf(s); if (g < .3) slight += (.3 - g) * 1.6; }
  return slight + ink * (.02 + .12 * hurry) + air * .3 * h + (l.length - 1) * S.lift * (.4 + 1.6 * hurry) + bend * S.bend * .16 + corner * S.soft * h * .55 + stiff * S.soft * .16 + flat * S.flat * .32 + push * S.push * .3 + b.w * S.wide * .35;
}
/* letters must keep to the line, and stay big enough to read */
function shape(l) { const b = box(l), sq = v => v > 0 ? v * v : 0; return 9 * sq(-.3 - b.y0) + 9 * sq(b.y1 - 1.3) + 12 * sq(.62 - Math.max(b.h, b.w * .9)) + 7 * sq(b.w - 1) + 5 * sq(b.y0 - .42) + 5 * sq(.74 - b.y1) + 3 * sq(b.h - 1.05); }

/* ---- slips of the hand ---- */
function slip(l, R, S, hurry) {
  const r = R(), g = () => (R() + R() + R() - 1.5) * 1.2, k = Math.floor(R() * l.length), s = l[k];
  if (r < .34) { /* a wobble somewhere along one stroke */ const c = R() * (s.length - 1), w = .8 + R() * s.length * .45, dx = g() * .13, dy = g() * .13; s.forEach((p, i) => { const f = Math.exp(-(((i - c) / w) ** 2)); p[0] += dx * f; p[1] += dy * f; }); }
  else if (r < .46) { const dx = g() * .1, dy = g() * .1; for (const p of s) { p[0] += dx; p[1] += dy; } }
  else if (r < .56) { const b = box([s]), a = 1 + g() * .22, c = 1 + g() * .22, t = g() * .2, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2; for (const p of s) { const x = (p[0] - cx) * a, y = (p[1] - cy) * c; p[0] = cx + x - y * t; p[1] = cy + y + x * t; } }
  else if (r < .64) { const b = box(l), a = 1 + g() * .14, c = 1 + g() * .14, cy = R() < .7 ? b.y1 : b.y0; for (const q of l) for (const p of q) { p[0] = b.x0 + (p[0] - b.x0) * a; p[1] = cy + (p[1] - cy) * c; } }
  else if (r < .76) { if (S.straight && R() < .5 + S.straight * .4) { /* straighten a run */ const i = Math.floor(R() * (s.length - 2)), j = Math.min(s.length - 1, i + 2 + Math.floor(R() * s.length * .7)); for (let q = i + 1; q < j; q++) { const t = (q - i) / (j - i); s[q] = [s[i][0] + (s[j][0] - s[i][0]) * t, s[i][1] + (s[j][1] - s[i][1]) * t]; } }
    else { /* round it off */ const f = .3 + R() * .5, o = s.map(p => [...p]); for (let i = 1; i < s.length - 1; i++) for (const c of [0, 1]) s[i][c] += ((o[i - 1][c] + o[i + 1][c]) / 2 - o[i][c]) * f; l[k] = fit(s); } }
  else if (r < .82) { /* bow a stroke out */ const a = s[0], b = s[s.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], m = g() * .3; if (!S.straight) s.forEach((p, i) => { const f = Math.sin(Math.PI * i / (s.length - 1)) * m; p[0] -= dy * f; p[1] += dx * f; }); }
  else if (r < .88) { /* stop short, or overshoot */ const t = R(), n = Math.max(3, Math.round(s.length * (.7 + R() * .3))); if (t < .7) l[k] = fit(R() < .6 ? s.slice(0, n) : s.slice(-n)); else { const e = s[s.length - 1], q = s[s.length - 2]; s.push([e[0] + (e[0] - q[0]) * .8, e[1] + (e[1] - q[1]) * .8]); l[k] = fit(s); } }
  else if (r < .94) { /* run two strokes together */ if (l.length > 1) { const j = (k + 1) % l.length, a = R() < .3 ? [...s].reverse() : s, b = R() < .4 ? [...l[j]].reverse() : l[j], e = a[a.length - 1], f = b[0], d = hyp(e[0] - f[0], e[1] - f[1]); if (d < .3 + hurry * .45) { const one = fit([...a, ...b]); const rest = l.filter((_, i) => i !== k && i !== j); rest.splice(Math.min(k, rest.length), 0, one); l.length = 0; l.push(...rest); } } }
  else if (r < .97) { /* lift the pen at a corner */ if (s.length > 5 && l.length < 5) { let best = 0, at = 0; for (let i = 2; i < s.length - 2; i++) { let t = Math.abs(Math.atan2(s[i + 1][1] - s[i][1], s[i + 1][0] - s[i][0]) - Math.atan2(s[i][1] - s[i - 1][1], s[i][0] - s[i - 1][0])); if (t > Math.PI) t = 2 * Math.PI - t; if (t > best) { best = t; at = i; } } if (best > .6) l.splice(k, 1, fit(s.slice(0, at + 1)), fit(s.slice(at).map(p => [...p]))); } }
  else if (r < .985) { if (l.length > 1 && lenOf(s) < .22 + hurry * .3) l.splice(k, 1); }
  else if (R() < .5) s.reverse(); else if (l.length > 1) l.push(l.splice(k, 1)[0]);
  return l;
}

/* ---- the first alphabet ---- */
const line = (...p) => { const o = []; for (let i = 0; i < p.length; i += 2) o.push([p[i], p[i + 1]]); if (o.length === 2) return fit(o);
  const out = []; for (let i = 1; i < o.length; i++) { const s = resample([o[i - 1], o[i]], Math.max(3, Math.round(hyp(o[i][0] - o[i - 1][0], o[i][1] - o[i - 1][1]) * 7) + 1)); out.push(...(i > 1 ? s.slice(1) : s)); } return out; };
const arc = (cx, cy, rx, ry, a, b) => fit(Array.from({ length: 25 }, (_, i) => { const t = (a + (b - a) * i / 24) * Math.PI / 180; return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)]; }));
const stem = () => line(0, 0, 0, 1), left = () => arc(.46, .5, .46, .5, -90, -270), right = () => arc(.46, .5, .46, .5, -90, 90);
const bowl = (y0, y1, w) => fit([[0, y0], ...arc(w * .45, (y0 + y1) / 2, w * .55, (y1 - y0) / 2, -90, 90), [0, y1]]);
const ROMAN = {
  A: [line(.42, 0, 0, 1), line(.42, 0, .84, 1), line(.17, .64, .67, .64)], B: [stem(), bowl(0, .47, .52), bowl(.47, 1, .6)], C: [arc(.46, .5, .46, .5, -40, -320)], D: [stem(), bowl(0, 1, .8)],
  E: [stem(), line(0, 0, .5, 0), line(0, .48, .44, .48), line(0, 1, .52, 1)], F: [stem(), line(0, 0, .5, 0), line(0, .5, .42, .5)], G: [arc(.46, .5, .46, .5, -40, -310), line(.44, .54, .8, .54, .8, .96)], H: [stem(), line(.7, 0, .7, 1), line(0, .48, .7, .48)],
  I: [stem()], K: [stem(), line(.6, 0, .03, .52), line(.03, .52, .64, 1)], L: [stem(), line(0, 1, .5, 1)], M: [line(.14, 0, 0, 1), line(.14, 0, .48, .9), line(.82, 0, .48, .9), line(.82, 0, .96, 1)],
  N: [stem(), line(0, 0, .72, 1), line(.72, 0, .72, 1)], O: [left(), right()], P: [stem(), bowl(0, .55, .56)], Q: [left(), right(), line(.5, .85, .95, 1.2)], R: [stem(), bowl(0, .5, .54), line(.24, .5, .66, 1)],
  S: [fit([[.5, .1], [.36, .01], [.16, .04], [.05, .2], [.13, .38], [.34, .52], [.5, .68], [.48, .88], [.3, .99], [.1, .97], [0, .86]])], T: [line(.34, 0, .34, 1), line(0, 0, .68, 0)], V: [line(0, 0, .4, 1), line(.8, 0, .4, 1)],
  X: [line(0, 0, .72, 1), line(.72, 0, 0, 1)], Y: [line(0, 0, .36, .5), line(.72, 0, .36, .5), line(.36, .5, .36, 1)], Z: [line(0, 0, .68, 0), line(.68, 0, 0, 1), line(0, 1, .7, 1)],
};
function invented(seed) {
  const R = rng(mix(seed, 77)), out = [], cl = [], xs = [0, .36, .72], ys = [0, .33, .67, 1], pick = a => a[Math.floor(R() * a.length)];
  for (let tries = 0; out.length < KEYS.length && tries < 9000; tries++) {
    const l = []; if (R() < .6) { const x = pick(xs); l.push(line(x, 0, x, 1)); }
    const n = 1 + Math.floor(R() * 2.4);
    for (let i = 0; i < n; i++) { const t = R(), x = pick(xs), y = pick(ys), u = pick(xs), v = pick(ys); if (t < .74) { if (hyp(x - u, y - v) > .3) l.push(line(...(y < v || y === v && x < u ? [x, y, u, v] : [u, v, x, y]))); } else { const r = .17 + R() * .16; l.push(arc(.36, pick([r, .5, 1 - r]), r, r, -90, pick([90, 270, -270]))); } }
    if (!l.length) continue; const b = box(l); if (b.h < .8 || l.length > 4 || l.reduce((a, s) => a + lenOf(s), 0) > 3.2) continue; for (const s of l) for (const p of s) p[0] -= b.x0;
    const c = cloud(l); if (cl.some(q => apart(q, c) < .115 - tries * .000006)) continue; out.push(l); cl.push(c);
  }
  return out;
}
const first = (kind, seed) => ({ keys: KEYS, letters: kind === 'invented' ? invented(seed) : KEYS.map(k => copy(ROMAN[k])), same: KEYS.map((_, i) => i) });

/* an alphabet of your own: { letters: { A: [stroke, ...], ... } }. A stroke is an SVG path ("M0 1 L.4 0") or a list of points.
   y runs down from 0, the top line, to 1, the foot line. Tails may hang to about 1.3 and tall letters may reach about -.3 */
function path(d) {
  const T = d.match(/[a-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || [], out = []; let i = 0, c = '', x = 0, y = 0, sx = 0, sy = 0, cur = null; const n = () => { const v = +T[i++]; if (!isFinite(v)) throw Error(`This path breaks off or has a stray character: "${d}"`); return v; };
  if (/[^\s,\d.eE+\-MLHVQCZmlhvqcz]/.test(d)) throw Error(`Paths may only use M L H V Q C Z: "${d}"`);
  while (i < T.length) { if (/[a-z]/i.test(T[i])) c = T[i++]; else if (!c) throw Error(`A path starts with M: "${d}"`); const rel = c === c.toLowerCase(), u = c.toUpperCase(), X = v => rel ? x + v : v, Y = v => rel ? y + v : v;
    if (u === 'M') { x = X(n()); y = Y(n()); sx = x; sy = y; out.push(cur = [[x, y]]); c = rel ? 'l' : 'L'; continue; } if (!cur) throw Error(`A path starts with M: "${d}"`);
    if (u === 'L') { const a = X(n()), b = Y(n()); x = a; y = b; cur.push([x, y]); } else if (u === 'H') { x = X(n()); cur.push([x, y]); } else if (u === 'V') { y = Y(n()); cur.push([x, y]); } else if (u === 'Z') { x = sx; y = sy; cur.push([x, y]); c = ''; }
    else { const p = [[x, y]]; for (let k = 0; k < (u === 'Q' ? 2 : 3); k++) { const a = X(n()), b = Y(n()); p.push([a, b]); } for (let k = 1; k <= 14; k++) { let q = p; const t = k / 14; while (q.length > 1) q = q.slice(1).map((v, j) => [q[j][0] + (v[0] - q[j][0]) * t, q[j][1] + (v[1] - q[j][1]) * t]); cur.push(q[0]); } [x, y] = p[p.length - 1]; } }
  return out;
}
function tidy(strokes) { /* any strokes into the engine's kind: evenly spaced points, starting at the left edge, corners kept */
  const l = []; for (const q of strokes) { const s = q.filter((p, i) => !i || hyp(p[0] - q[i - 1][0], p[1] - q[i - 1][1]) > 1e-4).map(p => [p[0], p[1]]); if (!s.length) continue; if (lenOf(s) < .07) { l.push(fit([[s[0][0] - .04, s[0][1] - .02], [s[0][0] + .04, s[0][1] + .02]])); continue; }
    if (s.length > 2 && s.length < 9) { const out = [s[0]]; for (let i = 1; i < s.length; i++) { const m = Math.max(1, Math.round(hyp(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]) * 8)); for (let k = 1; k <= m; k++) out.push([s[i - 1][0] + (s[i][0] - s[i - 1][0]) * k / m, s[i - 1][1] + (s[i][1] - s[i - 1][1]) * k / m]); } l.push(out.length < 5 ? fit(out) : out); } else l.push(fit(s)); }
  if (l.length) { const b = box(l); for (const s of l) for (const p of s) p[0] -= b.x0; } return l;
}
function custom(spec) {
  const from = spec?.letters || spec, keys = [], letters = []; if (!from || typeof from !== 'object' || Array.isArray(from)) throw Error('An alphabet needs a "letters" object, such as { "letters": { "A": ["M0 1 L.4 0 L.8 1"] } }');
  for (const [name, v] of Object.entries(from)) { const key = name.toUpperCase(); if ([...key].length !== 1 || !key.trim()) throw Error(`"${name}" should be a single character`); if (keys.includes(key)) throw Error(`"${key}" appears twice`);
    const strokes = (Array.isArray(v) ? v : [v]).flatMap(q => { if (typeof q === 'string') return path(q); if (Array.isArray(q) && q.length && q.every(p => Array.isArray(p) && p.length > 1 && isFinite(p[0]) && isFinite(p[1]))) return [q.map(p => [+p[0], +p[1]])]; throw Error(`"${name}" has a stroke that is neither a path nor a list of [x, y] points`); });
    if (strokes.some(q => q.some(p => Math.abs(p[0]) > 4 || Math.abs(p[1]) > 4))) throw Error(`"${name}" is far too big. Letters are about 1 unit tall, from y = 0 (top) to y = 1 (foot)`);
    if (strokes.length > 12) throw Error(`"${name}" has more than 12 strokes`); const l = tidy(strokes); if (!l.length) throw Error(`"${name}" has no strokes`); keys.push(key); letters.push(l); }
  if (keys.length < 2 || keys.length > 80) throw Error(`An alphabet needs 2 to 80 letters; this has ${keys.length}`); return { keys, letters, same: keys.map((_, i) => i) };
}
const round = v => Math.round(v * 1000) / 1000;
const save = (f, keys) => ({ letters: Object.fromEntries(keys.map((k, i) => [k, f.letters[i].map(s => s.map(p => [round(p[0]), round(p[1])]))])) });
/* words as letter numbers. J, U and W fall back to I, V and VV, as Romans would have it; null is a letter this alphabet lacks */
function spell(text, keys) { const at = c => keys.indexOf(c), one = c => { if (at(c) >= 0) return [at(c)]; const bare = c.normalize('NFD')[0]; if (at(bare) >= 0) return [at(bare)]; const alt = { J: 'I', U: 'V', W: 'VV', V: 'U', I: 'J' }[bare]; return alt && at(alt[0]) >= 0 ? [...alt].map(at) : [null]; }; return text.normalize('NFC').toUpperCase().trim().split(/\s+/).filter(Boolean).map(w => [...w].flatMap(one)); }

/* ---- one scribe copies the whole alphabet ---- */
const SAME = care => .034 + .034 * (1 - care) ** 2;
/* how often each letter is written, 0 to 1: the common ones wear down first */
const USE = [.8, .35, .5, .5, 1, .35, .3, .3, 1, .12, .5, .6, .7, .7, .45, .25, .7, .8, .8, .7, .2, .12, .12];
const inkOf = l => l.reduce((a, s) => a + lenOf(s), 0);
function scribe(prev, set, R, note, old = prev) {
  const S = SURFACES[set.on], { hurry, care } = set, letters = prev.letters.map(copy), same = [...prev.same], clouds = letters.map(l => cloud(l));
  const use = i => prev.keys && prev.keys !== KEYS ? USE[KEYS.indexOf(prev.keys[i])] ?? .4 : USE[i], order = letters.map((_, i) => i).sort(() => R() - .5), hot = .004 + .012 * (1 - care), dull = .115 + .06 * care;
  for (const i of order) {
    if (same[i] !== i || R() > .07 + use(i) * (.08 + .2 * hurry + .16 * (1 - care))) continue;
    const full = Math.max(.9, Math.min(2.1, inkOf(old.letters[i]) * (.985 - .03 * hurry)));
    const near = []; for (let j = 0; j < letters.length; j++) if (j !== i && same[j] === j) { const d = apart(clouds[i], clouds[j]); if (d < .27) near.push([d, j]); } near.sort((a, b) => a[0] - b[0]); near.length = Math.min(5, near.length);
    const leap = .028 + .03 * (1 - care), model = clouds[i], shelf = cloud(old.letters[i]), cost = (l, c) => { let v = effort(l, S, hurry, full) + shape(l) + (.15 + care) * (110 * apart(model, c) ** 2 + 95 * apart(shelf, c) ** 2); for (const [, j] of near) v += (.04 + 2.2 * care) * Math.exp(-((apart(c, clouds[j]) / dull) ** 2)); return v; };
    let cur = letters[i], cc = clouds[i], cv = cost(cur, cc); const start = cur.length, tries = Math.round(5 + 9 * (1 - care) + 4 * hurry);
    for (let t = 0; t < tries; t++) { const l = slip(copy(cur), R, S, hurry); if (l.some(s => s.some(p => !isFinite(p[0] + p[1])))) continue; const c = cloud(l); if (apart(model, c) > leap) continue; const v = cost(l, c); if (v < cv - hot * Math.log(1 - R()) * -1 || R() < Math.exp((cv - v) / hot) * .5) { cur = l; cc = c; cv = v; } }
    const b = box(cur); for (const s of cur) for (const p of s) p[0] -= b.x0; letters[i] = cur; clouds[i] = cc;
    if (cur.length < start) note?.({ type: 'join', i, from: start, to: cur.length });
  }
  /* two letters nobody can tell apart: a careful school marks one of them, a careless one loses it */
  for (let i = 0; i < letters.length; i++) for (let j = i + 1; j < letters.length; j++) {
    if (same[i] !== i || same[j] !== j || apart(clouds[i], clouds[j]) > SAME(care) || R() > .07) continue; /* a mix-up takes generations to become a habit */
    if (R() < .25 + care * .9) { const b = box(letters[j]), up = b.y0 > .02 || R() < .5, m = b.w / 2, y = up ? b.y0 - .16 : (b.y0 + b.y1) / 2;
      letters[j].push(up ? line(m - .1, y, m + .14, y - .05) : line(m - .22, y + .05, m + .22, y - .05)); clouds[j] = cloud(letters[j]); note?.({ type: 'mark', i, j }); }
    else { same[j] = i; for (let k = 0; k < same.length; k++) if (same[k] === j) same[k] = i; note?.({ type: 'lose', i, j }); }
  }
  for (let j = 0; j < same.length; j++) if (same[j] !== j) letters[j] = copy(letters[same[j]]);
  return { keys: prev.keys, letters, same };
}

/* ---- a school: a line of scribes, with the conditions it worked under and when they changed ---- */
const setAt = (sc, year) => { let s = sc.sets[0]; for (const q of sc.sets) if (q.year <= year) s = q; return s; };
/* begin (or begin again from a given year); then grow() writes one scribe's lifetime at a time, so a page can stay awake */
function begin(school, start, from = 0) {
  const f0 = Math.round(school.from / STEP), F = school.frames ||= []; school.log ||= [];
  if (!F[f0]) F[f0] = { keys: start.keys, letters: start.letters.map(copy), same: [...start.same] };
  const k = Math.max(f0, Math.min(F.length - 1, Math.round(from / STEP))); F.length = k + 1; school.log = school.log.filter(e => e.year <= k * STEP); return school;
}
function grow(school, seed) {
  const F = school.frames, k = F.length, f0 = Math.round(school.from / STEP); if (k >= FRAMES) return false;
  F[k] = scribe(F[k - 1], setAt(school, (k - 1) * STEP), rng(mix(seed, school.id * 7919, k)), e => school.log.push({ year: k * STEP, ...e }), F[Math.max(f0, k - 15)]); return true;
}
function run(school, start, seed, from = 0) { begin(school, start, from); while (grow(school, seed)); return school; }

/* ---- reading: how many of these letters would a reader of that other alphabet take for the right one? ---- */
function reads(theirs, mine) { const a = theirs.letters.map(l => cloud(l, 1)), b = mine.letters.map(l => cloud(l, 1)); return b.map((_, i) => { let best = 9, at = -1; for (let j = 0; j < a.length; j++) { const d = apart(b[i], a[j]); if (d < best) { best = d; at = j; } } return best < .13 && theirs.same[at] === theirs.same[i]; }); }
const alive = f => f.same.filter((s, i) => s === i).length;
const lifts = f => f.letters.reduce((a, l) => a + l.length, 0) / f.letters.length;

const api = { path, custom, tidy, save, spell, KEYS, YEARS, STEP, FRAMES, SURFACES, SAME, first, begin, grow, run, scribe, setAt, reads, alive, lifts, box, cloud, apart, effort, lenOf, rng, mix };
if (typeof module !== 'undefined') module.exports = api; else root.Script = api;
})(globalThis);
