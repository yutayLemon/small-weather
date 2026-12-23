/* Island Atlas engine: land, language, history. No DOM in here, so node can test it. */
(function (root) {
'use strict';

const W = 300, H = 200, NC = W * H, KM = 0.2;          // one cell is 200 m
const END = 900, STEP = 5;                              // years
const NB = [[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;

function rng(seed) {                                    // mulberry32
  let a = (seed * 2654435761) >>> 0;
  const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.int = n => Math.floor(f() * n);
  f.pick = a => a[f.int(a.length)];
  f.shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = f.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  return f;
}

/* binary heap of (key, value) */
class Heap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(key, val) {
    const k = this.k, v = this.v; let i = k.length; k.push(key); v.push(val);
    while (i) { const p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; }
    k[i] = key; v[i] = val;
  }
  pop() {
    const k = this.k, v = this.v, top = v[0], key = k.pop(), val = v.pop(), n = k.length;
    if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && k[c + 1] < k[c]) c++; if (k[c] >= key) break; k[i] = k[c]; v[i] = v[c]; i = c; } k[i] = key; v[i] = val; }
    return top;
  }
}

/* ------------------------------------------------------------------ land */

function noiseField(r) {
  const S = 64, g = Float32Array.from({ length: S * S }, () => r());
  const at = (x, y) => g[((y % S + S) % S) * S + (x % S + S) % S];
  const n = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    return (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - v) + (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * v;
  };
  return (x, y, oct = 5) => { let s = 0, a = 1, t = 0; for (let o = 0; o < oct; o++) { s += a * n(x + o * 17.3, y + o * 9.1); t += a; a *= .5; x *= 2; y *= 2; } return s / t; };
}

function neighbours(c, f) {
  const x = c % W, y = (c / W) | 0;
  for (let d = 0; d < 8; d++) { const nx = x + NB[d][0], ny = y + NB[d][1]; if (nx >= 0 && ny >= 0 && nx < W && ny < H) f(ny * W + nx, d & 1 ? 1.41421 : 1); }
}

/* Fill hollows, then send each land cell's water to its steepest neighbour. Order runs from the coast up. */
function drain(h, land) {
  const fill = new Float32Array(NC), seen = new Uint8Array(NC), order = [], rec = new Int32Array(NC).fill(-1), heap = new Heap();
  for (let c = 0; c < NC; c++) if (land[c]) { let edge = false; neighbours(c, n => { if (!land[n]) edge = true; }); if (edge) { seen[c] = 1; fill[c] = Math.max(h[c], 1e-4); heap.push(fill[c], c); } }
  while (heap.size) {
    const c = heap.pop(); order.push(c);
    neighbours(c, n => { if (land[n] && !seen[n]) { seen[n] = 1; fill[n] = Math.max(h[n], fill[c] + 1e-4); heap.push(fill[n], n); } });
  }
  for (const c of order) { let best = 0; neighbours(c, (n, d) => { const s = (fill[c] - (land[n] ? fill[n] : 0)) / d; if (s > best) { best = s; rec[c] = n; } }); }
  return { fill, order, rec };
}

