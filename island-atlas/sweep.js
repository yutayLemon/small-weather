// node sweep.js count first   opens every view's data on many islands and reports anything that throws
const A = require('./core.js'), { makePlan } = require('./plan.js'), P = require('./puzzle.js'), V = require('./voice.js');
const N = +process.argv[2] || 10, F = +process.argv[3] || 1, bad = []; let few = [], n = 0;
for (let s = F; s < F + N; s++) try { n++; const w = A.makeWorld(s); for (const t of w.towns) { const p = makePlan(w, t.id); for (const y of [t.founded, 450, 900]) p.state(Math.max(y, t.founded)); for (const l of w.life(t.name)) if (!V.speak(l.seg).data.length) bad.push(s + ' voice'); }
  for (const y of [0, 100, 450, 900]) { const st = w.towns[w.seatAt(y)]; w.words(y, st); w.phrase(w.lore, st, y); for (const k in A.GLOSS) if (!w.wordMap(k, y).length) bad.push(`${s} no map ${k} ${y}`); for (const t of w.towns) if (w.wasAlive(t, y) && !w.journey(st.id, t.id, y)) bad.push(`${s} no journey ${st.id}-${t.id} in ${y}`); }
  const k = P.makePuzzles(w).length; if (k < 5) few.push(`${s}:${k}`); } catch (e) { bad.push(`${s} threw ${e.message}`); }
console.log(`${n} islands from ${F}; few puzzles: ${few.join(' ') || 'none'}; ${bad.length ? 'FAILURES ' + bad.length + ' ' + bad.slice(0, 6).join('; ') : 'pass'}`);
