{
const A = window.Atlas, { W, H, KM, END, STEP } = A, $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const cv = $('cv'), ctx = cv.getContext('2d'), chart = $('chart'), base = document.createElement('canvas');
const still = matchMedia('(prefers-reduced-motion: reduce)'), night = matchMedia('(prefers-color-scheme: dark)');
let mode = 'island', word = 'river', view = { z: 1, x: 0, y: 0 }, plan = null, plans = new Map(), ptrs = new Map(), moved = 0, trip = null, puzzles = null, quiz = { i: 0, back: 0, pick: -1, read: 0, tried: 0 };
let w = null, geo = null, year = END, sel = null, playing = false, last = 0, yf = END, hits = [];

const INK = {
  day: { land: [242, 220, 156], high: [214, 176, 112], wood: [176, 192, 118], shoal: [168, 220, 236], mid: [214, 239, 246], deep: [255, 255, 255], line: '#1b1b20', soft: 'rgba(110,78,30,.34)', river: '#1c7fa6', tree: '#5d7d3a', field: '#fff3c4', furrow: 'rgba(150,110,40,.5)', road: '#7a3b1e', halo: 'rgba(250,238,200,.86)', sea: '#2b6f8c', mag: '#b0126b', dot: '#ffffff', tones: ['#e2574c', '#3f7fbf', '#e0a21b', '#6b4fa0', '#2f9e7d', '#c2569b', '#7a5a3a', '#4c4c55', '#8fae2e', '#46b8c9', '#f08a4b', '#a9a2b8'], roof: '#8c3b22', roof2: '#a5502f', gone: 'rgba(90,60,30,.55)', street: '#fdf6df', wall: '#3a3a40' },
  night: { land: [74, 66, 39], high: [112, 96, 60], wood: [55, 72, 42], shoal: [28, 70, 88], mid: [18, 47, 61], deep: [11, 28, 38], line: '#e9e4d3', soft: 'rgba(230,205,150,.22)', river: '#6cc3e0', tree: '#8fb06a', field: '#7d6c37', furrow: 'rgba(240,215,150,.35)', road: '#e2a176', halo: 'rgba(40,36,22,.82)', sea: '#7fb6c9', mag: '#f277b9', dot: '#1b1b14', tones: ['#ff8a7d', '#7db8f0', '#f2c458', '#b49be6', '#6fd0ae', '#ee93cc', '#c9a27c', '#b9b9c4', '#c3dc6a', '#6fdbe8', '#ffb07a', '#8a8398'], roof: '#d98a62', roof2: '#c4744c', gone: 'rgba(230,200,150,.45)', street: '#2b2718', wall: '#d9d6cc' },
};
const dark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : night.matches; };
const K = () => INK[dark() ? 'night' : 'day'];

/* ---- shapes that do not change with the year */
function contour(field, level, W = A.W, H = A.H) {                        // marching squares, joined into smooth paths
  const seg = new Map(), key = (x, y) => Math.round(x * 64) * 100000 + Math.round(y * 64);
  const add = (a, b) => { for (const [p, q] of [[a, b], [b, a]]) { const k = key(...p); if (!seg.has(k)) seg.set(k, { p, to: [] }); seg.get(k).to.push(key(...q)); } };
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const a = field[y * W + x] - level, b = field[y * W + x + 1] - level, c = field[(y + 1) * W + x + 1] - level, d = field[(y + 1) * W + x] - level;
    const m = (a > 0) | (b > 0) << 1 | (c > 0) << 2 | (d > 0) << 3; if (!m || m === 15) continue;
    const T = [x + a / (a - b), y], R = [x + 1, y + b / (b - c)], B = [x + d / (d - c), y + 1], Lf = [x, y + a / (a - d)];
    ({ 1: () => add(Lf, T), 2: () => add(T, R), 3: () => add(Lf, R), 4: () => add(R, B), 5: () => { add(Lf, T); add(R, B); }, 6: () => add(T, B), 7: () => add(Lf, B), 8: () => add(B, Lf), 9: () => add(B, T), 10: () => { add(T, R); add(B, Lf); }, 11: () => add(B, R), 12: () => add(R, Lf), 13: () => add(R, T), 14: () => add(T, Lf) })[m]();
  }
  const path = new Path2D(), used = new Set();
  for (const [k0] of seg) {
    if (used.has(k0)) continue; const pts = []; let k = k0;
    while (k !== undefined && !used.has(k)) { used.add(k); const n = seg.get(k); pts.push(n.p); k = n.to.find(t => !used.has(t)); }
    if (pts.length < 6) continue; const closed = seg.get(k0).to.length > 1;
    curve(path, pts, closed);
  }
  return path;
}
function curve(path, p, closed) {
  const n = p.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (closed) { const s = mid(p[n - 1], p[0]); path.moveTo(...s); for (let i = 0; i < n; i++) path.quadraticCurveTo(...p[i], ...mid(p[i], p[(i + 1) % n])); path.closePath(); }
  else { path.moveTo(...p[0]); for (let i = 1; i < n - 1; i++) path.quadraticCurveTo(...p[i], ...mid(p[i], p[i + 1])); path.lineTo(...p[n - 1]); }
}
const smooth = (cells, k = 2) => { let p = cells.map(c => [c % W, (c / W) | 0]); while (k--) p = p.map((q, i) => i && i < p.length - 1 ? [(p[i - 1][0] + 2 * q[0] + p[i + 1][0]) / 4, (p[i - 1][1] + 2 * q[1] + p[i + 1][1]) / 4] : q); return p; };

function survey() {
  const L = w.L, r = A.rng(w.seed + 77), f = Float32Array.from(L.h, (v, c) => L.land[c] ? Math.min(v, 12) : Math.max(v, -12));
  geo = { coast: contour(f, 0), contours: [], shoals: [], rivers: [], trees: [], depths: [] };
  const step = w.L.peak > 900 ? 150 : 100; for (let l = step; l < L.peak; l += step) geo.contours.push(contour(L.h, l));
  for (const d of [-10, -30]) geo.shoals.push(contour(L.h, d));
  for (const v of L.rivers) { if (v.len < 5) continue; const p = smooth(v.path), parts = [], n = Math.max(1, Math.round(p.length / 9)); for (let i = 0; i < n; i++) { const a = Math.floor(i * (p.length - 1) / n), b = Math.floor((i + 1) * (p.length - 1) / n), q = new Path2D(); curve(q, p.slice(a, b + 1), false); parts.push([q, Math.min(1.5, .22 + Math.sqrt(L.flow[v.path[b]] || v.flow) / 62)]); } geo.rivers.push(parts); }
  for (const c of L.cells) if (L.forest[c] > .3 && r() < L.forest[c] * .15) geo.trees.push({ c, x: c % W + r() - .5, y: ((c / W) | 0) + r() - .5, pine: L.h[c] >= 170, s: .75 + r() * .5 });
  geo.trees.sort((a, b) => a.y - b.y);
  for (let y = 9; y < H - 6; y += 13) for (let x = 9; x < W - 6; x += 17) { const X = Math.round(x + r() * 9 - 4), Y = Math.round(y + r() * 7 - 3), c = Y * W + X; if (!L.land[c] && L.dist[c] > 4 && r() < .75) geo.depths.push({ x: X, y: Y, d: Math.round(-L.h[c]) }); }
  geo.roads = w.roads.map(q => { if (!q.path.length) return null; const p = new Path2D(); curve(p, smooth(q.path, 3), false); return p; });
  tint();
}
function tint() {                                       // the printed ground: colour by height, shaded from the north-west
  const L = w.L, k = K(), Z = 3; base.width = W * Z; base.height = H * Z; const g = base.getContext('2d'), im = g.createImageData(W * Z, H * Z), D = im.data;
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], at = (F, x, y) => F[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))];
  const bi = (F, x, y) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b; return (at(F, a, b) * (1 - u) + at(F, a + 1, b) * u) * (1 - v) + (at(F, a, b + 1) * (1 - u) + at(F, a + 1, b + 1) * u) * v; };
  for (let j = 0; j < H * Z; j++) for (let i = 0; i < W * Z; i++) {
    const x = i / Z, y = j / Z, h = bi(L.h, x, y), o = (j * W * Z + i) * 4; let c;
    if (h > 0) { const s = ((bi(L.h, x + .7, y) - bi(L.h, x - .7, y)) + (bi(L.h, x, y + .7) - bi(L.h, x, y - .7))) / 1.4, sh = Math.max(-1, Math.min(1, -s / 60)); c = mix(mix(k.land, k.high, Math.min(1, h / 900)), k.wood, Math.min(.62, bi(L.forest, x, y) * .62)); const f = 1 + sh * (sh < 0 ? .4 : .14); c = c.map(v => v * f); }
    else c = h > -10 ? k.shoal : h > -30 ? k.mid : k.deep;
    D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; D[o + 3] = 255;
  }
  g.putImageData(im, 0, 0);
}

