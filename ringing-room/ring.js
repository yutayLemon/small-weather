/* Change ringing: rows, place notation, methods and bell sound. No DOM, so node can test it. */
(function (root) {
'use strict';
/* Place notation says which places stay put; every other neighbouring pair swaps. "x" means all swap.
   Each comma-separated part is a palindrome written up to its middle. */
const split = s => s.replace(/x/g, '.x.').split('.').filter(Boolean);
function expand(pn) { return pn.split(',').flatMap(p => { const a = split(p); return a.concat(a.slice(0, -1).reverse()); }); }
function change(row, c) { const o = row.slice(), stay = c === 'x' ? '' : c; for (let i = 0; i < row.length; i++) { if (stay.includes(String(i + 1))) continue; if (i + 1 >= row.length || stay.includes(String(i + 2))) throw Error(`bad change ${c} on ${row.length}`); o[i] = row[i + 1]; o[i + 1] = row[i]; i++; } return o; }
const rounds = n => Array.from({ length: n }, (_, i) => i + 1);

/* calls: what replaces the end of a lead. touch: a longer piece, one letter a lead (p plain, b bob, s single) */
const METHODS = [
  { id: 'hunt', name: 'Plain Hunt', n: 6, pn: 'x,16', course: 12, about: 'The simplest pattern. Every bell walks from the front to the back and home again, one place at a time.' },
  { id: 'bobd', name: 'Plain Bob Doubles', n: 5, pn: '5.1.5.1.5,125', course: 40, b: '145', all: 'pppbpppbpppb', about: 'Plain hunt with a small twist: whenever the treble leads, one pair of bells dodges, and the pattern turns into a new one.' },
  { id: 'grand', name: 'Grandsire Doubles', n: 5, pn: '3,1.5.1.5.1', course: 30, b: '3.1', s: '3.123', all: 'pbpbpspbpbps', about: 'One of the oldest methods, from the 1600s. Two bells hunt instead of one, and the twist comes right at the start of each lead.' },
  { id: 'sted', name: 'Stedman Doubles', n: 5, pn: '3.1.5.3.1.3,1', course: 60, about: 'Named after Fabian Stedman, who wrote about it in 1677. The front three bells work quickly or slowly while the back two dodge.' },
  { id: 'bobm', name: 'Plain Bob Minor', n: 6, pn: 'x16x16x16,12', course: 60, b: '14', s: '1234', all: 'ppppbppppbppppsppppbppppbpppbppppbppspppssppppsppsppppssspbs', about: 'The six-bell classic, and the one most ringers learn first.' },
  { id: 'clem', name: 'St Clement’s Minor', n: 6, pn: 'x16x36x36,12', course: 60, about: 'A close relative of Plain Bob, with extra places made in the middle that keep some bells working in pairs.' },
  { id: 'kent', name: 'Kent Treble Bob Minor', n: 6, pn: '34x34.16x12x16x12x16,16', course: 120, about: 'Here the treble dodges too, so it takes twice as long to walk to the back and home.' },
  { id: 'camb', name: 'Cambridge Surprise Minor', n: 6, pn: 'x36x14x12x36x14x56,12', course: 120, b: '14', all: 'ppppbppbpbppppbppbpbppppbppbpb', about: 'A harder class of method. Something happens under the treble each time it crosses from one pair of places to the next.' },
  { id: 'trip', name: 'Grandsire Triples', n: 7, pn: '3,1.7.1.7.1.7.1', course: 70, about: 'Seven bells changing, usually with a big tenor bell keeping time behind them. Here the seven ring alone.' },
  { id: 'major', name: 'Plain Bob Major', n: 8, pn: 'x18x18x18x18,12', course: 112, about: 'Plain Bob on eight. All 40,320 orders were rung in one go by hand in 1963; it took almost 18 hours.' },
  { id: 'cammaj', name: 'Cambridge Surprise Major', n: 8, pn: 'x38x14x1258x36x14x58x16x78,12', course: 224, about: 'The standard test for a good eight-bell band.' },
  { id: 'bris', name: 'Bristol Surprise Major', n: 8, pn: 'x58x14.58x58.36.14x14.58x14x18,18', course: 224, about: 'A favourite of experts: front and back work mirror each other, and there is little time to rest.' },
];
/* Ring leads until rounds comes back. touch is a string of p/b/s; without one, plain leads. Returns rows and calls. */
function ring(m, touch = '') {
  const plain = expand(m.pn), start = rounds(m.n), rows = [start], calls = []; let row = start, home = start.join();
  for (let l = 0; l < 2000; l++) {
    const k = touch ? touch[l % touch.length] : 'p', end = k === 'p' ? null : split(m[k]), lead = end ? plain.slice(0, -end.length).concat(end) : plain;
    if (end) calls.push({ row: rows.length - 1 + lead.length - end.length - 1, call: k === 'b' ? 'Bob' : 'Single' });
    for (const c of lead) { row = change(row, c); rows.push(row); if (row.join() === home) return { rows, calls, lead: plain.length }; }
  } return null;
}
/* Every row once (rounds counts once, at the end) */
const isTrue = rows => new Set(rows.slice(1).map(r => r.join(''))).size === rows.length - 1;
/* Look for calls that visit every possible order exactly once. Works lead by lead, so it is quick. */
function findExtent(m, limit = 4e6) {
  const plain = expand(m.pn), total = rounds(m.n).reduce((a, b) => a * b), leads = total / plain.length, used = new Set(), home = rounds(m.n).join(''), kinds = ['p', 'b', 's'].filter(k => k === 'p' || m[k]), memo = new Map(); let n = 0, out = null;
  const go1 = (h, k) => { const key = h + k; if (!memo.has(key)) { const end = k === 'p' ? null : split(m[k]), lead = end ? plain.slice(0, -end.length).concat(end) : plain, rows = []; let r = [...h].map(Number); for (const c of lead) { r = change(r, c); rows.push(r.join('')); } memo.set(key, rows); } return memo.get(key); };
  const go = (h, s) => { if (out || ++n > limit) return; for (const k of kinds) { const rows = go1(h, k); if (rows.some(x => used.has(x))) continue; const z = rows[rows.length - 1]; if (z === home) { if (s.length + 1 === leads) { out = s + k; return; } continue; } if (rows.includes(home)) continue; rows.forEach(x => used.add(x)); go(z, s + k); rows.forEach(x => used.delete(x)); if (out) return; } };
  go(home, ''); return out;
}
/* When each bell strikes, in blows: after every second row the band waits one extra beat */
const beat = (r, p, n) => r * n + p + Math.floor(r / 2);

/* A bell is a handful of partials. The strike note is heard an octave below the loud "nominal". */
const SR = 32000, SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
const PART = [[.5, .5, 5.2], [1, .75, 3], [1.2, .6, 2.4], [1.5, .22, 1.3], [2, .9, 1.5], [2.5, .2, .6], [2.67, .16, .5], [3, .35, .7], [4.03, .22, .4], [5.2, .1, .22]];
const pitch = (bell, n) => 293.66 * 2 ** (SCALE[n - bell] / 12);
function toll(bell, n) {
  const f = pitch(bell, n), big = Math.sqrt(300 / f), T = 4.2 * big, N = Math.round(T * SR), o = new Float32Array(N);
  for (const [r, a, d] of PART) { const w = 2 * Math.PI * f * r / SR, k = Math.exp(-1 / (d * big * .55 * SR)), beatAt = 2 * Math.PI * (.6 + r * .35) / SR; let e = a; for (let i = 0; i < N; i++) { o[i] += e * Math.sin(w * i) * (1 + .12 * Math.sin(beatAt * i + r)); e *= k; } }
  const at = Math.round(.0025 * SR); let top = 0; for (let i = 0; i < N; i++) { if (i < at) o[i] *= i / at; if (i > N - 3200) o[i] *= (N - i) / 3200; top = Math.max(top, Math.abs(o[i])); } for (let i = 0; i < N; i++) o[i] *= .9 / top; return o;
}
const api = { expand, change, rounds, METHODS, ring, isTrue, findExtent, beat, toll, pitch, SR };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Ring = api;
})(this);
