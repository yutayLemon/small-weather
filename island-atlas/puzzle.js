/* Name puzzles: work out what a worn-down name means from four others whose meanings are known.
   Each wrong answer is built from pieces that also appear in the clues, so nothing has to be guessed. No DOM. */
(function (root) {
'use strict';
const A = typeof module !== 'undefined' && module.exports ? require('./core.js') : root.Atlas, G = A.GLOSS;
const V = /[aeiouyöüāēīōūǖȫ]/i;
/* how far two spellings run together from one end; a changed vowel or a voiced consonant still half counts */
const kin = ['pbfv', 'tdþ', 'kgh', 'szr', 'lr', 'mn', 'wv'];
const near = (a, b) => a === b ? 1 : V.test(a) && V.test(b) ? .6 : kin.some(k => k.includes(a) && k.includes(b)) ? .5 : 0;
function run(a, b, back) {
  a = [...a.toLowerCase()]; b = [...b.toLowerCase()]; if (back) { a.reverse(); b.reverse(); }
  const n = Math.min(a.length, 7), m = Math.min(b.length, 7), D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(-9)); D[0][0] = 0; let best = 0;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    if (i && j) { const s = near(a[i - 1], b[j - 1]); D[i][j] = Math.max(D[i][j], D[i - 1][j - 1] + (s || -.9)); }
    if (i) D[i][j] = Math.max(D[i][j], D[i - 1][j] - .6); if (j) D[i][j] = Math.max(D[i][j], D[i][j - 1] - .6); best = Math.max(best, D[i][j]);
  } return best;
}
function names(w) {
  const o = [], push = (n, kind, i, dead) => { if (n && G[n.mod] && G[n.head]) o.push({ n, kind, i, end: dead || A.END, mod: n.mod, head: n.head }); };
  w.towns.forEach((t, i) => push(t.name, 'town', i, t.dead)); w.rivers.forEach((v, i) => push(v.name, 'river', i)); w.peaks.forEach((v, i) => push(v.name, 'peak', i)); return o;
}
const formAt = (w, q, yr) => w.nameAt(q.n, Math.max(q.n.year, Math.min(yr, q.end)));
/* every fair puzzle on an island, easiest first */
function makePuzzles(w) {
  const all = names(w), r = A.rng(w.seed * 77 + 5), out = [], hf = w.G.headFirst, now = new Map(all.map(q => [q, formAt(w, q, A.END)]));
  for (const q of all) {
    const me = now.get(q), same = (a, b) => a.mod === b.mod && a.head === b.head, others = all.filter(z => z !== q && !same(z, q) && now.get(z) !== me);
    const cm = others.filter(z => z.mod === q.mod && z.head !== q.head), ch = others.filter(z => z.head === q.head && z.mod !== q.mod); let best = null;
    for (const a of cm) for (const b of ch) {
      const sa = run(me, now.get(a), hf), sb = run(me, now.get(b), !hf), wm = others.filter(z => z.mod !== q.mod && z.head !== q.head && z.mod !== b.mod && z.head !== a.head);
      for (let k = 0; k < Math.min(14, wm.length); k++) {
        const c = r.pick(wm), d = r.pick(wm); if (c === d || c.mod === d.mod || c.head === d.head) continue;
        // c lends the wrong first half, d the wrong second half
        const margin = Math.min(sa - run(me, now.get(c), hf), sb - run(me, now.get(d), !hf)); if (margin < 1) continue;
        const worn = [...formAt(w, q, 0)].length - run(formAt(w, q, 0), me), hard = 6 - Math.min(sa, sb) - margin * .5 + worn * .4; if (!best || margin > best.margin) best = { target: q, clues: [a, b, c, d], wrong: { mod: c.mod, head: d.head }, margin, hard };
      }
    }
    if (best) { const s = best.clues.slice(); for (let i = 3; i > 0; i--) { const j = r.int(i + 1); [s[i], s[j]] = [s[j], s[i]]; } best.clues = s; const o = [[q.mod, q.head], [q.mod, best.wrong.head], [best.wrong.mod, q.head], [best.wrong.mod, best.wrong.head]]; for (let i = 3; i > 0; i--) { const j = r.int(i + 1); [o[i], o[j]] = [o[j], o[i]]; } best.options = o; out.push(best); }
  }
  return out.sort((a, b) => a.hard - b.hard);
}
const api = { makePuzzles, formAt, run };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Puzzle = api;
})(this);