function makeLand(seed) {
  const r = rng(seed * 7 + 1), noise = noiseField(r), noise2 = noiseField(r);
  const land = new Uint8Array(NC), base = new Float32Array(NC);
  const ang = r() * Math.PI, ca = Math.cos(ang), sa = Math.sin(ang), stretch = 1 + r() * .45, rough = .75 + r() * .5;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = (x - W / 2) / (W * .43), v = (y - H / 2) / (H * .43);
    const a = (u * ca + v * sa) * stretch, b = -u * sa + v * ca, d = Math.max(Math.hypot(a, b) * .92, Math.abs(u) ** 4, Math.abs(v) ** 4);
    const wx = noise2(x / 45, y / 45, 3) * 2, wy = noise2(x / 45 + 30, y / 45 + 30, 3) * 2;
    base[y * W + x] = .74 - d + rough * 1.5 * (noise(x / 52 + wx, y / 52 + wy, 6) - .5);
    if (x < 5 || y < 5 || x > W - 6 || y > H - 6) base[y * W + x] = -.5;
  }
  for (let c = 0; c < NC; c++) land[c] = base[c] > 0 ? 1 : 0;
  // keep the main landmass and drop specks; fill lagoons
  const comp = new Int32Array(NC).fill(-1), sizes = [];
  for (let c = 0; c < NC; c++) if (comp[c] < 0) {
    const id = sizes.length, st = [c]; comp[c] = id; let n = 0;
    while (st.length) { const q = st.pop(); n++; neighbours(q, (m, d) => { if (d === 1 && comp[m] < 0 && land[m] === land[q]) { comp[m] = id; st.push(m); } }); }
    sizes.push({ id, n, land: land[c] });
  }
  const main = sizes.filter(s => s.land).sort((a, b) => b.n - a.n)[0], sea = comp[0];
  for (let c = 0; c < NC; c++) { const s = sizes[comp[c]]; if (s.land && s.id !== main.id && s.n < 14) land[c] = 0; if (!s.land && s.id !== sea) land[c] = 1; }
  const isMain = new Uint8Array(NC);
  { const st = [comp.indexOf(main.id)]; isMain[st[0]] = 1; while (st.length) neighbours(st.pop(), (m, d) => { if (d === 1 && land[m] && !isMain[m]) { isMain[m] = 1; st.push(m); } }); }

  // distance to the shore, positive inland and negative at sea
  const dist = new Int16Array(NC).fill(9999);
  for (const side of [1, 0]) {
    let q = []; for (let c = 0; c < NC; c++) if (land[c] === side) { let e = false; neighbours(c, n => { if (land[n] !== side) e = true; }); if (e) { dist[c] = 1; q.push(c); } }
    while (q.length) { const nx = []; for (const c of q) neighbours(c, (n, d) => { if (d === 1 && land[n] === side && dist[n] === 9999) { dist[n] = dist[c] + 1; nx.push(n); } }); q = nx; }
  }

  // uplift against river cutting (stream power law, solved implicitly)
  let h = new Float32Array(NC); const up = new Float32Array(NC);
  for (let c = 0; c < NC; c++) if (land[c]) {
    const x = c % W, y = (c / W) | 0, ridge = 1 - Math.abs(2 * noise2(x / 60 + 9, y / 60 + 4, 3) - 1);
    up[c] = clamp(dist[c] / 26) * (.25 + 1.6 * ridge ** 3); h[c] = .3 * noise(x / 9, y / 9, 3);
  }
  let dr;
  for (let it = 0; it < 46; it++) {
    dr = drain(h, land);
    const A = new Float32Array(NC).fill(1);
    for (let i = dr.order.length - 1; i >= 0; i--) { const c = dr.order[i], q = dr.rec[c]; if (q >= 0) A[q] += A[c]; }
    for (const c of dr.order) { const q = dr.rec[c]; if (q < 0) continue; const F = .055 * Math.sqrt(A[c]); h[c] = (h[c] + up[c] + F * (land[q] ? h[q] : 0)) / (1 + F); }
    const s = h.slice();                                // soil creep softens the ridges
    for (const c of dr.order) { let t = 0, n = 0; neighbours(c, m => { t += land[m] ? s[m] : 0; n++; }); h[c] = s[c] + .1 * (t / n - s[c]); }
  }
  let top = 0; for (const c of dr.order) if (h[c] > top) top = h[c];
  const peak = 480 + r() * 900;
  for (let c = 0; c < NC; c++) h[c] = land[c] ? Math.max(1, h[c] / top * peak) : -(2 + 1.5 * dist[c] ** 1.25 * (.55 + .9 * noise(c % W / 30, ((c / W) | 0) / 30, 3)));

  // rain rides the prevailing wind and falls where the ground rises
  const wind = r() < .7 ? 1 : -1, rain0 = new Float32Array(NC);
  for (let y = 0; y < H; y++) { let m = 1; for (let i = 0; i < W; i++) { const x = wind > 0 ? i : W - 1 - i, c = y * W + x; if (!land[c]) { m = Math.min(1, m + .02); rain0[c] = m * .012; continue; } const p = c - wind, dh = Math.max(0, h[c] - Math.max(0, h[p])); const q = m * Math.min(.2, .007 + dh * .0011); m -= q; rain0[c] = q; } }
  const rain = blur(rain0, 5);
  { const v = dr.order.map(c => rain[c]).sort((a, b) => a - b); for (let c = 0; c < NC; c++) { let lo = 0, hi = v.length; while (lo < hi) { const m = (lo + hi) >> 1; if (v[m] < rain[c]) lo = m + 1; else hi = m; } rain[c] = lo / v.length; } }

  dr = drain(h, land);
  const flow = new Float32Array(NC); for (const c of dr.order) flow[c] = .4 + 1.2 * rain[c];
  for (let i = dr.order.length - 1; i >= 0; i--) { const c = dr.order[i], q = dr.rec[c]; if (q >= 0) flow[q] += flow[c]; }
  for (let c = 0; c < NC; c++) if (!land[c]) flow[c] = 0;

  const slope = new Float32Array(NC), forest = new Float32Array(NC), farm = new Float32Array(NC), nearR = new Uint8Array(NC);
  const TH = 70;
  for (const c of dr.order) { let s = 0; neighbours(c, (n, d) => { if (land[n]) s = Math.max(s, Math.abs(h[c] - h[n]) / d); }); slope[c] = s; if (flow[c] > TH) { nearR[c] = 1; neighbours(c, n => { nearR[n] = 1; }); } }
  for (const c of dr.order) {
    const x = c % W, y = (c / W) | 0;
    forest[c] = clamp((noise2(x / 22 + 5, y / 22, 4) - .5) * 3.2 + .1 + .75 * rain[c]) * clamp(1.5 - h[c] / 480) * clamp(1.6 - slope[c] / 60);
    farm[c] = clamp(1.1 - slope[c] / 34) * clamp(1.15 - h[c] / 380) * (.35 + 1.1 * rain[c] * (1.45 - .75 * rain[c])) * (nearR[c] ? 1.5 : 1);
  }

  // rivers: follow the largest branch upstream from each mouth; tributaries start where the branches part
  const ups = new Map(); for (const c of dr.order) if (flow[c] > TH) { const q = dr.rec[c]; if (land[q]) { if (!ups.has(q)) ups.set(q, []); ups.get(q).push(c); } }
  const rivers = [], stack = dr.order.filter(c => flow[c] > TH && !land[dr.rec[c]]).map(c => ({ c, into: null }));
  while (stack.length) {
    const { c, into } = stack.shift(), path = [dr.rec[c], c]; let q = c; const me = { id: rivers.length, into };
    for (;;) { const u = (ups.get(q) || []).slice().sort((a, b) => flow[b] - flow[a]); if (!u.length) break; for (const t of u.slice(1)) stack.push({ c: t, into: me.id }); q = u[0]; path.push(q); }
    me.path = path.reverse(); me.flow = flow[c]; me.len = path.length; me.main = isMain[c] === 1; rivers.push(me);
  }
  const riverOf = new Int32Array(NC).fill(-1); for (const v of rivers) for (const c of v.path) if (land[c] && riverOf[c] < 0) riverOf[c] = v.id;

  // named summits: local tops, well apart
  const peaks = [];
  for (const c of dr.order.filter(c => isMain[c]).sort((a, b) => h[b] - h[a])) { if (h[c] < peak * .42 || peaks.length >= 5) break; if (peaks.every(p => Math.hypot(p % W - c % W, (p / W | 0) - (c / W | 0)) > 26)) peaks.push(c); }
  return { h, land, isMain, dist, rain, flow, slope, forest, farm, nearR, rivers, riverOf, peaks, wind, peak, TH, rec: dr.rec, cells: dr.order.filter(c => isMain[c]) };
}

function blur(a, R) {
  let s = a; for (const [dx, dy] of [[1, 0], [0, 1], [1, 0], [0, 1]]) { const o = new Float32Array(NC); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let t = 0, n = 0; for (let k = -R; k <= R; k++) { const X = x + k * dx, Y = y + k * dy; if (X >= 0 && Y >= 0 && X < W && Y < H) { t += s[Y * W + X]; n++; } } o[y * W + x] = t / n; } s = o; }
  return s;
}

/* -------------------------------------------------------------- language */
/* A word is a list of sounds {s, st}; st marks the stressed vowel. */

const SHORT = ['a', 'e', 'i', 'o', 'u', 'ö', 'ü'], LONG = { a: 'ā', e: 'ē', i: 'ī', o: 'ō', u: 'ū', 'ö': 'ö', 'ü': 'ü' };
const VOW = new Set([...SHORT, 'ā', 'ē', 'ī', 'ō', 'ū', 'ai', 'au', 'ie', 'uo']);
const V = t => !!t && VOW.has(t.s), C = t => !!t && !VOW.has(t.s), isShort = t => !!t && SHORT.includes(t.s);
const spell = w => w.map(t => t.s).join('');
const show = w => { const s = spell(w); return s.charAt(0).toUpperCase() + s.slice(1); };
const vowels = w => w.filter(V).length;
const SON = new Set(['l', 'r', 'm', 'n', 'ng', 'w', 'y']), STOPS = new Set(['p', 't', 'k', 'b', 'd', 'g', 'ch']);
const son = t => V(t) ? 5 : ({ w: 4, y: 4, r: 3, l: 3, m: 2, n: 2, ng: 2 })[t.s] || (STOPS.has(t.s) ? 0 : 1);
/* Can people still say it? No three consonants together, no odd word edges. */
function sayable(w) {
  if (!vowels(w)) return false;
  for (let i = 0; i + 2 < w.length; i++) if (C(w[i]) && C(w[i + 1]) && C(w[i + 2])) return false;
  if (C(w[0]) && C(w[1]) && !(son(w[1]) > son(w[0]) && son(w[1]) >= 3 && son(w[0]) < 2)) return false;
  const a = w[w.length - 2], b = w[w.length - 1];
  if (C(a) && C(b) && !(son(a) > son(b) && son(a) <= 3) && !(a.s === 's' && STOPS.has(b.s))) return false;
  return true;
}
const mapAt = (w, f) => w.map((t, i) => { const s = f(t, w[i - 1], w[i + 1], i, w); return s && s !== t.s ? { ...t, s } : t; });
const tbl = o => t => o[t.s];

