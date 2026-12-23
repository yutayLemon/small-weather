// node test-puzzle.js [count] [first]   every puzzle must be answerable from its clues alone
const A = require('./core.js'), P = require('./puzzle.js'), N = +process.argv[2] || 8, F = +process.argv[3] || 1, bad = [], n = [], ms = []; let show = '';
for (let s = F; s < F + N; s++) { const w = A.makeWorld(s), t0 = Date.now(), ps = P.makePuzzles(w); ms.push(Date.now() - t0); n.push(ps.length);
  for (const p of ps) { const q = p.target, me = P.formAt(w, q, 900), at = `#${s} ${me}`, right = p.options.filter(o => o[0] === q.mod && o[1] === q.head);
    if (right.length !== 1 || new Set(p.options.map(String)).size !== 4) bad.push(at + ' options');
    const f = z => P.formAt(w, z, 900); if (new Set([me, ...p.clues.map(f)]).size !== 5) bad.push(at + ' two names alike');
    for (const o of p.options) for (const k of [0, 1]) if (!p.clues.some(c => (k ? c.head : c.mod) === o[k])) bad.push(at + ' piece missing from clues');
    // a reader who only compares spellings must land on the right answer
    const pick = k => p.options.map(o => o[k]).map(g => [Math.max(...p.clues.filter(c => (k ? c.head : c.mod) === g).map(c => P.run(me, f(c), !!k !== w.G.headFirst))), g]).sort((a, b) => b[0] - a[0])[0][1]; if (pick(0) !== q.mod || pick(1) !== q.head) bad.push(at + ' spelling misleads'); }
  if (s === F) for (const p of [ps[0], ps[ps.length >> 1], ps[ps.length - 1]]) if (p) show += `${P.formAt(w, p.target, 900)} = ${A.GLOSS[p.target.mod]} ${A.GLOSS[p.target.head]} | ` + p.clues.map(c => `${P.formAt(w, c, 900)} ${c.mod} ${c.head}`).join(', ') + '\n'; }
console.log(show + `puzzles per island ${n.join(' ')}; ms max ${Math.max(...ms)}`); console.log(bad.length ? 'FAILURES ' + bad.length + ': ' + bad.slice(0, 6).join('; ') : 'all puzzles pass');
