/* A small voice. A buzzing (or hissing) source runs through a chain of resonances whose pitches move the way
   a mouth moves them. It takes the engine's sounds [{s, st}] and returns samples. No recordings and no DOM. */
(function (root) {
'use strict';
const SR = 22050;
const VOWEL = { a: [730, 1200, 2500], e: [500, 1800, 2500], i: [290, 2250, 2950], o: [480, 900, 2450], u: [310, 780, 2300], 'ö': [400, 1500, 2250], 'ü': [290, 1800, 2200] };
const GLIDE = { ai: 'ai', au: 'au', ie: 'ie', uo: 'uo' }, LONG = { 'ā': 'a', 'ē': 'e', 'ī': 'i', 'ō': 'o', 'ū': 'u' };
/* place: where the resonances head while the mouth is closed; hiss: [centre, width, loudness] */
const CONS = {
  p: { stop: 1, f: [200, 800, 2200], hiss: [900, 1600, .25] }, b: { stop: 1, voiced: 1, f: [200, 800, 2200], hiss: [900, 1600, .12] },
  t: { stop: 1, f: [200, 1750, 2700], hiss: [4300, 1800, .5] }, d: { stop: 1, voiced: 1, f: [200, 1750, 2700], hiss: [4000, 1800, .25] },
  k: { stop: 1, velar: 1, f: [200, 1900, 2300], hiss: [1900, 700, .5] }, g: { stop: 1, voiced: 1, velar: 1, f: [200, 1900, 2300], hiss: [1900, 700, .25] },
  ch: { stop: 1, slow: 1, f: [200, 1900, 2600], hiss: [2900, 1300, .5] },
  s: { fric: 1, ms: 105, f: [250, 1700, 2600], hiss: [6300, 1800, .5] }, sh: { fric: 1, ms: 110, f: [250, 1900, 2500], hiss: [2900, 1200, .5] },
  f: { fric: 1, ms: 90, f: [250, 900, 2300], hiss: [5000, 6000, .16] }, th: { fric: 1, ms: 85, f: [250, 1400, 2600], hiss: [5800, 5000, .15] },
  v: { fric: 1, ms: 65, voiced: .45, f: [250, 900, 2300], hiss: [5000, 6000, .06] }, dh: { fric: 1, ms: 60, voiced: .5, f: [260, 1400, 2600], hiss: [5800, 5000, .05] }, gh: { fric: 1, ms: 65, voiced: .5, velar: 1, f: [280, 1500, 2300], hiss: [1600, 800, .08] },
  h: { breath: 1, ms: 70 },
  m: { ms: 75, voiced: .95, wide: 1, f: [260, 1000, 2200] }, n: { ms: 70, voiced: .95, wide: 1, f: [260, 1550, 2550] }, ng: { ms: 75, voiced: .95, wide: 1, f: [260, 2000, 2700] },
  l: { ms: 65, voiced: .95, f: [360, 1200, 2750] }, r: { ms: 60, voiced: .95, f: [420, 1250, 1650] }, w: { ms: 65, voiced: .95, f: [300, 650, 2300] }, y: { ms: 60, voiced: .95, f: [280, 2250, 3000] },
};
const isV = s => !!(VOWEL[s] || LONG[s] || GLIDE[s]);
const edge = (s, last) => { if (GLIDE[s]) return VOWEL[s[last ? 1 : 0]]; return VOWEL[LONG[s] || s]; };

/* one entry a stretch: ms, f resonances, v voice, h breath, z hiss loudness, c hiss centre, b hiss width, n widened, st stressed */
function plan(w) {
  const o = [], REST = [500, 1500, 2500], add = q => o.push({ v: 0, h: 0, z: 0, c: 4000, b: 2000, n: 0, st: 0, ...q });
  add({ ms: 30, f: REST });
  for (let i = 0; i < w.length; i++) {
    const s = w[i].s, prev = w[i - 1], next = w[i + 1];
    if (isV(s)) { const long = LONG[s] || GLIDE[s], open = !next, ms = (long ? 185 : 95) * (w[i].st ? 1.2 : .9) * (open ? 1.3 : 1), v = w[i].st ? 1 : .72, st = w[i].st ? 1 : 0; if (GLIDE[s]) { add({ ms: ms * .5, f: edge(s, 0), v, st }); add({ ms: ms * .5, f: edge(s, 1), v: v * .9, st }); } else add({ ms, f: edge(s), v, st }); continue; }
    const c = CONS[s] || CONS.h, near = next && isV(next.s) ? edge(next.s, 0) : prev && isV(prev.s) ? edge(prev.s, 1) : REST, twin = next && next.s === s, copy = prev && prev.s === s;
    if (c.breath) { add({ ms: c.ms, f: near, h: .5 }); continue; }
    const f = c.velar ? [c.f[0], Math.max(900, near[1] * 1.08), Math.max(2000, near[1] * 1.08 + 300)] : c.f, hiss = c.velar ? [f[1], c.hiss[1], c.hiss[2]] : c.hiss;
    if (c.stop) { add({ ms: (copy ? 50 : 65) * (c.voiced ? .85 : 1), f, v: c.voiced ? .13 : 0 }); if (twin) continue; add({ ms: c.slow ? 75 : 14, f, z: hiss[2], c: hiss[0], b: hiss[1], v: c.voiced ? .1 : 0, sharp: 1 }); if (!c.voiced && !c.slow) add({ ms: next && isV(next.s) ? 28 : 40, f: near, h: .3 }); }
    else if (c.fric) add({ ms: c.ms, f, v: c.voiced || 0, z: hiss[2], c: hiss[0], b: hiss[1] });
    else add({ ms: c.ms, f, v: c.voiced, n: c.wide || 0 });
  }
  add({ ms: 90, f: o[o.length - 1].f }); return o;
}
const smooth = (a, R) => { const n = a.length, o = new Float32Array(n); let t = 0, k = 0; for (let i = 0; i < Math.min(R, n); i++) { t += a[i]; k++; } for (let i = 0; i < n; i++) { if (i + R < n) { t += a[i + R]; k++; } if (i - R - 1 >= 0) { t -= a[i - R - 1]; k--; } o[i] = t / k; } return o; };

function speak(w, pitch = 122) {
  const parts = plan(w), T = Math.round(parts.reduce((a, q) => a + q.ms, 0)), key = {}; for (const k of ['f1', 'f2', 'f3', 'v', 'h', 'z', 'c', 'b', 'n', 'st']) key[k] = new Float32Array(T);
  let t = 0; for (const q of parts) { const end = Math.min(T, Math.round(t + q.ms)); for (let i = Math.round(t); i < end; i++) { key.f1[i] = q.f[0]; key.f2[i] = q.f[1]; key.f3[i] = q.f[2]; for (const k of ['v', 'h', 'z', 'c', 'b', 'n', 'st']) key[k][i] = q[k]; } t += q.ms; }
  for (const k of ['f1', 'f2', 'f3']) key[k] = smooth(smooth(key[k], 14), 10); key.v = smooth(smooth(key.v, 6), 5); key.h = smooth(key.h, 6); key.z = smooth(key.z, 3); key.n = smooth(key.n, 6); key.st = smooth(smooth(key.st, 30), 30);
  const N = Math.floor(T * SR / 1000), out = new Float32Array(N), bank = [0, 0, 0, 0, 0].map(() => ({ y1: 0, y2: 0, a: 0, b: 0, c: 0 })), hz = { y1: 0, y2: 0, a: 0, b: 0, c: 0 };
  const tune = (q, f, bw) => { const r = Math.exp(-Math.PI * bw / SR); q.c = -r * r; q.b = 2 * r * Math.cos(2 * Math.PI * f / SR); q.a = 1 - q.b - q.c; }, step = (q, x) => { const y = q.a * x + q.b * q.y1 + q.c * q.y2; q.y2 = q.y1; q.y1 = y; return y; };
  let ph = 0, seed = 20011, was = 0, wob = 0, f0 = pitch, k0 = -1, hp = 0; const noise = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x3fffffff - 1; };
  for (let i = 0; i < N; i++) {
    const k = Math.min(T - 1, Math.floor(i * 1000 / SR));
    if (k !== k0) { k0 = k; const nz = key.n[k], fall = 1.08 - .24 * k / T; wob = Math.sin(k * .031) * .008; f0 = pitch * (fall + key.st[k] * .2 + wob);
      tune(bank[0], key.f1[k], 60 + 90 * nz); tune(bank[1], key.f2[k], 90 + 160 * nz); tune(bank[2], key.f3[k], 130 + 170 * nz); tune(bank[3], 3500, 220); tune(bank[4], 4500, 280);
      const c = Math.min(key.c[k], 9500), b = key.b[k]; tune(hz, c, b); const wv = 2 * Math.PI * c / SR, re = 1 - hz.b * Math.cos(wv) - hz.c * Math.cos(2 * wv), im = hz.b * Math.sin(wv) + hz.c * Math.sin(2 * wv); hz.a = Math.hypot(re, im); }
    ph += f0 / SR; if (ph >= 1) ph -= 1;
    const g = ph < .4 ? .5 * (1 - Math.cos(Math.PI * ph / .4)) : ph < .56 ? Math.cos(Math.PI / 2 * (ph - .4) / .16) : 0, d = (g - was) * 6; was = g;   // the folds open slowly and snap shut
    const nx = noise(); let x = d * key.v[k] * (1 + .03 * nx) + nx * .09 * key.h[k] + nx * .012 * key.v[k]; for (const q of bank) x = step(q, x);
    const n1 = nx; x += step(hz, n1 - hp) * key.z[k] * .4; hp = n1 * .5; out[i] = x;
  }
  let top = 0; for (const x of out) top = Math.max(top, Math.abs(x)); if (top > 0) for (let i = 0; i < N; i++) out[i] *= .8 / top;
  return { data: out, sr: SR, parts };
}
const api = { speak, plan, SR, VOWEL, CONS, isV };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Voice = api;
})(this);