const RULES = {
  voicing: { say: 'p, t and k soften to b, d and g between vowels', f: w => mapAt(w, (t, a, b) => V(a) && V(b) && { p: 'b', t: 'd', k: 'g' }[t.s]) },
  lenition: { say: 'b, d and g loosen to v, dh and gh between vowels', f: w => mapAt(w, (t, a, b) => V(a) && V(b) && { b: 'v', d: 'dh', g: 'gh' }[t.s]) },
  fricative: { say: 'p, t and k at the start of a word turn breathy: f, th, h', f: w => mapAt(w, (t, a, b, i) => i === 0 && V(b) && { p: 'f', t: 'th', k: 'h' }[t.s]) },
  palatal: { say: 'k becomes ch, and s becomes sh, before e and i', f: w => mapAt(w, (t, a, b) => b && ['e', 'i', 'ē', 'ī', 'ie'].includes(b.s) && { k: 'ch', s: 'sh' }[t.s]) },
  apocope: { say: 'short unstressed vowels fall off the ends of words', f: w => { const l = w[w.length - 1]; if (!isShort(l) || l.st || vowels(w) < 2) return w; const o = w.slice(0, -1); return sayable(o) ? o : w; } },
  syncope: { say: 'unstressed vowels in the middle of words are swallowed', f: w => { for (let i = 2; i < w.length - 2; i++) if (isShort(w[i]) && !w[i].st) { const o = w.slice(0, i).concat(w.slice(i + 1)); if (C(w[i - 1]) && C(w[i + 1]) && V(w[i - 2]) && V(w[i + 2]) && w[i - 1].s !== w[i + 1].s && sayable(o)) return o; } return w; } },
  umlaut: { say: 'a, o and u move forward to e, ö and ü when the next syllable has i', f: w => mapAt(w, (t, a, b, i) => { const m = { a: 'e', o: 'ö', u: 'ü' }[t.s]; if (!m) return; for (let j = i + 1; j < w.length; j++) if (V(w[j])) return ['i', 'ī'].includes(w[j].s) ? m : undefined; }) },
  lengthen: { say: 'stressed vowels lengthen in open syllables', f: w => mapAt(w, (t, a, b, i) => t.st && isShort(t) && C(b) && V(w[i + 2]) ? LONG[t.s] : undefined) },
  shift: { say: 'the long vowels rise: ā to ō, ē to ī, ō to ū, while ī and ū break into ai and au', f: w => mapAt(w, tbl({ 'ā': 'ō', 'ē': 'ī', 'ō': 'ū', 'ī': 'ai', 'ū': 'au' })) },
  breaking: { say: 'long ē and ō break into ie and uo', f: w => mapAt(w, tbl({ 'ē': 'ie', 'ō': 'uo' })) },
  assimilate: { say: 'a stop copies the consonant after it', f: w => mapAt(w, (t, a, b) => STOPS.has(t.s) && V(a) && C(b) && b.s !== t.s && !['h', 'w', 'y'].includes(b.s) ? b.s : undefined) },
  degeminate: { say: 'doubled consonants become single', f: w => w.filter((t, i) => !(i && C(t) && t.s === w[i - 1].s)) },
  rhotacism: { say: 's becomes r between vowels', f: w => mapAt(w, (t, a, b) => t.s === 's' && V(a) && V(b) && 'r') },
  hloss: { say: 'h and gh fall silent', f: w => join(w.filter(t => t.s !== 'h' && t.s !== 'gh')) },
  devoice: { say: 'b, d and g harden to p, t and k at the ends of words', f: w => mapAt(w, (t, a, b) => !b && { b: 'p', d: 't', g: 'k', v: 'f' }[t.s]) },
  reduce: { say: 'unstressed a, o and u all blur into e', f: w => mapAt(w, t => !t.st && ['a', 'o', 'u'].includes(t.s) && 'e') },
  nasal: { say: 'n vanishes before s, stretching the vowel before it', f: w => { const o = []; for (let i = 0; i < w.length; i++) { if (w[i].s === 'n' && o.length && isShort(o[o.length - 1]) && w[i + 1] && ['s', 'sh'].includes(w[i + 1].s)) { const p = o.pop(); o.push({ ...p, s: LONG[p.s] }); } else o.push(w[i]); } return o; } },
  glide: { say: 'w sharpens to v', f: w => mapAt(w, tbl({ w: 'v' })) },
  vocal: { say: 'l melts into u after a and before a consonant', f: w => { const o = []; for (let i = 0; i < w.length; i++) { const p = o[o.length - 1]; if (w[i].s === 'l' && p && p.s === 'a' && C(w[i + 1])) { o.pop(); o.push({ ...p, s: 'au' }); } else o.push(w[i]); } return o; } },
  nasalPlace: { say: 'n shifts to m before p and b', f: w => mapAt(w, (t, a, b) => t.s === 'n' && b && ['p', 'b'].includes(b.s) && 'm') },
};
/* Vowels left touching run together. */
function join(w) {
  const o = [];
  for (const t of w) { const p = o[o.length - 1]; if (V(p) && V(t)) { const keep = p.st || !t.st ? p : t; o[o.length - 1] = { s: LONG[keep.s] || keep.s, st: p.st || t.st }; } else o.push(t); }
  return o;
}

const GLOSS = {
  mouth: 'river mouth', ford: 'ford', meeting: 'meeting of waters', haven: 'haven', headland: 'headland', shore: 'shore', hill: 'hill', valley: 'valley', marsh: 'marsh', clearing: 'clearing', field: 'field', home: 'home', island: 'island', river: 'river', mountain: 'mountain',
  dark: 'dark', north: 'north', south: 'south', east: 'east', west: 'west', high: 'high', cold: 'cold', rain: 'rain', dry: 'dry', wide: 'wide', swift: 'swift', wind: 'wind', salt: 'salt', stone: 'stone', oak: 'oak', pine: 'pine', gull: 'gull', seal: 'seal', new: 'new', grass: 'grass', great: 'great', long: 'long', green: 'green', clear: 'clear', barley: 'barley', lone: 'lone', sun: 'sun', far: 'far',
};