/* the country nearest each town, worked out again only when a town is founded or abandoned */
let landKey = '', landOf = new Map();
function lands(live) {
  const key = w.seed + ':' + live.map(t => t.id).join(); if (key === landKey) return landOf; landKey = key; landOf = new Map();
  for (const c of w.L.cells) { const x = c % W, y = (c / W) | 0; let b = -1, bd = 169; for (const t of live) { const d = (t.x - x) ** 2 + (t.y - y) ** 2; if (d < bd) { bd = d; b = t.id; } } if (b < 0) continue; if (!landOf.has(b)) landOf.set(b, new Path2D()); landOf.get(b).rect(x - .5, y - .5, 1, 1); }
  return landOf;
}
/* A form keeps one colour for all 900 years, so playback does not flicker. */
let toneKey = '', toneOf = new Map();
const groups = y => word === '*' ? w.dialects(y).map(q => ({ form: String(q.lead), ids: q.ids })) : w.wordMap(word, y);
function toneIx(form) {
  const key = w.seed + word, N = 12;
  if (key !== toneKey) {                                 // forms heard in the same year get different colours for as long as there are enough
    toneKey = key; toneOf = new Map(); const seen = new Array(N).fill(0);
    for (let y = END; y >= 0; y -= 10) { const f = groups(y), taken = new Set(f.map(q => toneOf.get(q.form))); for (const q of f) if (!toneOf.has(q.form)) { let b = 0, bs = 1e9; for (let c = 0; c < N; c++) { const v = (taken.has(c) ? 1000 : 0) + seen[c] * 20 + c; if (v < bs) { bs = v; b = c; } } toneOf.set(q.form, b); taken.add(b); seen[b]++; } }
  }
  if (!toneOf.has(form)) toneOf.set(form, toneOf.size % N); return toneOf.get(form);
}

/* ---- the chart in a given year */
const popAt = t => t.pops[Math.min(t.pops.length - 1, Math.round(year / STEP))] || 0;
const exists = t => t.founded <= year, gone = t => t.dead && t.dead <= year;
const seenYear = o => w.towns[o.by].founded;
const same = (a, b) => !!a && !!b && a.kind === b.kind && a.i === b.i;

