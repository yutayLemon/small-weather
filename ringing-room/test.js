// node test.js   checks every method against what ringers know about it, and measures the bells
const R = require('./ring.js'), bad = [], fact = n => n < 2 ? 1 : n * fact(n - 1), eq = (a, b, s) => { if (a !== b) bad.push(`${s}: ${a}, not ${b}`); };
for (const m of R.METHODS) for (const touch of ['', m.all].filter(t => t !== undefined)) { const x = R.ring(m, touch), r = x.rows, at = m.name + (touch ? ' (all)' : '');
  eq(r.length - 1, touch ? fact(m.n) : m.course, at + ' length'); if (!R.isTrue(r)) bad.push(at + ' repeats a row'); eq(r[r.length - 1].join(''), R.rounds(m.n).join(''), at + ' end');
  r.slice(1).forEach((q, i) => { if (new Set(q).size !== m.n || q.some((b, p) => Math.abs(r[i].indexOf(b) - p) > 1)) bad.push(at + ' jump at ' + i); });
  // no bell may sit in one place for more than two rows, or four around a call
  for (let b = 1; b <= m.n; b++) { let run = 1, top = 1; for (let i = 1; i < r.length; i++) { run = r[i].indexOf(b) === r[i - 1].indexOf(b) ? run + 1 : 1; top = Math.max(top, run); } if (top > (touch || m.id === 'bobd' ? 4 : 2)) // Plain Bob Doubles is known for its four blows behind
      bad.push(`${at} bell ${b} waits ${top}`); }
  let last = -1; for (let i = 0; i < Math.min(r.length, 300); i++) for (let p = 0; p < m.n; p++) { const t = R.beat(i, p, m.n); if (t <= last) bad.push(at + ' order of blows'); last = t; } }
/* surprise methods: while the treble crosses between pairs of places, a place is made inside */
for (const m of R.METHODS.filter(q => /Surprise/.test(q.name))) { const pn = R.expand(m.pn); let r = R.rounds(m.n), n = 0; pn.forEach((c, i) => { const q = R.change(r, c), a = r.indexOf(1), b = q.indexOf(1); if (Math.min(a, b) % 2 === 1 && a !== b) { n++; if (![...c].some(z => +z > 1 && +z < m.n)) bad.push(m.name + ' has no internal place at ' + i); } r = q; }); if (n !== m.n - 2) bad.push(m.name + ' crosses ' + n); }
let ms = 0; for (const n of [5, 8]) for (let b = 1; b <= n; b++) { const t = Date.now(), x = R.toll(b, n); ms = Math.max(ms, Date.now() - t); const f = R.pitch(b, n), e = (h, a) => { let c = 0, s = 0; for (let i = 0; i < 9600; i++) { const w = 2 * Math.PI * h * i / R.SR; c += x[a + i] * Math.cos(w); s += x[a + i] * Math.sin(w); } return Math.hypot(c, s); };
  if (!(e(2 * f, 0) > 5 * e(2 * f * 1.06, 0))) bad.push(`bell ${b} of ${n} off pitch`); if (!(e(2 * f, 0) > 2 * e(2 * f, 48000))) bad.push('bell does not fade'); if (x.some(v => !isFinite(v) || Math.abs(v) > .91)) bad.push('bell clips'); }
console.log(`${R.METHODS.length} methods; slowest bell ${ms} ms`); console.log(bad.length ? 'FAILURES ' + bad.length + '\n' + bad.slice(0, 12).join('\n') : 'all checks pass');
