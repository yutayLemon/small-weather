/* A snow crystal on a honeycomb of cells, after Clifford Reiter's 2005 model. Each cell holds some water; at 1 or
   more it is ice. Vapour drifts between open cells, and cells touching ice keep what reaches them.
   humid: vapour in the open air (0-1). feed: extra vapour that settles straight onto the edge. No DOM. */
(function (root) {
'use strict';
class Flake {
  constructor(R = 200, humid = .5, feed = .001) {
    this.R = R; this.N = 2 * R + 3; const N = this.N, n = N * N; this.s = new Float32Array(n).fill(humid); this.u = new Float32Array(n); this.wet = new Uint8Array(n); this.ice = new Uint8Array(n); this.born = new Uint16Array(n);
    this.humid = humid; this.feed = feed; this.age = 0; this.reach = 0; this.mid = (R + 1) * N + R + 1; const c = []; this.rim = [];
    for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const d = Math.max(Math.abs(a), Math.abs(b), Math.abs(a + b)); if (d < R) c.push(this.mid + b * N + a); else if (d === R) this.rim.push(this.mid + b * N + a); }
    this.cells = Int32Array.from(c); this.near = [1, -1, N, -N, N - 1, 1 - N]; this.freeze(this.mid, 1); this.s[this.mid] = 1;
  }
  far(i) { const N = this.N, b = Math.floor(i / N) - this.R - 1, a = i % N - this.R - 1; return Math.max(Math.abs(a), Math.abs(b), Math.abs(a + b)); }
  freeze(i, t) { this.ice[i] = 1; this.wet[i] = 1; this.born[i] = t; for (const d of this.near) this.wet[i + d] = 1; this.reach = Math.max(this.reach, this.far(i)); }
  /* falling into different air: the open cells around the crystal take on the new humidity */
  air(humid, feed) { this.feed = feed; if (humid !== this.humid) { const k = humid / this.humid; for (const i of this.cells) if (!this.wet[i]) this.s[i] *= k; this.humid = humid; } }
  step() {
    const { s, u, wet, ice, cells, rim, feed } = this, N = this.N; this.age++; for (const i of rim) s[i] = this.humid;
    for (let k = 0; k < cells.length; k++) { const i = cells[k]; u[i] = wet[i] ? 0 : s[i]; } for (const i of rim) u[i] = s[i];
    const now = []; for (let k = 0; k < cells.length; k++) { const i = cells[k], v = u[i] * .5 + (u[i + 1] + u[i - 1] + u[i + N] + u[i - N] + u[i + N - 1] + u[i - N + 1]) / 12; if (wet[i]) { s[i] += v + feed; if (s[i] >= 1 && !ice[i]) now.push(i); } else s[i] = v; }
    for (const i of now) this.freeze(i, this.age);
  }
  get full() { return this.reach >= this.R * .93; }
}
/* A fall: a list of stages {to, humid, feed}, `to` being how far out (0-1) the stage lasts */
function wind(r) { const n = 4 + Math.floor(r() * 5), o = []; let at = .04 + r() * .1; for (let i = 0; i < n; i++) { o.push({ to: at, humid: .3 + .5 * r(), feed: 10 ** (-4 + 2.1 * r()) }); at += (1 - at) / (n - i) * (.6 + .8 * r()); } o[n - 1].to = 1; return o; }
function rng(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const api = { Flake, wind, rng };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Snow = api;
})(this);