function draw() {
  if (!w || !geo) return; if (mode === 'plan') return drawPlan(); const cw = chart.clientWidth, ch = chart.clientHeight; if (!cw) return;
  const dpr = Math.min(2, devicePixelRatio || 1), s = cw / W * view.z, k = K(), L = w.L, small = cw < 560, near = view.z > 1.6 || !small;
  if (cv.width !== Math.round(cw * dpr)) { cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); }
  const map = () => ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * (s / 2 - view.x), dpr * (s / 2 - view.y)), page = () => ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const at = (x, y) => [(x + .5) * s - view.x, (y + .5) * s - view.y];
  page(); ctx.imageSmoothingEnabled = true; ctx.drawImage(base, -view.x, -view.y, cw * view.z, ch * view.z);
  map(); ctx.lineJoin = ctx.lineCap = 'round';
  const live = w.towns.filter(t => exists(t) && !gone(t));

  // ploughland spreads and the woods draw back as a town grows
  const reach = live.map(t => ({ t, r: 1.2 + Math.sqrt(popAt(t)) * .115 })), fields = [];
  const worked = c => { const x = c % W, y = (c / W) | 0; return reach.some(q => { const d = Math.hypot(q.t.x - x, q.t.y - y); return d < q.r; }); };
  for (const c of L.cells) if ((c % W) % 2 === 0 && ((c / W) | 0) % 2 === 0 && L.farm[c] > .32 && worked(c)) fields.push(c);
  ctx.fillStyle = k.field; for (const c of fields) ctx.fillRect(c % W - .9, ((c / W) | 0) - .9, 1.8, 1.8);
  ctx.strokeStyle = k.furrow; ctx.lineWidth = .16; ctx.beginPath();
  for (const c of fields) { const x = c % W, y = (c / W) | 0, up = (x * 7 + y * 13) % 4 < 2; for (const o of [-.45, .15, .75]) up ? (ctx.moveTo(x + o, y - .8), ctx.lineTo(x + o, y + .8)) : (ctx.moveTo(x - .8, y + o), ctx.lineTo(x + .8, y + o)); } ctx.stroke();
  ctx.strokeStyle = k.soft; ctx.lineWidth = .22; for (const p of geo.contours) ctx.stroke(p);
  ctx.strokeStyle = k.sea; ctx.globalAlpha = .45; ctx.lineWidth = .2; ctx.setLineDash([1.2, 1]); for (const p of geo.shoals) ctx.stroke(p); ctx.setLineDash([]); ctx.globalAlpha = 1;
  ctx.strokeStyle = k.river; for (const v of geo.rivers) for (const [p, lw] of v) { ctx.lineWidth = Math.max(lw, .55 / s); ctx.stroke(p); }
  ctx.strokeStyle = k.line; ctx.lineWidth = Math.max(.42, 1 / s); ctx.stroke(geo.coast);
  const jr = trip && sel && sel.kind === 'town' && trip.a === sel.i && w.journey(trip.a, trip.b, year); if (jr) { ctx.strokeStyle = k.mag; ctx.lineWidth = Math.max(1, 2.6 / s); ctx.globalAlpha = .85; for (const l of jr.runs) { const p = new Path2D(); curve(p, smooth(l.path, 3), false); ctx.setLineDash(l.sea ? [2.4, 1.6] : []); ctx.stroke(p); } ctx.setLineDash([]); ctx.globalAlpha = 1; }
  if (sel && sel.kind === 'river') { const v = w.rivers[sel.i], p = new Path2D(); curve(p, smooth(v.path), false); ctx.strokeStyle = k.mag; ctx.lineWidth = 1.1; ctx.stroke(p); }
  ctx.strokeStyle = k.tree; ctx.fillStyle = k.tree; ctx.lineWidth = .22;
  for (const t of geo.trees) { if (!near && t.s < 1) continue; if (worked(t.c)) continue; const z = t.s * (small ? 1.5 : 1); ctx.beginPath(); if (t.pine) { ctx.moveTo(t.x, t.y - 1.5 * z); ctx.lineTo(t.x + .55 * z, t.y); ctx.lineTo(t.x - .55 * z, t.y); ctx.fill(); } else { ctx.arc(t.x, t.y - .8 * z, .56 * z, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(t.x, t.y - .4 * z); ctx.lineTo(t.x, t.y + .3 * z); ctx.stroke(); } }
  ctx.strokeStyle = k.road; w.roads.forEach((q, i) => { if (q.year > year || !geo.roads[i]) return; const dead = gone(w.towns[q.a]) || gone(w.towns[q.b]); ctx.globalAlpha = dead ? .45 : 1; ctx.strokeStyle = q.sea ? k.sea : k.road; ctx.setLineDash(q.sea ? [1.6, 1.6] : dead ? [1, 1.4] : []); ctx.lineWidth = Math.max(.42, 1.1 / s); ctx.stroke(geo.roads[i]); }); ctx.setLineDash([]); ctx.globalAlpha = 1;

  const forms = mode === 'words' ? groups(year) : null, tone = new Map(); if (forms) { forms.forEach((f, i) => f.ids.forEach(id => tone.set(id, { c: k.tones[toneIx(f.form)], form: f.form }))); ctx.globalAlpha = dark() ? .4 : .34; for (const [id, path] of lands(live)) { ctx.fillStyle = tone.get(id).c; ctx.fill(path); } ctx.globalAlpha = 1; }

  // lettering: biggest places first, each finding a clear spot or going without
  page(); hits = []; const boxes = [], hit = b => b.x < 3 || b.y < 3 || b.x + b.w > cw - 3 || b.y + b.h > ch - 3 || boxes.some(o => b.x < o.x + o.w && o.x < b.x + b.w && b.y < o.y + o.h && o.y < b.y + b.h);
  const text = (t, x, y, fill, halo) => { ctx.lineWidth = 3.5; ctx.strokeStyle = halo; ctx.strokeText(t, x, y); ctx.fillStyle = fill; ctx.fillText(t, x, y); };
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  const seat = w.seatAt(year), rad = t => (small ? 2.2 : 2.6) + Math.sqrt(popAt(t)) / (small ? 34 : 24);
  const order = w.towns.map((t, i) => ({ t, i })).filter(q => exists(q.t)).sort((a, b) => same(sel, { kind: 'town', i: b.i }) - same(sel, { kind: 'town', i: a.i }) || (b.i === seat) - (a.i === seat) || popAt(b.t) - popAt(a.t));
  for (const { t } of order) { const [x, y] = at(t.x, t.y), q = gone(t) ? 4 : rad(t) + 1; boxes.push({ x: x - q, y: y - q, w: 2 * q, h: 2 * q }); }
  for (const { t, i } of order) {
    const [x, y] = at(t.x, t.y), dead = gone(t), q = dead ? 3.5 : rad(t); if (x < -20 || y < -20 || x > cw + 20 || y > ch + 20 || (forms && dead)) continue; const on = same(sel, { kind: 'town', i }); hits.push({ kind: 'town', i, x, y });
    ctx.lineWidth = 1.5; ctx.strokeStyle = ctx.fillStyle = k.line;
    if (dead) { ctx.beginPath(); ctx.moveTo(x - q, y - q); ctx.lineTo(x + q, y + q); ctx.moveTo(x + q, y - q); ctx.lineTo(x - q, y + q); ctx.stroke(); }
    else { ctx.beginPath(); ctx.arc(x, y, q, 0, 7); ctx.fillStyle = forms ? tone.get(i).c : k.dot; ctx.fill(); ctx.stroke(); if (!forms && (i === seat || popAt(t) > 2500)) { ctx.beginPath(); ctx.arc(x, y, q * .45, 0, 7); ctx.fillStyle = k.line; ctx.fill(); } }
    if (on) { ctx.beginPath(); ctx.arc(x, y, q + 5, 0, 7); ctx.strokeStyle = k.mag; ctx.lineWidth = 2.5; ctx.stroke(); }
    const size = small ? 13 : 13 + Math.min(5, Math.sqrt(popAt(t)) / 16), name = forms && word !== '*' ? tone.get(i).form : w.nameAt(t.name, dead ? Math.min(year, t.dead) : year);
    ctx.font = `${forms && word !== '*' ? 'italic 400' : i === seat ? 700 : 400} ${size}px "Libre Caslon Text",Georgia,serif`; const tw = ctx.measureText(name).width, th = size * 1.1, g = q + 4;
    const spots = [[x + g, y - th / 2], [x - g - tw, y - th / 2], [x - tw / 2, y - g - th], [x - tw / 2, y + g], [x + g * .7, y - g * .7 - th], [x + g * .7, y + g * .7], [x - g * .7 - tw, y - g * .7 - th], [x - g * .7 - tw, y + g * .7]];
    // the capital and the chosen place always get their name: further off with a leader line if it is crowded
    if (i === seat || on) for (const o of [14, 26, 38, 50, 62]) spots.push([x - tw / 2, y + g + o, 1], [x - tw / 2, y - g - th - o, 1], [x + g + o, y + g + o / 2, 1], [x - g - o - tw, y + g + o / 2, 1], [x + g + o, y - g - th - o / 2, 1], [x - g - o - tw, y - g - th - o / 2, 1]);
    for (const [lx, ly, lead] of spots) {
      const b = { x: lx - 1, y: ly, w: tw + 2, h: th }; if (hit(b)) continue;
      if (lead) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(Math.max(b.x, Math.min(b.x + b.w, x)), ly > y ? ly : ly + th); ctx.strokeStyle = on ? k.mag : k.line; ctx.lineWidth = 1; ctx.stroke(); } boxes.push(b); ctx.globalAlpha = dead ? .7 : 1; text(name, lx, ly + th / 2, on ? k.mag : k.line, k.halo); ctx.globalAlpha = 1; hits.push({ kind: 'town', i, box: b }); break;
    }
  }
  if (!forms) w.peaks.forEach((p, i) => {
    if (seenYear(p) > year) return; const [x, y] = at(p.x, p.y), on = same(sel, { kind: 'peak', i }), q = small ? 4 : 5; hits.push({ kind: 'peak', i, x, y });
    ctx.beginPath(); ctx.moveTo(x, y - q); ctx.lineTo(x + q, y + q * .7); ctx.lineTo(x - q, y + q * .7); ctx.closePath(); ctx.fillStyle = on ? k.mag : k.line; ctx.fill();
    ctx.font = '400 13px "Libre Caslon Text",Georgia,serif'; const name = `${w.nameAt(p.name, year)} ${p.h}`, tw = ctx.measureText(name).width;
    for (const [lx, ly] of [[x + q + 3, y - 7], [x - q - 3 - tw, y - 7], [x - tw / 2, y - q - 16], [x - tw / 2, y + q + 1]]) { const b = { x: lx, y: ly, w: tw, h: 14 }; if (hit(b)) continue; boxes.push(b); text(name, lx, ly + 7, on ? k.mag : k.line, k.halo); hits.push({ kind: 'peak', i, box: b }); break; }
  });
  // river names lie along the water
  ctx.textAlign = 'center';
  if (!forms) w.rivers.forEach((v, i) => {
    if (seenYear(v) > year) return; ctx.font = 'italic 400 14px "Libre Caslon Text",Georgia,serif'; const name = w.nameAt(v.name, year), tw = ctx.measureText(name).width, p = smooth(v.path, 3).map(q => at(q[0], q[1])), span = Math.ceil(tw / s * .9), on = same(sel, { kind: 'river', i });
    for (let j = 0; j < p.length; j += 3) hits.push({ kind: 'river', i, x: p[j][0], y: p[j][1], weak: true });
    const tries = []; for (let a = 0; a + span < p.length; a += 2) { const A0 = p[a], B = p[a + span], M = p[a + (span >> 1)], d = Math.hypot(B[0] - A0[0], B[1] - A0[1]); if (d < tw * .7) continue; tries.push({ bend: Math.hypot(M[0] - (A0[0] + B[0]) / 2, M[1] - (A0[1] + B[1]) / 2), A0, B, M }); }
    tries.sort((a, b) => a.bend - b.bend);
    let placed = false;
    for (const { A0, B } of tries.slice(0, 16)) {
      let an = Math.atan2(B[1] - A0[1], B[0] - A0[0]); if (an > Math.PI / 2) an -= Math.PI; if (an < -Math.PI / 2) an += Math.PI;
      const cx = (A0[0] + B[0]) / 2 + Math.sin(an) * 10, cy = (A0[1] + B[1]) / 2 - Math.cos(an) * 10, bs = []; for (let q = -tw / 2 + 5; q <= tw / 2 - 4; q += 9) bs.push({ x: cx + Math.cos(an) * q - 6, y: cy + Math.sin(an) * q - 6, w: 12, h: 12 });
      if (bs.some(hit)) continue; boxes.push(...bs); ctx.save(); ctx.translate(cx, cy); ctx.rotate(an); text(name, 0, 0, on ? k.mag : k.sea, k.halo); ctx.restore(); placed = true; break;
    }
    for (let j = 2; j < p.length && !placed; j += 3) for (const sd of [1, -1]) { const lx = p[j][0] + sd * (tw / 2 + 7), b = { x: lx - tw / 2, y: p[j][1] - 8, w: tw, h: 16 }; if (placed || hit(b)) continue; boxes.push(b); text(name, lx, p[j][1], on ? k.mag : k.sea, k.halo); hits.push({ kind: 'river', i, box: b }); placed = true; }
  });
  // soundings and the scale go in whatever sea is left
  const barKm = view.z > 3 ? 2 : view.z > 1.8 ? 5 : 10, bw = barKm / KM * s, bx = cw - bw - 22, by = ch - 20; boxes.push({ x: bx - 14, y: by - 24, w: bw + 34, h: 42 });
  ctx.fillStyle = k.line; ctx.strokeStyle = k.line; ctx.lineWidth = 1; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.rect(bx + i * bw / 5, by, bw / 5, 5); if (i % 2 === 0) ctx.fill(); ctx.stroke(); } ctx.font = '13px "Alegreya Sans",sans-serif'; ctx.fillText('0', bx, by - 9); ctx.fillText(`${barKm} km`, bx + bw, by - 9);
  ctx.fillStyle = k.sea; ctx.font = '13px "Alegreya Sans",sans-serif'; ctx.globalAlpha = .8;
  if (!small) for (const d of geo.depths) { const [x, y] = at(d.x, d.y), b = { x: x - 11, y: y - 8, w: 22, h: 16 }; if (!hit(b)) ctx.fillText(d.d, x, y); } ctx.globalAlpha = 1;
}