function makeLanguage(seed) {
  const r = rng(seed * 13 + 5);
  const cons = ['t', 'k', 's', 'n', 'm', 'r', 'l', ...r.shuffle(['p', 'b', 'd', 'g', 'h', 'w', 'y', 'f']).slice(0, 4 + r.int(3))];
  const vs = r() < .3 ? ['a', 'i', 'u'] : ['a', 'e', 'i', 'o', 'u'], coda = r.shuffle(['n', 'r', 'l', 's', 'm', 'k', 't']).slice(0, 3 + r.int(2));
  const weights = cons.map(() => .4 + r() * 1.2), vw = vs.map(() => .5 + r());
  const wp = (a, w) => { let t = w.reduce((x, y) => x + y, 0) * r(); for (let i = 0; i < a.length; i++) if ((t -= w[i]) <= 0) return a[i]; return a[a.length - 1]; };
  const syl = closed => { const o = [{ s: wp(cons, weights) }, { s: wp(vs, vw) }]; if (closed) o.push({ s: r.pick(coda) }); return o; };
  const closedRate = .15 + r() * .3, penult = r() < .3, headFirst = r() < .35, link = r() < .5 ? r.pick(vs) : '';
  const stress = w => { const ix = w.map((t, i) => V(t) ? i : -1).filter(i => i >= 0), k = penult && ix.length > 1 ? ix[ix.length - 2] : ix[0]; return w.map((t, i) => ({ s: t.s, st: i === k })); };
  const used = new Set();
  const root = two => { for (;;) { const w = stress(two ? [...syl(r() < closedRate), ...syl(r() < closedRate)] : syl(true)); const s = spell(w); if (!used.has(s) && sayable(w) && !(two && w[0].s === w[2].s && w[1].s === w[3]?.s)) { used.add(s); return w; } } };
  const proto = {}; for (const k in GLOSS) proto[k] = root(r() < .72);

  const person = () => stress([...syl(r() < .4), ...syl(r() < .3)]);
  /* Put two words together; only one keeps its stress. */
  const compound = (mod, head, genitive) => {
    const a = genitive && link && C(mod[mod.length - 1]) ? [...mod, { s: link }] : mod;
    const [x, y] = headFirst ? [head, a] : [a, head];
    const q = y.map(t => ({ s: t.s, st: false })), p = x.slice();
    if (V(p[p.length - 1]) && V(q[0])) { if (p[p.length - 1].st) q.shift(); else p.pop(); }
    let w = [...p, ...q];
    for (let i = 1; i + 2 < w.length; i++) if (C(w[i]) && C(w[i + 1]) && C(w[i + 2])) { w = w.filter((_, k) => k !== i + 1); i--; }
    return w;
  };

  // the sound laws: choose ones that will really bite on the words as they stand, in order
  const laws = []; let lex = { ...proto }, pool = r.shuffle(Object.keys(RULES)), year = 70 + r.int(50);
  const keys = Object.keys(proto), heads = keys.slice(0, 13), mods = keys.slice(15);
  let probe = Array.from({ length: 60 }, () => compound(proto[r.pick(mods)], proto[r.pick(heads)], false));
  while (year < END - 25 && pool.length) {
    const early = year < 420;
    const bite = id => { const f = RULES[id].f; return (probe.filter(w => spell(f(w)) !== spell(w)).length) / probe.length; };
    const ok = pool.filter(id => { const b = bite(id); return b >= .13 && !(id === 'apocope' && year < 200) && !(id === 'degeminate' && early) && !(id === 'reduce' && year < 300); });
    if (!ok.length) break;
    const id = ok[0]; pool = pool.filter(k => k !== id);
    laws.push({ year, id, say: RULES[id].say });
    for (const k in lex) lex[k] = RULES[id].f(lex[k]);
    probe = probe.map(RULES[id].f);
    year += 55 + r.int(60);
  }
  /* seq is one town's speech: the laws it took up, in the order they reached it, [{ l: law number, year }] */
  const age = (w, seq, from, to) => { for (const q of seq) if (q.year > from && q.year <= to) w = RULES[laws[q.l].id].f(w); return w; };
  const word = (k, seq, yr) => age(proto[k], seq, -1, yr);
  return { proto, laws, age, word, compound, person, headFirst, penult, rnd: r };
}

/* ------------------------------------------------------------ the people */

