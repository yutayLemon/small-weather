/* Town plans: streets grow out from the market along the real roads, and houses fill them in order.
   Everything is measured in metres from the market. No DOM, so node can test it. */
(function (root) {
'use strict';
const A = typeof module !== 'undefined' && module.exports ? require('./core.js') : root.Atlas;
const { W, H, STEP, END } = A, CELL = 200, PW = 1800, PH = 1200, PER = 5.5;   // PER: people to a house

class Grid {                                            // points filed by square, for quick "what is near here"
  constructor(size) { this.s = size; this.m = new Map(); }
  key(x, y) { return Math.floor(x / this.s) * 4096 + Math.floor(y / this.s); }
  add(x, y, v) { const k = this.key(x, y); if (!this.m.has(k)) this.m.set(k, []); this.m.get(k).push([x, y, v]); }
  near(x, y, r, f) { const n = Math.ceil(r / this.s); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const p of this.m.get(this.key(x + i * this.s, y + j * this.s)) || []) if (Math.hypot(p[0] - x, p[1] - y) < r && f(p)) return true; return false; }
}
const segDist = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy, t = q ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / q)) : 0; return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy); };
const soften = (p, k) => { while (k--) p = p.map((q, i) => i && i < p.length - 1 ? [(p[i - 1][0] + 2 * q[0] + p[i + 1][0]) / 4, (p[i - 1][1] + 2 * q[1] + p[i + 1][1]) / 4] : q); return p; };
function resample(p, step) { const o = [p[0]]; let need = step; for (let i = 1; i < p.length; i++) { let a = p[i - 1]; const b = p[i]; let d = Math.hypot(b[0] - a[0], b[1] - a[1]); while (d >= need && d > 0) { const t = need / d; a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; o.push(a); d -= need; need = step; } need -= d; } return o; }