/* ---- a town, street by street */
function field(p) {                                     // the ground under a plan, drawn once and kept
  const Z = 6, gw = p.PW / Z, gh = p.PH / Z, c = document.createElement('canvas'); c.width = gw; c.height = gh; const g = c.getContext('2d'), im = g.createImageData(gw, gh), D = im.data, k = K(), hex = q => [1, 3, 5].map(i => parseInt(q.slice(i, i + 2), 16)), rv = hex(k.river), trees = [], plots = [], r = A.rng(w.seed * 7 + p.id);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const x = (i + .5) * Z - p.PW / 2, y = (j + .5) * Z - p.PH / 2, sh = p.shore(x, y), o = (j * gw + i) * 4; let q; if (sh < 0) q = sh > -2.2 ? k.shoal : k.mid; else { const s = (p.height(x + 60, y) - p.height(x - 60, y) + p.height(x, y + 60) - p.height(x, y - 60)) / 60, f = 1 - Math.max(-.2, Math.min(.3, s * .16)); q = k.land.map(v => v * f); } D[o] = q[0]; D[o + 1] = q[1]; D[o + 2] = q[2]; D[o + 3] = 255; }
  g.putImageData(im, 0, 0);
  const sg = new Map(); for (const h of p.houses) sg.set(Math.floor(h.x / 40) * 999 + Math.floor(h.y / 40), 1);
  const tilt = r() * 1.5; for (let a = -1100; a < 1100; a += 66) for (let b = -1100; b < 1100; b += 46) { const x = Math.cos(tilt) * a - Math.sin(tilt) * b, y = Math.sin(tilt) * a + Math.cos(tilt) * b, d = Math.hypot(x - p.market[0], y - p.market[1]); if (Math.abs(x) > 960 || Math.abs(y) > 660) continue; const ok = [[-30, -20], [30, -20], [30, 20], [-30, 20], [0, 0]].every(([u, v]) => p.dry(x + Math.cos(tilt) * u - Math.sin(tilt) * v, y + Math.sin(tilt) * u + Math.cos(tilt) * v, 6)); if (!ok) continue; plots.push({ x, y, d, kind: r(), lie: r() < .5, good: p.farm(x, y) > .3 }); }
  for (let n = 0; n < 1500; n++) { const x = (r() - .5) * p.PW, y = (r() - .5) * p.PH; if (r() < p.forest(x, y) * 1.3 && p.dry(x, y, 7)) trees.push({ x, y, d: Math.hypot(x - p.market[0], y - p.market[1]), s: 4 + r() * 3.5 }); }
  const ln = []; { const NX = 61, NY = 41, F = new Float32Array(NX * NY); let lo = 1e9, hi = 0; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const v = p.height((i - 30) * 30, (j - 20) * 30); F[j * NX + i] = v; lo = Math.min(lo, v); hi = Math.max(hi, v); } const st = hi - lo > 160 ? 20 : 10; for (let l = Math.max(st, Math.ceil(lo / st) * st); l < hi; l += st) ln.push(contour(F, l, NX, NY)); }
  return { c, tilt, plots, trees: trees.sort((a, b) => a.y - b.y), ln };
}
function drawPlan() {
  const cw = chart.clientWidth, ch = chart.clientHeight; if (!cw || !sel || sel.kind !== 'town') return; const dpr = Math.min(2, devicePixelRatio || 1), k = K(), t = w.towns[sel.i], small = cw < 560;
  if (cv.width !== Math.round(cw * dpr)) { cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); }
  if (!plans.has(sel.i)) plans.set(sel.i, window.Plan.makePlan(w, sel.i)); const p = plan = plans.get(sel.i), look = dark() ? 'gn' : 'gd', q = p[look] || (p[look] = field(p)), S = cw / p.PW * (small ? 1.25 : 1), T = (x, y) => [(x - cx) * S + cw / 2, (y - cy) * S + ch / 2];
  const lx = p.PW / 2 - cw / 2 / S, ly = p.PH / 2 - ch / 2 / S, cx = Math.max(-lx, Math.min(lx, p.market[0])), cy = Math.max(-ly, Math.min(ly, p.market[1]));
  const world = () => ctx.setTransform(dpr * S, 0, 0, dpr * S, dpr * (cw / 2 - cx * S), dpr * (ch / 2 - cy * S)), page = () => ctx.setTransform(dpr, 0, 0, dpr, 0, 0), line = (a, w0) => { ctx.lineWidth = w0; ctx.beginPath(); a.forEach((z, i) => i ? ctx.lineTo(...z) : ctx.moveTo(...z)); ctx.stroke(); };
  hits = []; world(); ctx.lineJoin = ctx.lineCap = 'round'; ctx.imageSmoothingEnabled = true; ctx.drawImage(q.c, -p.PW / 2, -p.PH / 2, p.PW, p.PH);
  const yr = Math.max(year, t.founded), st = p.state(yr), pop = popAt(t), farR = st.dead ? 0 : 130 + Math.sqrt(pop) * 11, hg = new Set(), near = (x, y) => hg.has(Math.round(x / 34) * 999 + Math.round(y / 34));
  for (const h of st.show) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) hg.add((Math.round(h.x / 34) + a) * 999 + Math.round(h.y / 34) + b);
  ctx.save(); ctx.strokeStyle = k.soft; ctx.lineWidth = 1 / 30; for (const l of q.ln) { ctx.save(); ctx.scale(30, 30); ctx.translate(-30, -20); ctx.stroke(l); ctx.restore(); } ctx.restore();
  for (const f of q.plots) { if (f.d > farR || !f.good || near(f.x, f.y) || near(f.x + 20, f.y) || near(f.x - 20, f.y)) continue; ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(q.tilt); ctx.fillStyle = f.kind < .28 ? `rgb(${k.wood})` : k.field; ctx.globalAlpha = .75; ctx.fillRect(-31, -21, 62, 42); ctx.globalAlpha = 1; ctx.strokeStyle = k.furrow; ctx.lineWidth = .8; ctx.beginPath(); if (f.kind >= .28) for (let i = -18; i < 30; i += 7) f.lie ? (i < 21 && (ctx.moveTo(-29, i), ctx.lineTo(29, i))) : (ctx.moveTo(i, -19), ctx.lineTo(i, 19)); ctx.stroke(); ctx.restore(); }
  ctx.strokeStyle = k.river; for (const v of p.rivers) line(v.pts, v.wide);
  ctx.fillStyle = k.tree; for (const z of q.trees) { if (z.d < farR * .95 || near(z.x, z.y)) continue; ctx.beginPath(); ctx.arc(z.x, z.y, z.s, 0, 7); ctx.fill(); }
  // streets, then houses in the order they were built
  const cut = p.streets.map((s, i) => st.ext[i] > 0 ? s.pts.slice(0, st.ext[i] + 1) : null);
  ctx.globalAlpha = st.dead ? .5 : 1; ctx.strokeStyle = k.furrow; cut.forEach((c, i) => c && line(c, p.streets[i].main ? 9.5 : 7)); ctx.fillStyle = k.furrow; ctx.beginPath(); ctx.arc(...p.market, 20.5, 0, 7); ctx.fill();
  ctx.strokeStyle = k.street; cut.forEach((c, i) => c && line(c, p.streets[i].main ? 7.5 : 5)); ctx.fillStyle = k.street; ctx.beginPath(); ctx.arc(...p.market, 19.5, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  if (p.wall && p.wall.from <= yr) { const g = p.wall.pts, n = g.length; ctx.strokeStyle = k.wall; ctx.globalAlpha = st.dead ? .5 : 1; for (let i = 0; i < n; i++) { const a = g[i], b = g[(i + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (!p.dry(a[0], a[1], 0) || !p.dry(b[0], b[1], 0)) continue; if (cut.some((c, j) => c && p.streets[j].main && c.some(z => Math.hypot(z[0] - m[0], z[1] - m[1]) < Math.hypot(a[0] - b[0], a[1] - b[1]) / 2 + 2))) { for (const z of [a, b]) { ctx.fillStyle = k.wall; ctx.fillRect(z[0] - 4, z[1] - 4, 8, 8); } continue; } line([a, b], 4); } ctx.globalAlpha = 1; }
  st.show.forEach((h, i) => { ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.ang); if (i < st.full) { ctx.fillStyle = k.roof; ctx.fillRect(-h.a / 2, -h.b / 2, h.a, h.b); ctx.fillStyle = k.roof2; ctx.fillRect(-h.a / 2, -h.b / 2, h.a, h.b / 2); } else { ctx.strokeStyle = k.gone; ctx.lineWidth = 1; ctx.strokeRect(-h.a / 2, -h.b / 2, h.a, h.b); } ctx.restore(); });
  const labels = []; const mark = (x, y, s) => labels.push([x, y, s]);
  if (p.quay && p.quay.from <= yr && !st.dead) { const n = Math.min(4, 1 + Math.floor(pop / 1400)), z = p.quay, ox = Math.cos(z.out), oy = Math.sin(z.out); for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 42, x = z.x - oy * o, y = z.y + ox * o; ctx.strokeStyle = k.road; line([[x - ox * 14, y - oy * 14], [x + ox * 40, y + oy * 40]], 5); if ((i * 7 + yr / 5) % 3 < 2) { ctx.save(); ctx.translate(x + ox * 26 - oy * 11, y + oy * 26 + ox * 11); ctx.rotate(z.out); ctx.fillStyle = k.line; ctx.beginPath(); ctx.moveTo(13, 0); ctx.quadraticCurveTo(4, 5.5, -11, 4); ctx.lineTo(-11, -4); ctx.quadraticCurveTo(4, -5.5, 13, 0); ctx.fill(); ctx.restore(); } } mark(z.x + ox * 58, z.y + oy * 58, 'Quay'); }
  if (p.mill && p.mill.from <= yr && !st.dead) { const z = p.mill; ctx.save(); ctx.translate(z.x, z.y); ctx.rotate(z.ang); ctx.fillStyle = k.wall; ctx.fillRect(-8, -5, 16, 10); ctx.restore(); mark(z.x, z.y - 16, 'Mill'); }
  if (w.seatAt(yr) === sel.i && !st.dead) { const [x, y] = p.market; ctx.fillStyle = k.mag; ctx.fillRect(x - 11, y - 7, 22, 14); mark(x, y - 32, 'Assembly hall'); } else if (pop > 250) mark(p.market[0], p.market[1] - 30, 'Market');
  page(); ctx.textBaseline = 'middle'; const boxes = [], put = (s, x, y, font, fill, tries, al = .5) => { ctx.font = font; const tw = ctx.measureText(s).width; for (const [dx, dy] of tries) { const bx = Math.max(6, Math.min(cw - tw - 6, x + dx - tw * al)), by = Math.max(6, Math.min(ch - 22, y + dy - 8)); if (boxes.some(b => bx < b[0] + b[2] && b[0] < bx + tw && by < b[1] + 17 && b[1] < by + 17)) continue; boxes.push([bx, by, tw]); ctx.textAlign = 'left'; ctx.lineWidth = 4; ctx.strokeStyle = k.halo; ctx.strokeText(s, bx, by + 8); ctx.fillStyle = fill; ctx.fillText(s, bx, by + 8); return [bx, by, tw]; } };
  const serif = '"Libre Caslon Text",Georgia,serif'; boxes.push([cw - 170, ch - 40, 170]);
  for (const e of p.exits) { if (e.year > yr) continue; for (const o of e.to) { const b = w.towns[o]; if (b.founded > yr || gone(b)) continue; const [x, y] = T(e.x, e.y), s = `to ${w.nameAt(b.name, yr)}`, at = put(s, Math.max(0, Math.min(cw, x)), Math.max(0, Math.min(ch, y)), `400 14px ${serif}`, k.line, [[0, 0], [0, 18], [0, -18], [0, 36], [0, -36]]); if (at) hits.push({ kind: 'town', i: o, box: { x: at[0], y: at[1], w: at[2], h: 17 } }); } }
  for (const [x, y, s] of labels) { const [a, b] = T(x, y); put(s, a, b, '700 14px "Alegreya Sans",sans-serif', k.line, [[0, 0], [0, -16], [0, 18], [50, 0], [-50, 0]]); }
  for (const v of p.rivers) { const i = w.rivers.findIndex(z => z.id === v.id); if (i < 0 || seenYear(w.rivers[i]) > yr) continue; const m = v.pts.filter(z => { const [a, b] = T(...z); return a > 60 && a < cw - 60 && b > 20 && b < ch - 30; }); if (!m.length) continue; const [a, b] = T(...m[Math.floor(m.length * .3)]); put(w.nameAt(w.rivers[i].name, yr), a, b, `italic 400 15px ${serif}`, k.sea, [[0, -14], [0, 16], [40, 0], [-40, 0]]); }
  put(w.nameAt(t.name, st.dead ? t.dead : yr), 14, 18, `400 22px ${serif}`, k.line, [[0, 0]], 0);
  const bw = 200 * S, bx = cw - bw - 20, by = ch - 18; ctx.fillStyle = ctx.strokeStyle = k.line; ctx.lineWidth = 1; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.rect(bx + i * bw / 4, by, bw / 4, 5); if (i % 2 === 0) ctx.fill(); ctx.stroke(); } ctx.font = '13px "Alegreya Sans",sans-serif'; ctx.textAlign = 'right'; ctx.fillText('200 m', bx + bw, by - 9);
}
cv.addEventListener('click', e => { if (mode !== 'plan') return; const h = under(e); if (h) pick({ kind: 'town', i: h.i }); });

