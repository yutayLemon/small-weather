/* Starling Hour: the flock. No drawing here, so node can test it.
   Units are roughly metres and seconds; x across, y up, z away. A bird knows only its nearest few neighbours, however far off they are. */
(root => {
const rng = s => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const MAXK = 20, CELL = 9, DIM = 40, HALF = DIM * CELL / 2, CRUISE = 11, ROOST = { x: 34, z: 0 };
const FLY = 0, DOWN = 1, ASLEEP = 2;

class Flock {
  constructor(n, seed = 1, k = 7) {
    const R = this.R = rng(seed); this.n = n; this.k = k; this.t = 0; this.hawk = null; this.going = false; this.tick = 0; this.gust = 3; this.follow = 2.4;
    this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.a = new Float32Array(n * 3); this.near = new Int32Array(n * MAXK).fill(-1); this.fear = new Float32Array(n); this.bank = new Float32Array(n); this.state = new Uint8Array(n); this.nerve = new Float32Array(n);
    this.head = new Int32Array(DIM * DIM * DIM); this.next = new Int32Array(n);
    for (let i = 0; i < n; i++) { const r = 26 * Math.cbrt(R()), u = R() * 2 - 1, f = R() * 6.283, s = Math.sqrt(1 - u * u); this.p.set([r * s * Math.cos(f) * 1.5, 48 + r * u * .5, r * s * Math.sin(f)], i * 3); this.v.set([CRUISE + (R() - .5) * 3, (R() - .5) * 2, (R() - .5) * 3], i * 3); this.nerve[i] = R(); }
    this.grid(); for (let i = 0; i < n; i++) this.look(i);
  }
  cell(v, lo) { const c = Math.floor((v - lo) / CELL); return c < 0 ? 0 : c >= DIM ? DIM - 1 : c; }
  grid() { const { p, head, next, n } = this; head.fill(-1); for (let i = 0; i < n; i++) { if (this.state[i] === ASLEEP) continue; const c = (this.cell(p[3 * i], -HALF) * DIM + this.cell(p[3 * i + 1], -40)) * DIM + this.cell(p[3 * i + 2], -HALF); next[i] = head[c]; head[c] = i; } }
  /* find the nearest k, looking outwards one shell of cells at a time */
  look(i) {
    const { p, head, next, near, k } = this, x = p[3 * i], y = p[3 * i + 1], z = p[3 * i + 2], cx = this.cell(x, -HALF), cy = this.cell(y, -40), cz = this.cell(z, -HALF), D = this.D ||= new Float32Array(MAXK), o = i * MAXK; let got = 0;
    for (let r = 0; r < 7; r++) {
      for (let a = -r; a <= r; a++) { const X = cx + a; if (X < 0 || X >= DIM) continue; for (let b = -r; b <= r; b++) { const Y = cy + b; if (Y < 0 || Y >= DIM) continue; const edge = Math.abs(a) === r || Math.abs(b) === r; for (let c = -r; c <= r; c += edge || !r ? 1 : 2 * r) { const Z = cz + c; if (Z < 0 || Z >= DIM) continue;
        for (let j = head[(X * DIM + Y) * DIM + Z]; j >= 0; j = next[j]) { if (j === i) continue; const d = (p[3 * j] - x) ** 2 + (p[3 * j + 1] - y) ** 2 + (p[3 * j + 2] - z) ** 2; if (got === k && d >= D[k - 1]) continue; let q = got < k ? got++ : k - 1; while (q > 0 && D[q - 1] > d) { D[q] = D[q - 1]; near[o + q] = near[o + q - 1]; q--; } D[q] = d; near[o + q] = j; } } } }
      if (got === k && D[k - 1] < (r * CELL) ** 2) break;
    }
    for (let q = got; q < MAXK; q++) near[o + q] = -1;
  }
  startle(x, y, z) { this.hawk = { x, y, z, vx: 0, vy: 0, vz: 0, left: 14, on: -1 }; }
  step(dt) {
    const { p, v, a, near, n, k, fear, bank, state, R } = this; this.t += dt; this.tick++; this.grid();
    const phase = this.tick % 5; for (let i = phase; i < n; i += 5) if (state[i] !== ASLEEP) this.look(i);
    const h = this.hawk, wind = this.t * .11, gx = Math.cos(wind) * 16, gz = Math.sin(wind) * 12, gy = 44 + 9 * Math.sin(this.t * .17);
    let cx = 0, cy = 0, cz = 0, up = 0; for (let i = 0; i < n; i++) if (state[i] === FLY) { cx += p[3 * i]; cy += p[3 * i + 1]; cz += p[3 * i + 2]; up++; }
    this.mid = up ? [cx / up, cy / up, cz / up] : [0, 0, 0]; this.up = up;
    for (let i = 0; i < n; i++) {
      const o = 3 * i; if (state[i] === ASLEEP) continue; const x = p[o], y = p[o + 1], z = p[o + 2], ux = v[o], uy = v[o + 1], uz = v[o + 2]; let ax = 0, ay = 0, az = 0, mx = 0, my = 0, mz = 0, sx = 0, sy = 0, sz = 0, c = 0, worry = 0;
      for (let q = i * MAXK, e = q + k; q < e; q++) { const j = near[q]; if (j < 0 || state[j] === ASLEEP) continue; const J = 3 * j, dx = p[J] - x, dy = p[J + 1] - y, dz = p[J + 2] - z, d2 = dx * dx + dy * dy + dz * dz + .01; c++; mx += dx; my += dy; mz += dz; sx += v[J]; sy += v[J + 1]; sz += v[J + 2]; if (fear[j] > worry) worry = fear[j]; if (d2 < 5) { const f = (1 / Math.sqrt(d2) - .447) * 13; ax -= dx * f; ay -= dy * f; az -= dz * f; } }
      if (c) { const off = Math.hypot(mx, my, mz) / c, pull = Math.min(3.4, .3 + off * .85), own = state[i] === FLY ? 1 : .3; /* birds at the edge feel it most */ ax += ((sx / c - ux) * this.follow + mx / c * pull) * own; ay += ((sy / c - uy) * this.follow + my / c * pull) * own; az += ((sz / c - uz) * this.follow + mz / c * pull) * own; }
      /* fear is caught from neighbours, a little weaker each time, so it crosses the flock as a wave */
      fear[i] = Math.max(0, fear[i] - dt * 1.5, worry > .25 && fear[i] < .12 ? worry * .955 - .02 : 0);
      if (state[i] === FLY) { /* everyone vaguely keeps near the roost, and off the ground */
        const hx = gx - x, hy = gy - y, hz = gz - z, far = Math.hypot(hx, hz) + .1, out = Math.max(0, far - 24) * .42, away = -(ux * hx + uz * hz) / far; const w = (away > -4 ? Math.min(15, out) : Math.min(3, out)) / far; ax += hx * w; az += hz * w; ay += hy * .06 - uy * .3;
        /* gusts: broad, slow, and different from place to place, so one side of the flock turns before the other */
        const T = this.t; ax += this.gust * Math.sin(z * .071 + T * .53 + 2 * Math.sin(y * .05 + T * .21)); az += this.gust * Math.sin(x * .064 - T * .47 + 1.7 * Math.sin(y * .06 - T * .27)); ay += this.gust * .55 * Math.sin((x + z) * .055 + T * .61); if (y < 17) ay += (17 - y) * 1.1; if (y > 82) ay -= (y - 82) * .6;
        if (this.going && this.t - this.going > 1 + this.nerve[i] * 17) state[i] = DOWN;
      } else { const hx = ROOST.x + (this.nerve[i] * 97 % 1 - .5) * 34 - x, hz = ROOST.z + (this.nerve[i] * 41 % 1 - .5) * 16 - z, d = Math.hypot(hx, hz) + 1, want = Math.max(0, d - 9) * .8; ax += hx / d * 14 - ux * .5; az += hz / d * 14 - uz * .5; ay += (want - y) * .7 - uy * .6; if (y < 2.6 && d < 30 || y < .4) { state[i] = ASLEEP; p[o + 1] = 0; continue; } }
      if (h) { const dx = x - h.x, dy = y - h.y, dz = z - h.z, d = Math.hypot(dx, dy, dz) + .01; if (d < 15) { const f = (15 - d) * 5.5 / d; ax += dx * f; ay += dy * f; az += dz * f; fear[i] = 1; } }
      const g = (.5 + fear[i]) * 5; ax += (R() - .5) * g; ay += (R() - .5) * g * .6; az += (R() - .5) * g;
      const A = Math.hypot(ax, ay, az), M = 26 + 34 * fear[i]; if (A > M) { ax *= M / A; ay *= M / A; az *= M / A; } a[o] = ax; a[o + 1] = ay; a[o + 2] = az;
      const V = Math.hypot(ux, uy, uz) + .01, side = Math.hypot(ax - ux * (ax * ux + ay * uy + az * uz) / (V * V), az - uz * (ax * ux + ay * uy + az * uz) / (V * V)); bank[i] += (Math.min(1, side / 24 + fear[i] * .7) - bank[i]) * Math.min(1, dt * 7);
    }
    for (let i = 0; i < n; i++) { if (state[i] === ASLEEP) continue; const o = 3 * i; let x = v[o] + a[o] * dt, y = v[o + 1] + a[o + 1] * dt, z = v[o + 2] + a[o + 2] * dt; const s = Math.hypot(x, y, z) + .001, want = CRUISE + 5 * fear[i], f = (s + (want - s) * Math.min(1, dt * 2.5)) / s; v[o] = x *= f; v[o + 1] = y *= f; v[o + 2] = z *= f; p[o] += x * dt; p[o + 1] = Math.max(0, p[o + 1] + y * dt); p[o + 2] += z * dt; }
    if (h) this.hunt(h, dt);
  }
  hunt(h, dt) {
    const { p, n, state } = this; h.left -= dt; let best = 1e9; if (h.left > 2) for (let i = 0; i < n; i += 3) { if (state[i] === ASLEEP) continue; const d = (p[3 * i] - h.x) ** 2 + (p[3 * i + 1] - h.y) ** 2 + (p[3 * i + 2] - h.z) ** 2; if (d < best) { best = d; h.on = i; } }
    const o = 3 * Math.max(0, h.on), out = h.left <= 2 || h.on < 0, m = this.mid, tx = out ? h.x + h.vx : p[o] * .45 + m[0] * .55, ty = out ? h.y + 20 : p[o + 1] * .45 + m[1] * .55, tz = out ? h.z + h.vz : p[o + 2] * .45 + m[2] * .55, d = Math.hypot(tx - h.x, ty - h.y, tz - h.z) + .1, s = 19;
    h.vx += ((tx - h.x) / d * s - h.vx) * dt * 1.3; h.vy += ((ty - h.y) / d * s - h.vy) * dt * 1.3; h.vz += ((tz - h.z) / d * s - h.vz) * dt * 1.3; h.x += h.vx * dt; h.y += h.vy * dt; h.z += h.vz * dt; if (h.left < -1) this.hawk = null;
  }
  roost() { if (!this.going) this.going = this.t + .001; }
  rise() { this.going = false; const { p, v, state, R, n } = this; for (let i = 0; i < n; i++) if (state[i]) { state[i] = FLY; p[3 * i + 1] = Math.max(p[3 * i + 1], .5 + R() * 3); v.set([-6 + (R() - .5) * 5, 7 + R() * 4, (R() - .5) * 5], 3 * i); this.fear[i] = .6; } }
  /* how many separate flocks? birds within reach of one another belong together; a handful of strays doesn't count */
  flocks(reach = 8) {
    const { p, n, state } = this, up = new Int32Array(n).map((_, i) => i), find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, b = new Map(), key = (x, y, z) => (x + 500) * 1e6 + (y + 500) * 1e3 + z + 500;
    for (let i = 0; i < n; i++) { if (state[i] !== FLY) continue; const X = Math.floor(p[3 * i] / reach), Y = Math.floor(p[3 * i + 1] / reach), Z = Math.floor(p[3 * i + 2] / reach); for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) for (let d = -1; d < 2; d++) for (const j of b.get(key(X + a, Y + c, Z + d)) || []) { if ((p[3 * i] - p[3 * j]) ** 2 + (p[3 * i + 1] - p[3 * j + 1]) ** 2 + (p[3 * i + 2] - p[3 * j + 2]) ** 2 < reach * reach) { const u = find(i), w = find(j); if (u !== w) up[u] = w; } } const q = key(X, Y, Z); if (b.has(q)) b.get(q).push(i); else b.set(q, [i]); }
    const size = new Map(); let alone = 0; for (let i = 0; i < n; i++) if (state[i] === FLY) { const r = find(i); size.set(r, (size.get(r) || 0) + 1); } const big = [...size.values()].filter(s => s >= 15 || (alone += s, false)).sort((a, c) => c - a); return { big, alone };
  }
  order() { const { v, n, state } = this; let x = 0, y = 0, z = 0, c = 0; for (let i = 0; i < n; i++) { if (state[i] !== FLY) continue; const s = Math.hypot(v[3 * i], v[3 * i + 1], v[3 * i + 2]); x += v[3 * i] / s; y += v[3 * i + 1] / s; z += v[3 * i + 2] / s; c++; } return c ? Math.hypot(x, y, z) / c : 0; }
}
const api = { Flock, FLY, DOWN, ASLEEP, ROOST, MAXK }; if (typeof module !== 'undefined') module.exports = api; else root.Starlings = api;
})(globalThis);