function makePlan(w, id) {
  const t = w.towns[id], L = w.L, r = A.rng(w.seed * 131 + id * 17 + 3);
  const loc = c => [(c % W - t.x) * CELL, ((c / W | 0) - t.y) * CELL];
  const ph = [r() * 6, r() * 6, r() * 6, r() * 6];
  const at = (F, x, y) => { const gx = Math.max(0, Math.min(W - 1.001, t.x + x / CELL)), gy = Math.max(0, Math.min(H - 1.001, t.y + y / CELL)), a = gx | 0, b = gy | 0, u = gx - a, v = gy - b, i = b * W + a; return (F[i] * (1 - u) + F[i + 1] * u) * (1 - v) + (F[i + W] * (1 - u) + F[i + W + 1] * u) * v; };
  /* shore cells are only 1 m high, so limit the heights near sea level to keep the coast from bulging */
  const lvl = new Map(), low = c => { if (!lvl.has(c)) lvl.set(c, L.land[c] ? 4 : -4); return lvl.get(c); };
  const shore = (x, y) => { const gx = Math.max(0, Math.min(W - 2, t.x + x / CELL)), gy = Math.max(0, Math.min(H - 2, t.y + y / CELL)), a = gx | 0, b = gy | 0, u = gx - a, v = gy - b, i = b * W + a; return (low(i) * (1 - u) + low(i + 1) * u) * (1 - v) + (low(i + W) * (1 - u) + low(i + W + 1) * u) * v + .8 * Math.sin(x / 47 + ph[0]) * Math.sin(y / 53 + ph[1]) + .45 * Math.sin(x / 19 + ph[2] + y / 31) + .3 * Math.sin(y / 14 + ph[3]); };

  // rivers through the window
  const rivers = [];
  for (const v of L.rivers) {
    const pts = v.path.map(loc), inside = pts.map(p => Math.abs(p[0]) < PW * .5 + 500 && Math.abs(p[1]) < PH * .5 + 500); let i = 0;
    while (i < pts.length) { if (!inside[i]) { i++; continue; } let j = i; while (j < pts.length && inside[j]) j++; if (j - i > 1) { const f = L.flow[v.path[Math.min(j - 1, v.path.length - 2)]] || v.flow; rivers.push({ id: v.id, pts: resample(soften(resample(pts.slice(i, j), 50), 6), 24), wide: 3 + Math.sqrt(f) * .42 }); } i = j; }
  }
  const river = (x, y) => { let d = 1e9; for (const v of rivers) for (let i = 1; i < v.pts.length; i++) d = Math.min(d, segDist(x, y, v.pts[i - 1], v.pts[i]) - v.wide / 2); return d; };
  const dry = (x, y, m = 6) => shore(x, y) > .25 && river(x, y) > m;
  // the market takes the nearest good ground
  let mk = [0, 0]; find: for (const [q0, m0] of [[26, 12], [16, 6], [8, 2]]) for (let q = 0; q < 560; q += 12) for (let a = 0; a < 6.28; a += .3) { const x = Math.cos(a) * q, y = Math.sin(a) * q; if (dry(x, y, q0) && [0, 1.57, 3.14, 4.71].every(b => dry(x + q0 * Math.cos(b), y + q0 * Math.sin(b), m0))) { mk = [x, y]; break find; } }
  const [mx, my] = mk, inWin = (x, y) => Math.abs(x) < PW / 2 + 30 && Math.abs(y) < PH / 2 + 30;

  const most = Math.max(...t.pops), need = Math.ceil(most / PER) + 6; let reach = Math.min(560, 95 + Math.sqrt(need) * 13);
  let streets = [], pg = new Grid(24), hg, houses; const exits = [];
  const addStreet = s => { s.id = streets.length; streets.push(s); s.pts.forEach((p, i) => pg.add(p[0], p[1], s.id * 1000 + i)); return s; };
  // the roads that really leave this town; two that share a way out are drawn once
  const ways = w.roads.filter(q => !q.sea && q.path.length > 1 && (q.a === id || q.b === id)).sort((a, b) => a.year - b.year);
  for (const q of ways) {
    let c = q.path.slice(); if (c[0] !== t.c) c.reverse(); if (c[0] !== t.c) continue;
    let p = resample(soften(resample([mk, ...c.slice(2, 14).map(loc)], 40), 5), 12); p = p.filter(z => inWin(...z)); if (p.length < 4) continue;
    let k = p.length; for (let i = 5; i < p.length; i++) { if (pg.near(p[i][0], p[i][1], 16, z => Math.hypot(z[0] - mx, z[1] - my) > 60)) { let run = 0; for (let j = i; j < Math.min(p.length, i + 8); j++) if (pg.near(p[j][0], p[j][1], 24, () => true)) run++; if (run > 6) { k = i + 1; break; } } }
    const other = q.a === id ? q.b : q.a;
    if (k === p.length) { const e = p[p.length - 1]; exits.push({ x: e[0], y: e[1], to: [other], year: q.year, km: q.km }); } else { const e = exits[0]; if (e) { let b = e, bd = 1e9; const z = loc(c[Math.min(c.length - 1, 8)]); for (const o of exits) { const d = Math.hypot(o.x - z[0], o.y - z[1]); if (d < bd) { bd = d; b = o; } } b.to.push(other); } }
    addStreet({ pts: p.slice(0, k), main: true, year: q.year, parent: -1, at: 0 });
  }
  if (!streets.length) { const a = r() * 6.28; for (const s of [0, Math.PI]) { const p = []; for (let d = 0; d < reach; d += 12) { const x = mx + Math.cos(a + s) * d, y = my + Math.sin(a + s) * d; if (!dry(x, y)) break; p.push([x, y]); } if (p.length > 3) addStreet({ pts: p, main: true, year: t.founded, parent: -1, at: 0 }); } }

  // a town squeezed by water or hills spreads further out until everyone has a roof
  const roads0 = streets;
  for (let go = 0; go < 4; go++) {
    if (go) { reach = Math.min(640, reach * 1.22); streets = []; pg = new Grid(24); for (const q of roads0) addStreet(q); }
    // side streets leave the older ones, bend a little, and stop at water, at other streets or at open country
    const queue = streets.map(s => ({ s, depth: 0 }));
    while (queue.length && streets.length < 320) {
      const { s, depth } = queue.shift(); if (depth > 3) continue; let next = 3 + r.int(3);
      for (let i = 2; i < s.pts.length - 1; i++) {
        if (--next > 0) continue; next = 4 + r.int(4); const p = s.pts[i], q = s.pts[i + 1], from = Math.hypot(p[0] - mx, p[1] - my); if (from > reach) continue;
        for (const side of r() < .75 ? [1, -1] : [r() < .5 ? 1 : -1]) {
          let h = Math.atan2(q[1] - p[1], q[0] - p[0]) + side * (1.57 + (r() - .5) * .35); const turn = (r() - .5) * .05, len = 60 + r() * (150 + reach * .35) / (1 + depth * .5), pts = [p]; let x = p[0], y = p[1], joined = false;
          for (let d = 12; d < len; d += 12) {
            h += turn + (r() - .5) * .07; const nx = x + Math.cos(h) * 12, ny = y + Math.sin(h) * 12;
            if (!dry(nx, ny, 9) || Math.hypot(nx - mx, ny - my) > reach * 1.12) break;
            if (d > 24 && pg.near(nx, ny, 15, z => { pts.push([z[0], z[1]]); return true; })) { joined = true; break; }
            if (d > 12 && d < 50 && pg.near(nx, ny, 26, z => Math.floor(z[2] / 1000) !== s.id)) { pts.length = 0; break; }
            pts.push([nx, ny]); x = nx; y = ny;
          }
          if (pts.length < 4) continue; queue.push({ s: addStreet({ pts, main: false, year: s.year, parent: s.id, at: i, joined }), depth: depth + 1 });
        }
      }
    }

    // houses stand along both sides, front to the street
    hg = new Grid(16); houses = [];
    for (const s of streets) {
      let gapL = 0, gapR = 0; const f = resample(s.pts, 3);
      for (let i = 3; i < f.length - 1; i++) { const p = f[i], q = f[i + 1], ang = Math.atan2(q[1] - p[1], q[0] - p[0]);
        for (const side of [1, -1]) {
          if (side > 0 ? --gapL > 0 : --gapR > 0) continue;
          const a = 7 + r() * 4.5, b = 7 + r() * 4, off = 5 + b / 2 + r() * 1.5 + (s.main ? 1.5 : 0), x = p[0] - Math.sin(ang) * off * side, y = p[1] + Math.cos(ang) * off * side, from = Math.hypot(x - mx, y - my);
          if (from < 27 || !dry(x, y, 9) || !inWin(x, y) || pg.near(x, y, b / 2 + 2.6, () => true) || hg.near(x, y, 13, z => Math.hypot(z[0] - x, z[1] - y) < (a + z[2]) / 2 + .6)) continue;
          hg.add(x, y, a); houses.push({ x, y, a, b, ang: ang + (r() - .5) * .08, s: s.id, i: Math.min(s.pts.length - 1, Math.ceil(i / 4) + 1), year: s.year, rank: from * (s.main ? .72 : 1) + r() * 55 }); if (side > 0) gapL = Math.ceil((a + 1 + r() * 3) / 3); else gapR = Math.ceil((a + 1 + r() * 3) / 3);
        } }
    }
    if (houses.length >= need) break;
  }
  const per = Math.max(PER, (most + 1) / houses.length);
  houses.sort((p, q) => p.rank - q.rank);

  // what else a town has, each when it can afford it
  const when = f => { for (let i = t.founded / STEP; i < t.pops.length; i++) if (f(t.pops[i], i * STEP)) return i * STEP; return null; };
  let quay = null; if (t.port) { let best = null; for (let a = 0; a < 6.28; a += .06) for (let d = 30; d < 620; d += 6) { const x = mx + Math.cos(a) * d, y = my + Math.sin(a) * d; if (river(x, y) < 3) break; if (shore(x, y) < 0) { if (!best || d < best.d) best = { x, y, d, a }; break; } } if (best) { const e = 6, gx = shore(best.x + e, best.y) - shore(best.x - e, best.y), gy = shore(best.x, best.y + e) - shore(best.x, best.y - e); quay = { x: best.x, y: best.y, out: Math.atan2(-gy, -gx), from: when(p => p > 250) }; if (quay.from === null) quay = null; } }
  let mill = null; if (rivers.length) { let bd = 1e9; for (const v of rivers) for (let i = 1; i < v.pts.length; i++) { const p = v.pts[i], d = Math.abs(Math.hypot(p[0] - mx, p[1] - my) - reach * .62); if (d < bd && inWin(p[0] * 1.1, p[1] * 1.1) && shore(...p) > 1) { const an = Math.atan2(p[1] - v.pts[i - 1][1], p[0] - v.pts[i - 1][0]); for (const sd of [1, -1]) { const x = p[0] - Math.sin(an) * sd * (v.wide / 2 + 7), y = p[1] + Math.cos(an) * sd * (v.wide / 2 + 7); if (!pg.near(x, y, 13, () => true) && !hg.near(x, y, 13, () => true)) { bd = d; mill = { x, y, ang: an, from: when(p => p > 400) }; } } } } if (mill && mill.from === null) mill = null; }
  const wallYear = when(p => p > 3600); let wall = null;
  if (wallYear !== null) { const n = Math.round(t.pops[wallYear / STEP] / per), hs = houses.slice(0, n); wall = { from: wallYear, pts: ring(hs, mx, my) }; }
  const state = yr => {                                  // which houses stand in a year, and which of them are lived in
    const i = Math.round(yr / STEP); let peak = 0; for (let k = Math.max(0, i - 12); k <= i; k++) peak = Math.max(peak, t.pops[k] || 0);
    const dead = t.dead && t.dead <= yr; if (dead) peak = Math.max(...t.pops); const full = Math.round((t.pops[i] || 0) / per), all = Math.round(peak / per), show = [], ext = new Array(streets.length).fill(0);
    for (const h of houses) { if (show.length >= Math.max(all, full)) break; show.push(h); ext[h.s] = Math.max(ext[h.s], h.i); }
    for (let k = streets.length - 1; k >= 0; k--) { const s = streets[k]; if (s.main && s.year <= yr) ext[k] = s.pts.length - 1; else if (ext[k] && s.joined && ext[k] > s.pts.length * .6) ext[k] = s.pts.length - 1; if (ext[k] && s.parent >= 0) ext[s.parent] = Math.max(ext[s.parent], s.at); }
    return { show, full: dead ? 0 : full, ext, dead };
  };
  return { t, id, market: mk, rivers, streets, houses, exits, quay, mill, wall, reach, need, shore, river, dry, state, height: (x, y) => at(L.h, x, y), forest: (x, y) => at(L.forest, x, y), farm: (x, y) => at(L.farm, x, y), PW, PH, per };
}
/* a rounded wall around the houses: the furthest house in each direction, smoothed */
function ring(hs, mx, my) {
  const N = 48, d = new Array(N).fill(0); for (const h of hs) { const a = Math.atan2(h.y - my, h.x - mx), k = Math.floor((a / 6.28318 + 1) * N) % N; for (const j of [-1, 0, 1]) d[(k + j + N) % N] = Math.max(d[(k + j + N) % N], Math.hypot(h.x - mx, h.y - my) * (j ? .96 : 1)); }
  let e = d.map(v => Math.max(v, 70) + 20); for (let q = 0; q < 3; q++) e = e.map((v, i) => Math.max(v * .92, (e[(i + N - 1) % N] + 2 * v + e[(i + 1) % N]) / 4));
  return e.map((v, i) => { const a = (i + .5) / N * 6.28318; return [mx + Math.cos(a) * v, my + Math.sin(a) * v]; });
}
const api = { makePlan, PW, PH, PER };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Plan = api;
})(this);