/* ---- words around the chart */
const G = A.GLOSS, num = n => n.toLocaleString('en-US');
const link = (kind, i, label) => `<button class="link" data-k="${kind}" data-i="${i}">${esc(label)}</button>`;
const town = (i, y) => link('town', i, w.nameAt(w.towns[i].name, y));
const thing = o => o.kind === 'town' ? w.towns[o.i] : o.kind === 'river' ? w.rivers[o.i] : w.peaks[o.i];
const means = n => n.person ? `${n.person}’s home` : `${G[n.mod]} ${G[n.head]}`;
function tell(e) {
  const y = e.year, T = i => town(i, y), riv = id => { const i = w.rivers.findIndex(v => v.id === id); return link('river', i, w.nameAt(w.rivers[i].name, y)); };
  switch (e.type) {
    case 'landing': return `The first boats land and ${T(0)} is founded. The settlers call the island ${esc(w.nameAt(w.island, 0))}, “${esc(means(w.island))}”.`;
    case 'found': return `Families ${e.sea ? 'sail' : 'walk'} from ${T(e.from)} and found ${T(e.t)}, “${esc(means(w.towns[e.t].name))}”.`;
    case 'bridge': return `The first bridge over the ${riv(e.river)}, on the road from ${T(e.a)} to ${T(e.b)}.`;
    case 'road': return `A direct road is cut between ${T(e.a)} and ${T(e.b)}.`;
    case 'plague': return `Plague comes ashore at ${T(e.t)} and spreads to ${e.hit - 1 === 0 ? 'no other town' : `${e.hit - 1} other town${e.hit === 2 ? '' : 's'}`}.`;
    case 'drought': return 'Twenty dry years begin. The lee side of the island suffers most.';
    case 'empty': return `The last people leave ${T(e.t)}${e.why === 'plague' ? ' after the plague' : e.why === 'drought' ? ', its wells dry' : ''}.`;
    case 'seat': return `The assembly moves from ${T(e.from)} to ${T(e.t)}, ${e.fled ? 'the old seat being empty' : 'now the larger town'}.`;
    case 'law': return `A new way of speaking starts in ${T(e.from)}: ${esc(e.say)}. ${e.ex ? `${esc(e.ex.a)} ${e.ex.year > y ? `turns into ${link('town', e.ex.t, e.ex.b)} by ${e.ex.year}` : `is now ${link('town', e.ex.t, e.ex.b)}`}. ` : ''}${e.took === e.of ? 'It will win over the whole island.' : `It will reach ${e.took} of today’s ${e.of} towns.`}`;
  }
}
const lived = o => w.life(o.name).filter(l => !o.dead || l.year <= o.dead), lastName = o => w.nameAt(o.name, o.dead || END); // a name stops changing when nobody is left to say it
function card() {
  if (!sel) return; const o = thing(sel), n = o.name, t = sel.kind === 'town', life = lived(o), y0 = n.year, early = y0 > year;
  const at = Math.max(year, y0), fresh = o.dead ? null : w.fresh(n), end = w.nameAt(n, END), dead = t && gone(o);
  const kids = t ? w.towns.map((q, i) => ({ q, i })).filter(k => k.q.parent === sel.i && k.q.founded <= year) : [];
  let s = `<h2 class="${sel.kind === 'river' ? 'water' : ''}">${esc(w.nameAt(n, dead ? o.dead : at))}</h2><button class="ear" data-hear="name" aria-label="Hear the name">Listen</button><p class="mean">“${esc(means(n))}”</p>`;
  if (early) s += `<p>${t ? `Not founded until ${y0}` : `Not named until ${y0}`}. <button class="link" data-y="${y0}">Go to that year</button></p>`;
  s += `<p>So called because ${esc(n.why)}. `;
  if (t) s += o.parent === null ? 'It was the first landing. ' : `Founded in ${y0} by families from ${town(o.parent, at)}. `;
  else s += `${sel.kind === 'river' ? `It runs ${Math.round(o.len * KM * 1.2)} km. ` : `It is ${num(o.h)} m high. `}Named by the people of ${town(o.by, at)}. `;
  if (kids.length) s += `Its people went on to found ${kids.map(k => town(k.i, at)).join(', ').replace(/, ([^,]*)$/, ' and $1')}.`;
  s += '</p>';
  if (t && !early) s += `<h3>${dead ? `Empty since ${o.dead}` : `${num(popAt(o))} people in ${year}`}</h3>${spark(o)}`;
  if (t && !early) s += `<p><button data-plan="${sel.i}">${mode === 'plan' ? 'Back to the island' : 'Open the town plan'}</button></p>`;
  if (t && !early && !dead) { const st = w.towns[w.seatAt(year)], odd = Object.keys(G).map(q => [q, w.say(q, o, year), w.say(q, st, year)]).filter(q => q[1] !== q[2]); s += `<h3>Local speech</h3><p>${st === o ? 'This is the seat of the assembly, and its speech is the measure for the others.' : !odd.length ? `They speak here just as they do in ${town(st.id, year)}.` : `Of the ${Object.keys(G).length} words in the list, ${odd.length} differ from ${town(st.id, year)}. ${odd.slice(0, 3).map(q => `“${esc(G[q[0]])}” is <i>${esc(q[1])}</i> here and <i>${esc(q[2])}</i> there`).join('; ')}.`}</p>`; }
  if (t && !early && !dead) s += travel(o);
  s += `<h3>How the name wore down</h3>${life.length > 1 ? '<p><button data-hear="life">Hear it change</button></p>' : ''}<ol class="life">${life.map(l => `<li class="${l.year > year ? 'later' : ''}"><time>${l.year}</time><b>${esc(l.form)}</b>${`<span>${l.say ? esc(l.say) : `coined from the words of the day${n.person ? '' : `: “${esc(G[n.mod])}” and “${esc(G[n.head])}”`}`}</span>`}</li>`).join('')}</ol>`;
  if (life.length === 1) s += `<p>${o.dead ? 'It was abandoned before the language could change it.' : 'No later change in the language has touched it.'}</p>`;
  if (fresh && fresh !== end && life.length > 1) s += `<p style="margin-top:10px">Coined afresh in ${END} from the same two words, it would be <b style="font:400 18px var(--serif)">${esc(fresh)}</b>.</p>`;
  $('card').innerHTML = s; $('find').value = `${sel.kind}:${sel.i}`;
}
/* where to, how long, and what you would hear on the way */
function travel(o) {
  const to = w.towns.map((t, i) => ({ t, i })).filter(q => q.i !== o.id && exists(q.t) && !gone(q.t)).map(q => ({ i: q.i, n: w.nameAt(q.t.name, year) })).sort((a, b) => a.n.localeCompare(b.n)), b = trip && trip.a === o.id && to.some(q => q.i === trip.b) ? trip.b : -1;
  if (!to.length) return '';
  let s = `<h3><label for="dest">Travel from here</label></h3><select id="dest"><option value="">Choose a town</option>${to.map(q => `<option value="${q.i}"${q.i === b ? ' selected' : ''}>to ${esc(q.n)}</option>`).join('')}</select>`; if (b < 0) return s;
  const j = w.journey(o.id, b, year); if (!j) return `${s}<p>No road or boat links them in ${year}.</p>`;
  const d = Math.round(j.days * 2) / 2, long = d < 1 ? 'less than a day' : d === 1 ? 'a day' : `${Math.floor(d) || ''}${d % 1 ? '½' : ''} days`, key = tripWord(j.stops.map(q => q.id).filter(i => !gone(w.towns[i])));
  s += `<p style="margin-top:8px">${Math.round(j.km)} km, ${long}${j.sea ? `, ${Math.round(j.sea)} km of it by boat` : ' on foot'}. ${key.n > 1 ? `Listen for “${esc(G[key.k])}” on the way:` : `The words stay the same all the way; “${esc(G[key.k])}”, for one:`}</p><ol class="stops">`;
  let was = ''; j.stops.forEach(({ id: i, sea }, n) => { const t = w.towns[i], ruin = gone(t), f = ruin ? 'empty now' : w.say(key.k, t, year); s += `<li>${sea ? '<span class="boat">by boat</span> ' : ''}${link('town', i, w.nameAt(t.name, ruin ? t.dead : year))} <i class="${!ruin && f !== was && n ? 'new' : ''}">${esc(f)}</i></li>`; if (!ruin) was = f; }); return s + '</ol>';
}
function tripWord(ids) { let b = { k: 'river', n: 0, c: 0 }; for (const k of Object.keys(G)) { const f = ids.map(i => w.say(k, w.towns[i], year)), n = new Set(f).size, c = f.filter((x, i) => i && x !== f[i - 1]).length; if (n > b.n || (n === b.n && c < b.c)) b = { k, n, c }; } return b; }
/* the same saying in the oldest speech, the capital's, and the dialect furthest from it */
function saying() {
  const st = w.towns[w.seatAt(year)], live = w.towns.filter(t => exists(t) && !gone(t)), far = live.map(t => [Object.keys(G).filter(q => w.say(q, t, year) !== w.say(q, st, year)).length, t]).sort((a, b) => b[0] - a[0])[0];
  const say = (t, y) => { const p = w.phrase(w.lore, t, y).join(', '); return p.charAt(0).toUpperCase() + p.slice(1) + '.'; }, row = (h, x) => `<dt>${h}</dt><dd>${esc(x)}</dd>`;
  $('lore').innerHTML = `“${esc(w.loreText)}”`;
  $('verse').innerHTML = row('In year 0', say(w.towns[0], 0)) + (year ? row(`In ${link('town', st.id, w.nameAt(st.name, year))}, year ${year}`, say(st, year)) : '') + (far[0] ? row(`In ${link('town', far[1].id, w.nameAt(far[1].name, year))}, the speech least like it`, say(far[1], year)) : '');
}
/* the name puzzle: always in the speech of year 900 unless the reader turns the years back */
function riddle() {
  if (!puzzles) puzzles = window.Puzzle.makePuzzles(w);
  const box = $('riddle'); if (!puzzles.length) { box.innerHTML = '<p>Too few names here are related for a puzzle. Try another island.</p>'; return; }
  const p = puzzles[quiz.i % puzzles.length], q = p.target, yr = END - quiz.back * 300, f = z => window.Puzzle.formAt(w, z, yr), done = quiz.pick >= 0, right = o => o[0] === q.mod && o[1] === q.head, say = (m, h) => `“${esc(`${G[m]} ${G[h]}`)}”`;
  let s = `<p class="ask"><b>${esc(f(q))}</b><span>${yr === END ? 'as said in year 900' : yr ? `as said in year ${yr}, or when it was founded` : 'as first coined'}</span></p><dl class="clues">${p.clues.map(c => `<div><dt>${esc(f(c))}</dt><dd>${say(c.mod, c.head)}</dd></div>`).join('')}</dl><div class="opts">${p.options.map((o, i) => `<button data-opt="${i}"${done ? ' disabled' : ''} class="${done && right(o) ? 'yes' : done && i === quiz.pick ? 'no' : ''}">${esc(`${G[o[0]]} ${G[o[1]]}`)}</button>`).join('')}</div>`;
  if (!done) s += `<p><button data-back="1"${yr ? '' : ' disabled'}>Turn the names back 300 years</button></p>`;
  else { const won = right(p.options[quiz.pick]), old = w.life(q.n).filter(l => l.year <= q.end); s += `<p role="status"><b>${won ? 'Yes.' : 'Not quite.'}</b> ${link(q.kind, q.i, window.Puzzle.formAt(w, q, END))} is ${say(q.mod, q.head)}. ${old.length > 1 ? `It wore down like this: ${old.map(l => `<i>${esc(l.form)}</i>`).join(' → ')}.` : 'It has not changed since it was coined.'}</p><p><button data-next="1" class="go">Next name</button></p>`; }
  if (quiz.tried) s += `<p class="tally">${quiz.read} of ${quiz.tried} read correctly.</p>`; box.innerHTML = s;
  $('order').textContent = w.G.headFirst ? 'In this language the describing word comes last: “dark haven” is said “haven dark”.' : 'In this language the describing word comes first, as in English.';
}
$('riddle').onclick = e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
  if (d.opt) { quiz.pick = +d.opt; const p = puzzles[quiz.i % puzzles.length], o = p.options[quiz.pick]; quiz.tried++; if (o[0] === p.target.mod && o[1] === p.target.head) quiz.read++; riddle(); $('riddle').querySelector('[data-next]').focus({ preventScroll: true }); }
  else if (d.back) { quiz.back++; riddle(); $('riddle').querySelector('[data-back]:not(:disabled),[data-opt]').focus({ preventScroll: true }); }
  else if (d.next) { quiz.i++; quiz.back = 0; quiz.pick = -1; riddle(); $('riddle').querySelector('[data-opt]').focus({ preventScroll: true }); }
  else if (d.k) { pick({ kind: d.k, i: +d.i }); $('chart').scrollIntoView({ block: 'nearest' }); }
};
/* hearing names: one after another, lighting up the line being said */
let ear = null, saying1 = 0, voices = [];
function hush() { saying1++; for (const v of voices) try { v.stop(); } catch {} voices = []; for (const e of document.querySelectorAll('.said')) e.classList.remove('said'); const b = document.querySelector('[data-hear=life]'); if (b) b.textContent = 'Hear it change'; }
function hear(list) {                                   // [{ seg, el }]
  hush(); const mine = saying1; ear = ear || new (window.AudioContext || window.webkitAudioContext)(); ear.resume(); let at = ear.currentTime + .05;
  list.forEach(({ seg, el }, i) => { const v = window.Voice.speak(seg), b = ear.createBuffer(1, v.data.length, v.sr), n = ear.createBufferSource(), g = ear.createGain(); b.copyToChannel(v.data, 0); n.buffer = b; g.gain.value = .55; n.connect(g).connect(ear.destination); n.start(at); voices.push(n);
    setTimeout(() => { if (mine !== saying1) return; for (const e of document.querySelectorAll('.said')) e.classList.remove('said'); el?.classList.add('said'); }, (at - ear.currentTime) * 1000); at += b.duration + .22; if (i === list.length - 1) n.onended = () => { if (mine === saying1) hush(); }; });
}
const segAt = o => { const l = lived(o), y = Math.max(year, o.name.year); return l.filter(q => q.year <= y).pop().seg; };
function spark(t) {
  const X = 330, Y = 74, top = Math.max(...t.pops), i0 = t.founded / STEP, x = i => (i - i0) / Math.max(1, END / STEP - i0) * (X - 4) + 2, y = p => Y - 18 - p / top * (Y - 36);
  let d = `M${x(i0)} ${y(0)}`; for (let i = i0; i <= END / STEP; i++) d += `L${x(i).toFixed(1)} ${y(t.pops[i]).toFixed(1)}`; const pk = t.pops.indexOf(top), nx = x(year / STEP);
  return `<svg class="pop" viewBox="0 0 ${X} ${Y}" role="img" aria-label="Population over time, highest ${num(top)} in ${pk * STEP}"><path d="${d}L${x(END / STEP)} ${y(0)}Z" fill="var(--buff)" stroke="var(--ink)" stroke-width="1"/><path d="M${nx} 14V${y(0)}" stroke="var(--mag)" stroke-width="2"/><text x="2" y="${Y - 3}">${t.founded}</text><text x="${X - 2}" y="${Y - 3}" text-anchor="end">${END}</text><text x="${Math.min(X - 2, Math.max(60, x(pk)))}" y="11" text-anchor="end">most ${num(top)}</text></svg>`;
}
let listed = '';
const speaker = () => sel && sel.kind === 'town' && w.wasAlive(w.towns[sel.i], year) ? w.towns[sel.i] : w.towns[w.seatAt(year)];
function words() {
  const t = speaker(), era = [w.seed, t.id, t.seq.filter(q => q.year <= year).length, word].join(':'); $('wy').textContent = `Year ${year}`; $('wt').textContent = `Words in ${w.nameAt(t.name, year)}`;
  if (era !== listed) { listed = era; $('words').innerHTML = w.words(year, t).sort((a, b) => a.gloss < b.gloss ? -1 : 1).map(q => `<tr class="${q.key === word ? 'on' : ''}"><td><button class="link" data-word="${q.key}">${esc(q.gloss)}</button></td><td>${esc(q.old)}</td><td>${esc(q.now)}</td></tr>`).join(''); }
  saying();
  $('wordbar').hidden = mode !== 'words';
  if (mode === 'words') { const f = groups(year), all = word === '*', n = f.reduce((a, q) => a + q.ids.length, 0), k = K(); $('word').value = word; $('forms').innerHTML = f.map((q, i) => all ? `<button class="form" data-go="${q.form}"><i style="background:${k.tones[toneIx(q.form)]}"></i>${esc(w.nameAt(w.towns[+q.form].name, year))} speech ${q.ids.length}</button>` : `<button class="form" data-say="${q.ids[0]}" aria-label="Hear ${esc(q.form)}, said in ${q.ids.length} towns"><i style="background:${k.tones[toneIx(q.form)]}"></i><b>${esc(q.form)}</b> ${q.ids.length}</button>`).join('') + `<span class="form">${all ? (f.length === 1 ? 'The whole island speaks one dialect.' : `${f.length} dialects, each named after its oldest town. On average, more than one word in eight differs between any two.`) : f.length === 1 ? 'The whole island agrees.' : `${f.length} ways to say it in ${n} towns.`}</span>`; }
}
let chosen = false;                                      // until someone picks a word, show the one that divides the island most
function divisive() { let b = 'river', bs = -1; for (const q of Object.keys(G)) { const f = w.wordMap(q, END), n = f.reduce((a, z) => a + z.ids.length, 0), v = f.reduce((a, z) => a - (z.ids.length / n) ** 2, 1); if (v > bs + .02) { bs = v; b = q; } } return b; }
function setMode(m) { mode = m; if (m === 'words' && !chosen) { word = divisive(); chosen = true; } if (m === 'plan') { if (!sel || sel.kind !== 'town') sel = { kind: 'town', i: w.seatAt(year) }; const t = w.towns[sel.i]; if (t.founded > year) year = t.founded; } for (const b of $('modes').children) b.setAttribute('aria-pressed', b.dataset.m === m); $('zoom').hidden = m === 'plan'; refresh(); }
function refresh() {
  $('year').value = year; $('oYear').textContent = `Year ${year}`;
  const isl = w.nameAt(w.island, year), live = w.towns.filter(t => exists(t) && !gone(t));
  $('title').textContent = isl;
  $('sub').textContent = `“${means(w.island)}”. ${num(live.reduce((a, t) => a + popAt(t), 0))} people in ${live.length} ${live.length === 1 ? 'town' : 'towns'}; the assembly sits at ${w.nameAt(w.towns[w.seatAt(year)].name, year)}.`;
  const past = w.story.filter(e => e.year <= year), e = past[past.length - 1]; $('now').innerHTML = `${e.year}: ${tell(e)}`;
  [...$('story').children].forEach((li, i) => li.classList.toggle('later', w.story[i].year > year));
  draw(); card(); words();
}
function setYear(y) { year = Math.max(0, Math.min(END, Math.round(y / STEP) * STEP)); refresh(); }
function pick(o) { sel = o; if (mode === 'plan' && o.kind !== 'town') return setMode('island'); draw(); card(); words(); }