function makeWorld(seed) {
  const L = makeLand(seed), G = makeLanguage(seed), r = rng(seed * 31 + 11);
  const X = c => c % W, Y = c => (c / W) | 0, gap = (a, b) => Math.hypot(X(a) - X(b), Y(a) - Y(b));
  const around = (c, R, f) => { const x = X(c), y = Y(c); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (i * i + j * j <= R * R && x + i >= 0 && y + j >= 0 && x + i < W && y + j < H) f((y + j) * W + x + i); };
  const names = [], usedCombo = new Set(), usedForm = new Set();
  /* A name remembers its parts, the year it was coined, and so its whole later life. */
  const coin = (mod, head, year, seq, extra = {}) => {
    const a = extra.person || G.word(mod, seq, year), b = G.word(head, seq, year), w = G.compound(a, b, !!extra.person);
    return { mod, head, year, seq, form0: w, person: extra.person ? show(extra.person) : null, why: extra.why || '' };
  };
  const nameAt = (n, yr) => show(G.age(n.form0, n.seq, n.year, Math.max(yr, n.year)));
  const life = n => { const o = [{ year: n.year, form: show(n.form0), say: null, seg: n.form0 }]; let w = n.form0; for (const q of n.seq) if (q.year > n.year) { const l = G.laws[q.l], v = RULES[l.id].f(w); if (spell(v) !== spell(w)) o.push({ year: q.year, form: show(v), say: l.say, l: q.l, seg: v }); w = v; } return o; };
  const fresh = n => n.person ? null : show(G.compound(G.word(n.mod, n.seq, END), G.word(n.head, n.seq, END), false));

  const stat = c => {
    let sea = 0, n = 0, hs = 0, f = 0, fr = 0; around(c, 7, q => { n++; if (!L.land[q]) sea++; hs += Math.max(0, L.h[q]); f += L.farm[q]; fr += L.forest[q]; });
    let river = -1, flow = 0, mouth = false, joinN = 0; around(c, 2, q => { if (L.flow[q] > flow) { flow = L.flow[q]; river = L.riverOf[q]; } if (L.flow[q] > L.TH * 3 && L.rec[q] >= 0 && !L.land[L.rec[q]]) mouth = true; });
    const ids = new Set(); around(c, 2, q => { if (L.riverOf[q] >= 0 && L.flow[q] > L.TH * 1.4) ids.add(L.riverOf[q]); }); joinN = ids.size;
    return { sea: sea / n, relief: L.h[c] - hs / n, farm: f, forest: fr / n, river, flow, mouth, joinN, coast: L.dist[c] <= 2, h: L.h[c], rain: L.rain[c], slope: L.slope[c] };
  };
  const compass = (dx, dy) => Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'east' : 'west') : (dy > 0 ? 'south' : 'north');
  let cxs = 0, cys = 0; for (const c of L.cells) { cxs += X(c); cys += Y(c); } cxs /= L.cells.length; cys /= L.cells.length;

  function nameTown(c, year, parent, seq) {
    const s = stat(c), hs = [], ms = [];
    if (s.mouth && s.coast) hs.push(['mouth', 9, 'a river meets the sea here']);
    if (s.joinN > 1) hs.push(['meeting', 7, 'two rivers join here']);
    if (s.coast && s.sea < .42) hs.push(['haven', 6, 'the land shelters it from open water']);
    if (s.coast && s.sea > .56) hs.push(['headland', 7, 'it stands out into the sea']);
    if (!s.coast && s.flow > L.TH * 3) hs.push(['ford', 6, 'the road crosses the river here']);
    if (s.h < 45 && s.slope < 7 && s.flow > L.TH && s.rain > .4) hs.push(['marsh', 5, 'the ground is low, flat and wet']);
    if (s.relief > 22) hs.push(['hill', 5, 'it looks down on the country around it']);
    if (s.relief < -30) hs.push(['valley', 5, 'higher ground closes it in']);
    if (s.forest > .45) hs.push(['clearing', 4, 'it was cut out of the woods']);
    if (s.coast) hs.push(['shore', 3, 'it lies on the coast']);
    if (s.farm > 70) hs.push(['field', 3, 'there is good ploughland around it']);
    if (!hs.length) hs.push(['home', 2, 'people settled here']);
    const m = (k, w, why) => ms.push([k, w, why]);
    if (s.forest > .62) m('dark', 5, 'the woods stood thick'); if (s.forest > .35 && s.h < 170) m('oak', 4, 'oaks grew in the low woods'); if (s.forest > .3 && s.h >= 170) m('pine', 4, 'pines grew on the high ground');
    if (s.rain > .82) m('rain', 4, 'it is on the wet side of the island'); if (s.rain < .18) m('dry', 4, 'it lies in the rain shadow');
    if (s.coast && (X(c) - cxs) * L.wind < -20) m('wind', 4, 'it faces the prevailing wind'); if (s.coast && s.sea > .5) m('gull', 4, 'its shore is open'); if (s.coast && s.sea < .5) m('seal', 3, 'its water is quiet'); if (s.coast && s.slope < 8) m('salt', 3, 'the shore is flat enough for salt pans');
    if (s.slope > 24) m('stone', 4, 'the ground is steep and bare'); if (s.h > 230) m('high', 4, `it stands ${Math.round(s.h)} m up`); if (s.h > 330) m('cold', 4, 'the winters are hard at that height');
    if (s.flow > L.TH * 14) m('wide', 4, 'the river is broad here'); if (s.forest < .2 && s.farm > 50) m('grass', 3, 'the land was open'); if (s.farm > 120) m('barley', 3, 'the soil is rich'); if (s.rain > .5 && s.farm > 60) m('green', 2, 'the pasture is well watered');
    if (parent) { m(compass(X(c) - X(parent.c), Y(c) - Y(parent.c)), 2.5, 'of its mother town'); if (parent.pop > 700) m('new', 2, 'its mother town was already large'); if (gap(c, parent.c) > 45) m('far', 4, 'the settlers came a long way'); }
    else m(compass(X(c) - cxs, Y(c) - cys), 3, 'of the island’s middle');
    const opts = []; for (const a of hs) for (const b of ms) if (!(a[0] === 'marsh' && b[0] === 'dry')) opts.push({ a, b, w: a[1] * b[1] * (.4 + r()) });
    opts.sort((p, q) => q.w - p.w);
    if (r() < .86) for (const { a, b } of opts) {
      if (usedCombo.has(a[0] + b[0])) continue;
      const why = ['north', 'south', 'east', 'west'].includes(b[0]) ? `${a[2]}, ${b[0]} ${b[2]}` : `${a[2]}, and ${b[2]}`;
      const n = coin(b[0], a[0], year, seq, { why }); if (usedForm.has(spell(n.form0))) continue;
      usedCombo.add(a[0] + b[0]); usedForm.add(spell(n.form0)); return n;
    }
    for (;;) { const p = G.person(), n = coin('person', 'home', year, seq, { person: p, why: `${show(p)} led the first families here` }); if (!usedForm.has(spell(n.form0))) { usedForm.add(spell(n.form0)); return n; } }
  }

  // ---- where a town would like to be
  const score = new Float32Array(NC); const cand = [];
  { const fs = blur(L.farm, 5); for (const c of L.cells) { if (L.slope[c] > 26 || L.h[c] > 520) continue; const coast = L.dist[c] <= 2, riv = L.nearR[c]; if (!coast && !riv && (X(c) + Y(c)) % 3) continue; let sh = 0; if (coast) { let sea = 0, n = 0; around(c, 5, q => { n++; if (!L.land[q]) sea++; }); sh = sea / n < .5 ? .28 : .1; } score[c] = fs[c] * (1 + (riv ? .3 : 0) + (L.flow[c] > L.TH * 3 ? .15 : 0)) + sh * .8; cand.push(c); } }

  // ---- roads: cheapest walk, and an existing road is easier than open country
  const road = new Uint8Array(NC);
  const cost = (a, b, d, boat) => { if (boat && !L.land[b]) return d * .28 + (L.land[a] ? 9 : 0); if (!L.isMain[b]) return Infinity; if (!L.land[a]) return d; if (road[a] && road[b]) return d * .3; const g = Math.abs(L.h[a] - L.h[b]) / d / 13; return d * (1 + g * g + .5 * L.forest[b] + (L.flow[b] > L.TH * 2 ? 5 : 0)); };
  function walk(from, limit, goal = -1, boat = false) {
    const D = new Float32Array(NC).fill(Infinity), P = new Int32Array(NC).fill(-1), hp = new Heap(); D[from] = 0; hp.push(0, from); const done = new Uint8Array(NC);
    while (hp.size) { const c = hp.pop(); if (done[c]) continue; done[c] = 1; if (c === goal || D[c] > limit) break; neighbours(c, (n, d) => { const v = D[c] + cost(c, n, d, boat); if (v < D[n]) { D[n] = v; P[n] = c; hp.push(v, n); } }); }
    return { D, P };
  }
  const trace = (P, to) => { const o = [to]; while (P[o[o.length - 1]] >= 0) o.push(P[o[o.length - 1]]); return o.reverse(); };

  const towns = [], roads = [], log = [], bridged = new Set();
  const note = (year, type, o) => log.push({ year, type, ...o });
  function build(a, b, path, year) {
    roads.push({ year, a: a.id, b: b.id, path, km: path.length * KM }); a.deg++; b.deg++;
    for (const c of path) { if (L.flow[c] > L.TH * 9 && L.riverOf[c] >= 0 && !bridged.has(L.riverOf[c])) { bridged.add(L.riverOf[c]); note(year, 'bridge', { river: L.riverOf[c], a: a.id, b: b.id }); } road[c] = 1; }
  }
  const owner = new Int16Array(NC);
  function territory() {
    owner.fill(-1); const best = new Float32Array(NC).fill(1e9); for (const t of towns) t.land = 0;
    for (const t of towns) if (!t.dead) around(t.c, 11, q => { const d = gap(q, t.c); if (L.isMain[q] && d < best[q]) { best[q] = d; owner[q] = t.id; } });
    for (const c of L.cells) if (owner[c] >= 0) towns[owner[c]].land += L.farm[c];
  }
  function found(c, year, parent) {
    const seq = parent ? parent.seq.slice() : [], name = nameTown(c, year, parent, seq), t = { seq, id: towns.length, c, x: X(c), y: Y(c), founded: year, parent: parent ? parent.id : null, name, pop: parent ? 60 + r.int(60) : 140 + r.int(80), pops: [], deg: 0, last: year, port: L.dist[c] <= 2, dead: 0 };
    towns.push(t); territory(); return t;
  }
  let start = -1, bs = -1; for (const c of cand) if (L.dist[c] <= 2) { const v = score[c] * (L.nearR[c] ? 1.5 : 1) * (.85 + .3 * r()); if (v > bs) { bs = v; start = c; } }
  if (start < 0) start = cand[0] ?? L.cells[0];
  const first = found(start, 0, null); note(0, 'landing', { t: 0 });

  const plagues = [220 + r.int(200), 560 + r.int(240)], droughts = [150 + r.int(600)]; let seat = 0, rival = 0;
  const sick = new Map();
  /* A change in speech starts in one town and travels like news: by road and by boat, a little each year.
     Some changes run out of strength, and hard country can hold them up for good. */
  function spread(yr) {
    G.laws.forEach((l, i) => {
      if (yr < l.year) return;
      if (l.from === undefined) {
        const al = towns.filter(t => !t.dead), some = al.filter(t => t.pop > 350), o = r() < .25 && !towns[seat].dead ? towns[seat] : r.pick(some.length ? some : al);
        l.from = o.id; l.D = walk(o.c, 240, -1, o.port).D;
        const far = al.map(t => l.D[t.c]).filter(d => d < 240).sort((a, b) => a - b), q = .3 + r() * .65;
        l.reach = r() < .22 ? 240 : Math.max(16, far[Math.floor(q * (far.length - 1))] * (.8 + .3 * r()));
      }
      for (const t of towns) if (!t.dead && l.D[t.c] <= l.reach && !t.seq.some(q => q.l === i)) { const due = l.year + l.D[t.c] / .7; if (due <= yr) t.seq.push({ l: i, year: Math.max(l.year, t.founded + 1, Math.round(due), t.seq.length ? t.seq[t.seq.length - 1].year : 0) }); }
    });
  }
  for (let yr = 0; yr <= END; yr += STEP) {
    const craft = 1 + 1.3 * yr / END, dry = droughts.some(d => yr >= d && yr < d + 20);
    for (const d of droughts) if (yr >= d && yr < d + STEP) note(yr, 'drought', {});
    for (const p of plagues) if (yr >= p && yr < p + STEP) {
      const port = towns.filter(t => !t.dead && t.port).sort((a, b) => b.pop - a.pop)[0];
      if (port) { const { D } = walk(port.c, 1e9, -1, true); let before = 0; const hit = []; for (const t of towns) if (!t.dead) { before += t.pop; const lag = D[t.c]; if (lag < 60) { sick.set(t.id, yr + Math.round(lag / 25) * STEP); hit.push(t.id); } } note(yr, 'plague', { t: port.id, hit: hit.length, of: towns.filter(t => !t.dead).length }); }
    }
    for (const t of towns) {
      if (!t.dead) {
        t.cap = (30 + t.land * 9) * craft * (1 + .16 * Math.min(5, t.deg)) * (t.port ? 1.25 : 1) * (dry ? .35 + .65 * L.rain[t.c] : 1);
        t.pop += t.pop * .018 * STEP * (1 - t.pop / t.cap) ; t.pop = Math.max(t.pop, 1);
        if (sick.get(t.id) === yr) { t.pop *= .5 + .25 * r(); sick.delete(t.id); if (t.pop < 420 && t.id !== seat && r() < .5) t.fail = 'plague'; }
        if (dry && L.rain[t.c] < .3 && t.pop < 600 && t.id !== seat && r() < .12) t.fail = 'drought';
        if (t.fail || (yr - t.founded > 30 && t.pop < 62)) { t.dead = yr; t.pop = 0; note(yr, 'empty', { t: t.id, why: t.fail || 'hunger' }); territory(); }
      }
      while (t.pops.length < yr / STEP) t.pops.push(0); t.pops.push(Math.round(t.pop));
    }
    spread(yr);
    // a full town sends its younger families out
    const alive = towns.filter(t => !t.dead);
    for (const t of alive) {
      if (alive.length >= 34 || t.pop < 260 || t.pop < .16 * t.cap || yr - t.last < 40 || yr > END - 40 || r() < .72) continue;
      const { D, P: byBoat } = walk(t.c, 95, -1, t.port); let best = .3, site = -1;
      for (const c of cand) if (D[c] < 95) { const v = score[c] * Math.exp(-D[c] / 55); if (v > best * .8 && towns.every(o => gap(o.c, c) > (o.dead ? 4 : 11.5))) { if (v > best) { best = v; site = c; } } }
      t.last = yr; if (site < 0) continue;
      const { D: onFoot, P } = walk(t.c, 1e9, site), k = found(site, yr, t), sea = onFoot[site] > 100; t.pop -= k.pop * .6; note(yr, 'found', { t: k.id, from: t.id, sea });
      if (sea) { roads.push({ year: yr, a: t.id, b: k.id, sea: true, path: trace(byBoat, site), km: 0 }); t.deg++; k.deg++; } else build(t, k, trace(P, site), yr);
    }
    // busy neighbours tired of the long way round cut a direct road
    if (yr % 25 === 0) { let cut = null; const big = alive.filter(t => t.pop > 380); for (const a of big) for (const b of big) if (a.id < b.id && gap(a.c, b.c) < 48 && !roads.some(q => !q.sea && ((q.a === a.id && q.b === b.id) || (q.a === b.id && q.b === a.id)))) cut = !cut || a.pop * b.pop / gap(a.c, b.c) > cut.v ? { a, b, v: a.pop * b.pop / gap(a.c, b.c) } : cut;
      if (cut) { const { P } = walk(cut.a.c, 1e9, cut.b.c), path = trace(P, cut.b.c), news = path.filter(c => !road[c]).length; if (news > path.length * .35) { note(yr, 'road', { a: cut.a.id, b: cut.b.id }); build(cut.a, cut.b, path, yr); } else roads.push({ year: yr, a: cut.a.id, b: cut.b.id, path: [], km: 0 }); } }
    // the assembly follows the people
    const top = alive.slice().sort((a, b) => b.pop - a.pop)[0];
    if (top && towns[seat].dead) { note(yr, 'seat', { t: top.id, from: seat, fled: true }); seat = top.id; rival = 0; }
    else if (top && top.id !== seat && top.pop > 1.1 * towns[seat].pop) { if (++rival >= 5) { note(yr, 'seat', { t: top.id, from: seat }); seat = top.id; rival = 0; } } else rival = 0;
  }

  // ---- the island, its rivers and its summits are named by whoever first lives near them
  const known = (c, R) => { let b = null; for (const t of towns) if (gap(t.c, c) < R && (!b || t.founded < b.founded)) b = t; return b; };
  /* A river or summit is named in its first neighbours' speech; if their town dies, the nearest living town carries the name on. */
  const speech = t => { let seq = t.seq.slice(), q = t; while (q.dead) { const d = q.dead, nx = towns.filter(o => o.founded <= d && (!o.dead || o.dead > d)).sort((a, b) => gap(a.c, q.c) - gap(b.c, q.c))[0]; if (!nx) break; seq = seq.filter(e => e.year <= d).concat(nx.seq.filter(e => e.year > d && !seq.some(o => o.l === e.l && o.year <= d))); q = nx; } return seq; };
  const take = (opts, head, who) => { const year = who.founded, seq = speech(who); for (const [k, y] of opts) { const n = coin(k, head, year, seq, { why: y }); if (!usedCombo.has(head + k) && !usedForm.has(spell(n.form0))) { usedCombo.add(head + k); usedForm.add(spell(n.form0)); return n; } } return null; };
  // the island is named for what its first settlers saw: only things that are true of it are on offer
  const wooded = L.cells.reduce((s, c) => s + L.forest[c], 0) / L.cells.length, st0 = stat(first.c), see = [];
  let sxx = 0, syy = 0, sxy = 0; for (const c of L.cells) { const x = X(c) - cxs, y = Y(c) - cys; sxx += x * x; syy += y * y; sxy += x * y; }
  const half = (sxx + syy) / 2, off = Math.hypot((sxx - syy) / 2, sxy), aspect = Math.sqrt((half + off) / (half - off));
  if (aspect > 1.8) see.push(['long', `it is about ${aspect.toFixed(1)} times as long as it is wide`]);
  if (L.peak > 850) see.push(['high', `its summit reaches ${Math.round(L.peak)} m`]);
  if (wooded > .36) see.push(['green', 'woods cover much of it']); if (wooded < .24) see.push(['grass', 'most of it is open country']);
  if (st0.forest > .4) see.push(['oak', 'oaks stood near the first landing']); if (st0.forest > .6) see.push(['dark', 'thick woods came down to the first landing']);
  if (st0.sea > .5) see.push(['gull', 'the first landing was on an open shore']); else see.push(['seal', 'the first landing was in quiet water']);
  if (st0.slope > 18) see.push(['stone', 'the ground was steep at the first landing']);
  const island = take([...r.shuffle(see), ['far', 'the first boats came from out of sight of land'], ['lone', 'no other land is in sight']], 'island', first);
  const big = L.rivers.filter(v => v.main && v.len > 16).sort((a, b) => b.flow - a.flow).slice(0, 9), rivers = [];
  const longest = big.slice().sort((a, b) => b.len - a.len)[0];
  for (const v of big) {
    let who = null; for (let i = 0; i < v.path.length; i += 4) { const t = known(v.path[i], 14); if (t && (!who || t.founded < who.founded)) who = t; } if (!who) continue;
    const top = L.h[v.path[0]], grade = top / v.len, mid = v.path[v.path.length >> 1], o = [];
    if (v === longest) o.push(['long', 'no other river on the island is longer']); if (v === big[0]) o.push(['great', 'it carries the most water on the island']);
    if (grade > 7) o.push(['swift', `it drops ${Math.round(top)} m in ${(v.len * KM * 1.2).toFixed(0)} km`]); if (L.forest[mid] > .6) o.push(['dark', 'it runs under thick woods']); if (L.slope[mid] > 22) o.push(['stone', 'its middle course is steep']); if (L.rain[mid] > .75) o.push(['rain', 'it drains the wet side']); if (L.forest[mid] > .35) o.push([L.h[mid] < 170 ? 'oak' : 'pine', `${L.h[mid] < 170 ? 'oaks' : 'pines'} line its middle course`]); if (top > 330) o.push(['cold', 'it rises on high ground']); if (L.forest[mid] < .3) o.push(['grass', 'it crosses open country']);
    const s = v.path[0], e = v.path[v.path.length - 1]; o.push([compass(X(e) - X(s), Y(e) - Y(s)), `it flows ${compass(X(e) - X(s), Y(e) - Y(s))}`], ['clear', 'its water is clean']);
    const n = take(o, 'river', who); if (n) rivers.push({ id: v.id, path: v.path, flow: v.flow, len: v.len, name: n, by: who.id, into: v.into });
  }
  const peaks = [];
  L.peaks.forEach((c, i) => { const who = known(c, 60) || first, o = []; if (!i) o.push(['great', 'nothing on the island is higher']); if (L.h[c] > 700) o.push(['cold', 'snow lies late there']); if ((X(c) - cxs) * L.wind < -18) o.push(['wind', 'it takes the weather first']); if (L.rain[c] > .7) o.push(['rain', 'clouds break on it']); if (L.slope[c] > 26) o.push(['stone', 'its sides are bare']); o.push([compass(X(c) - cxs, Y(c) - cys), `it stands on the ${compass(X(c) - cxs, Y(c) - cys)} side`], ['high', 'it can be seen from far off'], ['lone', 'it stands apart']); const n = take(o, 'mountain', who); if (n) peaks.push({ c, x: X(c), y: Y(c), h: Math.round(L.h[c]), name: n, by: who.id }); });
  for (const e of log) if (e.type === 'bridge' && !rivers.some(v => v.id === e.river)) e.type = 'skip';
  const wasAlive = (t, y) => t.founded <= y && !(t.dead && t.dead <= y);
  G.laws.forEach((l, i) => {
    if (l.from === undefined) return; delete l.D; l.took = towns.filter(t => !t.dead && t.seq.some(q => q.l === i)).length;
    const ex = towns.map(t => { const q = t.seq.find(q => q.l === i); if (!q || q.year <= t.founded) return null; const e = life(t.name), k = e.findIndex(z => z.l === i); return k > 0 ? { t: t.id, year: q.year, a: e[k - 1].form, b: e[k].form, rank: (t.id === l.from ? -1e6 : 0) + q.year * 40 - t.pops[Math.min(t.pops.length - 1, q.year / STEP | 0)] } : null; }).filter(Boolean).sort((a, b) => a.rank - b.rank)[0];
    log.push({ year: l.year, type: 'law', say: l.say, l: i, from: l.from, took: l.took, of: towns.filter(t => !t.dead).length, ex: ex || null });
  });
  const story = log.filter(e => e.type !== 'skip').sort((a, b) => a.year - b.year);
  const seatAt = yr => { let s = 0; for (const e of story) if (e.type === 'seat' && e.year <= yr) s = e.t; return s; };
  const say = (k, t, yr) => spell(G.word(k, t.seq, yr));
  const words = (yr, t) => Object.keys(GLOSS).map(k => ({ key: k, gloss: GLOSS[k], old: spell(G.proto[k]), now: say(k, t, yr) }));
  /* one word as every living town says it, commonest form first */
  const wordMap = (k, yr) => { const m = new Map(); for (const t of towns) if (wasAlive(t, yr)) { const f = say(k, t, yr); if (!m.has(f)) m.set(f, []); m.get(f).push(t.id); } return [...m].map(([form, ids]) => ({ form, ids })).sort((a, b) => b.ids.length - a.ids.length); };
  /* two half-lines of weather lore, each a true pairing of words, spoken in one town's speech */
  const phrase = (parts, t, yr) => parts.map(([m, h]) => { const a = spell(G.word(m, t.seq, yr)), b = spell(G.word(h, t.seq, yr)); return G.headFirst ? `${b} ${a}` : `${a} ${b}`; });
  /* the quickest way between two towns, square by square along the roads and lanes of that year.
     Walkers make 28 km a day, boats 70, plus a quarter of a day to board and land. Ruined ports still take boats. */
  const len = (p, q) => Math.hypot(X(q) - X(p), Y(q) - Y(p)) * KM; let tripKey = '', tripWas = null;
  for (const q of roads) { q.km = 0; for (let i = 1; i < q.path.length; i++) q.km += len(q.path[i - 1], q.path[i]); }
  function journey(a, b, yr) {
    const key = [a, b, yr].join(); if (key === tripKey) return tripWas; tripKey = key; tripWas = null;
    const net = new Map(), tie = (p, q, t, sea) => { if (!net.has(p)) net.set(p, []); net.get(p).push([q, t, sea]); };
    for (const q of roads) if (q.year <= yr) for (let i = 1; i < q.path.length; i++) { const u = q.path[i - 1], v = q.path[i], t = q.sea ? len(u, v) / 70 + (!!L.land[u] !== !!L.land[v] ? .125 : 0) : len(u, v) / 28; tie(u, v, t, !!q.sea); tie(v, u, t, !!q.sea); }
    const from = towns[a].c, goal = towns[b].c, D = new Map([[from, 0]]), via = new Map(), open = new Map(D);
    while (open.size) { let u = -1, d = Infinity; for (const [c, t] of open) if (t < d) { d = t; u = c; } if (u === goal) break; open.delete(u);
      for (const [v, t, sea] of net.get(u) || []) if (d + t < (D.has(v) ? D.get(v) : Infinity) - 1e-9) { D.set(v, d + t); open.set(v, d + t); via.set(v, [u, sea]); } }
    if (!D.has(goal)) return null;
    const cells = [goal], how = []; while (cells[0] !== from) { const [u, sea] = via.get(cells[0]); cells.unshift(u); how.unshift(sea); }
    const here = new Map(towns.filter(t => t.founded <= yr).map(t => [t.c, t.id])), stops = [{ id: a, sea: false }], runs = []; let km = 0, sea = 0, boat = false;
    how.forEach((h, i) => { const d = len(cells[i], cells[i + 1]); km += d; if (h) { sea += d; boat = true; } if (!runs.length || runs[runs.length - 1].sea !== h) runs.push({ sea: h, path: [cells[i]] }); runs[runs.length - 1].path.push(cells[i + 1]); if (here.has(cells[i + 1])) { stops.push({ id: here.get(cells[i + 1]), sea: boat }); boat = false; } });
    return tripWas = { days: D.get(goal), km, sea, runs, stops };
  }
  /* a piece of weather lore that fits this island: rain falls where its wind meets the hills */
  const lore = [[['wind', 'mountain'], ['rain', 'field']], [['dark', 'mountain'], ['rain', 'valley']], [['clear', 'river'], ['dry', 'field']], [['cold', 'wind'], ['wide', 'shore']], [['swift', 'river'], ['rain', 'mountain']]][seed % 5];
  /* Dialects: keep joining the two groups of towns that differ least, until every pair left differs in over an eighth of its words. */
  function dialects(yr) {
    const live = towns.filter(t => wasAlive(t, yr)), ks = Object.keys(GLOSS), f = live.map(t => ks.map(k => say(k, t, yr))), d = f.map(a => f.map(b => a.reduce((s, x, i) => s + (x !== b[i]), 0) / ks.length));
    let g = live.map((t, i) => [i]); const gap = (a, b) => { let s = 0; for (const i of a) for (const j of b) s += d[i][j]; return s / a.length / b.length; };
    for (;;) { let best = .125, x = -1, y = -1; for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) { const v = gap(g[i], g[j]); if (v <= best) { if (v < best || x < 0) { best = v; x = i; y = j; } } } if (x < 0) break; g[x] = g[x].concat(g[y]); g.splice(y, 1); }
    return g.map(a => ({ lead: live[Math.min(...a)].id, ids: a.map(i => live[i].id) })).sort((a, b) => b.ids.length - a.ids.length || a.lead - b.lead);
  }
  const soundOf = (k, t, yr) => G.word(k, t.seq, yr);
  const loreText = ['Wind on the mountain, rain in the field.', 'Dark mountain, rain in the valley.', 'Clear river, dry field.', 'Cold wind, wide shore.', 'Swift river, rain on the mountain.'][seed % 5];
  return { seed, L, G, towns, roads, rivers, peaks, island, story, nameAt, life, fresh, seatAt, say, words, wordMap, phrase, lore, loreText, dialects, soundOf, journey, wasAlive };
}

const api = { W, H, KM, END, STEP, GLOSS, RULES, makeLand, makeLanguage, makeWorld, rng, spell, sayable };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Atlas = api;
})(this);