function open(seed, keep) {
  stop(); $('wait').hidden = false; $('num').value = seed;
  setTimeout(() => {                                    // let "Surveying" paint before the heavy work
    w = A.makeWorld(seed); plans = new Map(); chosen = false; trip = null; puzzles = null; quiz = keep?.quiz || { i: 0, back: 0, pick: -1, read: 0, tried: 0 }; view = { z: 1, x: 0, y: 0 }; survey(); $('wait').hidden = true; listed = '';
    const opt = (kind, a, lab) => `<optgroup label="${lab}">${a.map((o, i) => [lastName(o) + (o.dead ? ' (empty)' : ''), i]).sort((p, q) => p[0].localeCompare(q[0])).map(([n, i]) => `<option value="${kind}:${i}">${esc(n)}</option>`).join('')}</optgroup>`;
    $('find').innerHTML = opt('town', w.towns, 'Towns') + (w.rivers.length ? opt('river', w.rivers, 'Rivers') : '') + (w.peaks.length ? opt('peak', w.peaks, 'Summits') : '');
    $('story').innerHTML = w.story.map(e => `<li class="${e.type === 'law' ? 'law' : ''}"><time><button class="link" data-y="${e.year}" aria-label="Go to year ${e.year}">${e.year}</button></time><span>${tell(e)}</span></li>`).join('');
    // open on the name with the most eventful life
    const best = w.towns.map((t, i) => [t.dead ? 0 : w.life(t.name).length + (t.name.person ? 0 : .5), i]).sort((a, b) => b[0] - a[0])[0][1];
    sel = { kind: 'town', i: best }; year = END;
    if (keep) { year = keep.year ?? END; if (keep.sel && thing(keep.sel)) sel = keep.sel; }
    if (keep?.word && (G[keep.word] || keep.word === '*')) { word = keep.word; chosen = keep.mode === 'words'; } setMode(keep?.mode || (mode === 'plan' ? 'island' : mode)); riddle();
  }, 40);
}
function go(seed) { const h = `#isle-${seed}`; if (location.hash === h) open(seed); else location.hash = h; }
const fromHash = () => { const m = /^#isle-(\d{1,5})$/.exec(location.hash); return m ? Math.max(1, +m[1]) : null; };

function stop() { playing = false; $('play').textContent = 'Play'; }
function tick(t) {
  if (!playing) return; if (last) yf += Math.min(.25, (t - last) / 1000) * 22; last = t;
  if (yf >= END) { setYear(END); return stop(); }
  if (Math.floor(yf / STEP) * STEP !== year) setYear(Math.floor(yf / STEP) * STEP); requestAnimationFrame(tick);
}
$('play').onclick = () => { if (!w) return; if (playing) return stop(); playing = true; last = 0; yf = year >= END ? 0 : year; $('play').textContent = 'Pause'; setYear(yf); requestAnimationFrame(tick); };
$('year').oninput = e => { if (!w) return; stop(); setYear(+e.target.value); };
$('pick').onsubmit = e => { e.preventDefault(); const n = Math.floor(+$('num').value); if (n >= 1 && n <= 99999) go(n); };
$('rand').onclick = () => go(1 + Math.floor(Math.random() * 99999));
$('find').onchange = e => { const [kind, i] = e.target.value.split(':'); pick({ kind, i: +i }); };
document.addEventListener('click', e => { const b = e.target.closest('.link,[data-plan],[data-hear]'); if (!b) return; if (b.dataset.hear) { const o = thing(sel); if (b.dataset.hear === 'name') return hear([{ seg: segAt(o) }]); if (b.textContent === 'Stop') return hush(); const rows = document.querySelectorAll('.life li'); hear(lived(o).map((l, i) => ({ seg: l.seg, el: rows[i] }))); b.textContent = 'Stop'; return; } if (b.dataset.plan) setMode(mode === 'plan' ? 'island' : 'plan'); else if (b.dataset.word) { word = b.dataset.word; chosen = true; setMode('words'); } else if (b.dataset.y) { stop(); setYear(+b.dataset.y); } else pick({ kind: b.dataset.k, i: +b.dataset.i }); });
function under(e) { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let b = null, bd = 1e9; for (const h of hits) { const d = h.box ? (x > h.box.x - 3 && x < h.box.x + h.box.w + 3 && y > h.box.y - 3 && y < h.box.y + h.box.h + 3 ? 4 : 1e9) : Math.hypot(h.x - x, h.y - y) + (h.weak ? 8 : 0); if (d < bd && d < 22) { bd = d; b = h; } } return b; }
cv.addEventListener('click', e => { if (moved > 6 || mode === 'plan') return; const h = under(e); if (h) pick({ kind: h.kind, i: h.i }); });
/* zoom about a point; drag to move; two fingers to pinch */
function zoomTo(z, px = chart.clientWidth / 2, py = chart.clientHeight / 2) { const cw = chart.clientWidth, ch = chart.clientHeight; z = Math.max(1, Math.min(6, z)); const f = z / view.z; view = { z, x: (view.x + px) * f - px, y: (view.y + py) * f - py }; hold(cw, ch); draw(); }
function hold(cw, ch) { view.x = Math.max(0, Math.min(cw * (view.z - 1), view.x)); view.y = Math.max(0, Math.min(ch * (view.z - 1), view.y)); cv.style.touchAction = view.z > 1 ? 'none' : 'pan-y'; $('zout').disabled = view.z <= 1; $('zin').disabled = view.z >= 6; }
$('zin').onclick = () => zoomTo(view.z * 1.6); $('zout').onclick = () => zoomTo(view.z / 1.6);
cv.addEventListener('dblclick', e => { if (mode === 'plan') return; const r = cv.getBoundingClientRect(); zoomTo(view.z * 1.8, e.clientX - r.left, e.clientY - r.top); });
cv.addEventListener('wheel', e => { if (mode === 'plan' || !(e.ctrlKey || e.metaKey)) return; e.preventDefault(); const r = cv.getBoundingClientRect(); zoomTo(view.z * Math.exp(-e.deltaY * .004), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
cv.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, [e.clientX, e.clientY]); if (ptrs.size === 1) moved = 0; });
let queued = false; const later = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; draw(); }); };
cv.addEventListener('pointermove', e => {
  if (mode === 'plan') return void (cv.style.cursor = 'default'); const was = ptrs.get(e.pointerId); if (!was) { cv.style.cursor = under(e) ? 'pointer' : view.z > 1 ? 'grab' : 'default'; return; }
  const now = [e.clientX, e.clientY], r = cv.getBoundingClientRect();
  if (ptrs.size === 2) { const o = [...ptrs].find(([k]) => k !== e.pointerId)[1], d0 = Math.hypot(was[0] - o[0], was[1] - o[1]), d1 = Math.hypot(now[0] - o[0], now[1] - o[1]); moved = 99; if (d0 > 10) zoomTo(view.z * d1 / d0, (now[0] + o[0]) / 2 - r.left, (now[1] + o[1]) / 2 - r.top); }
  else { moved += Math.hypot(now[0] - was[0], now[1] - was[1]); if (view.z > 1) { if (moved > 6 && !cv.hasPointerCapture(e.pointerId)) cv.setPointerCapture(e.pointerId); view.x -= now[0] - was[0]; view.y -= now[1] - was[1]; hold(chart.clientWidth, chart.clientHeight); later(); } }
  ptrs.set(e.pointerId, now);
});
for (const n of ['pointerup', 'pointercancel', 'pointerleave']) cv.addEventListener(n, e => ptrs.delete(e.pointerId));
$('modes').onclick = e => { const b = e.target.closest('button'); if (b && w) setMode(b.dataset.m); };
$('word').innerHTML = '<option value="*">All words together</option>' + Object.keys(G).sort((a, b) => G[a] < G[b] ? -1 : 1).map(q => `<option value="${q}">${esc(G[q])}</option>`).join('');
$('forms').onclick = e => { const g = e.target.closest('[data-go]'); if (g) return pick({ kind: 'town', i: +g.dataset.go }); const b = e.target.closest('[data-say]'); if (b) hear([{ seg: w.soundOf(word, w.towns[+b.dataset.say], year), el: b }]); };
$('word').onchange = e => { word = e.target.value; chosen = true; refresh(); };
$('card').addEventListener('change', e => { if (e.target.id !== 'dest') return; trip = e.target.value === '' ? null : { a: sel.i, b: +e.target.value }; if (mode === 'plan') setMode('island'); else { draw(); card(); } $('dest')?.focus(); });
addEventListener('hashchange', () => { const s = fromHash(); if (s && (!w || s !== w.seed)) open(s); });
const recolour = () => { if (w && geo) { tint(); draw(); } }; night.addEventListener('change', recolour);
const themeWatch = new MutationObserver(recolour); themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
const sizeWatch = new ResizeObserver(() => { if (w) hold(chart.clientWidth, chart.clientHeight); draw(); }); sizeWatch.observe(chart);
document.fonts?.ready.then(draw);
const start = d => open(d?.seed || fromHash() || 2, d);
window.claude?.hot?.snapshot?.(() => w ? { seed: w.seed, year, sel, mode, word, quiz } : {});
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data);
}
