// node test.js [count] [first]   checks invariants over many islands and prints a sample
const A = require('./core.js'), { W } = A;
const N = +process.argv[2] || 40, FROM = +process.argv[3] || 1, bad = [], T = { towns: [], ms: [], laws: [], pop: [], land: [], ruins: 0, seats: 0, sea: 0, forms: [], unlike: [], roads: [], changed: [], homes: [], second: [] };
const fail = (s, m) => bad.push(`#${s}: ${m}`);
for (let s = FROM; s < FROM + N; s++) {
  const t0 = Date.now(), w = A.makeWorld(s), L = w.L; T.ms.push(Date.now() - t0);
  // water runs downhill and reaches the sea
  for (const c of L.cells) { let q = c, n = 0; while (q >= 0 && L.land[q] && n++ < 5000) q = L.rec[q]; if (q < 0 || L.land[q]) { fail(s, 'water stuck'); break; } }
  for (const v of w.rivers) if (L.land[v.path[v.path.length - 1]] && v.into === null) fail(s, 'river without mouth');
  for (const v of w.rivers) for (let i = 1; i < v.path.length; i++) if (L.flow[v.path[i]] && L.flow[v.path[i]] < L.flow[v.path[i - 1]] - .01) { fail(s, 'river shrinks downstream'); break; }
  // towns
  const live = w.towns.filter(t => !t.dead);
  for (const t of w.towns) {
    if (!L.isMain[t.c]) fail(s, 'town at sea');
    if (t.pops.length !== A.END / A.STEP + 1) fail(s, `pops length ${t.pops.length}`);
    if (t.pops.some(p => !(p >= 0) || p > 60000)) fail(s, 'odd population');
    if (t.parent !== null && w.towns[t.parent].founded >= t.founded) fail(s, 'child older than parent');
    const life = w.life(t.name); if (life[life.length - 1].form !== w.nameAt(t.name, A.END)) fail(s, 'life disagrees with nameAt');
    for (const l of life) if (l.form.length < 2 || l.form.length > 17) fail(s, `odd name ${l.form}`);
  }
  for (const r of w.roads) for (let i = 1; i < r.path.length; i++) { const a = r.path[i - 1], b = r.path[i]; if (Math.max(Math.abs(a % W - b % W), Math.abs((a / W | 0) - (b / W | 0))) > 1 || (!r.sea && !L.land[b])) { fail(s, 'broken road'); break; } }
  // sound laws have no exceptions left behind: each town name is sayable today
  for (const t of w.towns) if (!A.sayable(w.G.age(t.name.form0, t.name.seq, t.name.year, A.END)) && A.sayable(t.name.form0)) T.odd = (T.odd || []).concat(`${w.nameAt(t.name, t.founded)}>${w.nameAt(t.name, 900)}`);
  for (const t of w.towns) { for (let i = 1; i < t.seq.length; i++) if (t.seq[i].year < t.seq[i - 1].year) fail(s, 'speech history out of order'); if (new Set(t.seq.map(q => q.l)).size !== t.seq.length) fail(s, 'law taken up twice'); if (t.dead && t.seq.some(q => q.year > t.dead)) fail(s, 'the dead changed their speech'); for (const q of t.seq) if (q.year < w.G.laws[q.l].year) fail(s, 'law arrived before it began'); }
  { const ks = Object.keys(A.GLOSS), m = ks.map(k => w.wordMap(k, A.END)); T.forms.push(m.reduce((a, q) => a + q.length, 0) / ks.length); T.unlike.push(m.reduce((a, q) => a + 1 - q[0].ids.length / live.length, 0) / ks.length); if (m.some(q => q.reduce((a, f) => a + f.ids.length, 0) !== live.length)) fail(s, 'word map misses towns'); }
  for (let i = 0; i < 12; i++) { const a = live[i * 7 % live.length], b = live[(i * 5 + 3) % live.length]; if (a === b) continue; const j = w.journey(a.id, b.id, A.END), k = w.journey(b.id, a.id, A.END); if (!j) { fail(s, `no way from ${a.id} to ${b.id}`); continue; } if (Math.abs(j.days - k.days) > 1e-6) fail(s, 'way back differs'); if (j.km < Math.hypot(a.x - b.x, a.y - b.y) * A.KM - .6) fail(s, 'shorter than a straight line'); if (j.stops[0].id !== a.id || j.stops[j.stops.length - 1].id !== b.id) fail(s, 'journey ends elsewhere'); for (const q of j.runs) for (let n = 1; n < q.path.length; n++) if (Math.max(Math.abs(q.path[n] % A.W - q.path[n - 1] % A.W), Math.abs((q.path[n] / A.W | 0) - (q.path[n - 1] / A.W | 0))) > 1) { fail(s, 'broken journey'); break; } }
  for (const y of [0, 450, 900]) { const g = w.dialects(y), ids = g.flatMap(q => q.ids); if (new Set(ids).size !== ids.length || ids.length !== w.towns.filter(t => w.wasAlive(t, y)).length) fail(s, 'dialects miss or repeat a town'); }
  if (live.length < 6) fail(s, `only ${live.length} towns`);
  if (!w.island) fail(s, 'no island name');
  T.towns.push(live.length); T.ruins += w.towns.length - live.length; T.seats += w.story.filter(e => e.type === 'seat').length; T.laws.push(w.G.laws.length); T.pop.push(live.reduce((a, t) => a + t.pops[180], 0)); T.land.push(L.cells.length); T.roads.push(w.roads.filter(r => r.path.length).length);
  T.sea += w.roads.filter(r => r.sea).length; T.homes.push(w.towns.filter(t => t.name.person).length / w.towns.length); T.second.push((w.towns[1] || { founded: 999 }).founded);
  const old = w.towns.filter(t => t.founded < 300); T.changed.push(old.filter(t => w.life(t.name).length > 2).length / Math.max(1, old.length));
}
const st = a => `min ${Math.min(...a)} mean ${(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2)} max ${Math.max(...a)}`;
for (const k of ['towns', 'laws', 'pop', 'land', 'roads', 'changed', 'homes', 'second', 'forms', 'unlike', 'ms']) console.log(k.padEnd(8), st(T[k]));
console.log('ruins', T.ruins, 'seat moves', T.seats, 'sailed', T.sea, 'hard to say today', (T.odd || []).length, (T.odd || []).slice(0, 12).join(' '));
console.log(bad.length ? 'FAILURES\n' + bad.slice(0, 25).join('\n') : 'all checks pass');
if (FROM === 1) for (const s of [1, 2]) {
  const w = A.makeWorld(s); console.log(`\n== ${s}: ${w.nameAt(w.island, 0)} > ${w.nameAt(w.island, 900)}; laws: ${w.G.laws.map(l => l.year + ' ' + l.id).join(', ')}`);
  for (const t of w.towns.slice(0, 9)) console.log(`  ${t.founded} ${w.life(t.name).map(l => l.form).join(' > ')}  [${t.name.person || t.name.mod}+${t.name.head}] today: ${w.fresh(t.name)}; pop ${t.pops[180]}; ${t.name.why}`);
  console.log('  rivers', w.rivers.map(v => `${w.nameAt(v.name, 900)}(${v.name.mod},${v.len})`).join(' '), '| peaks', w.peaks.map(p => `${w.nameAt(p.name, 900)} ${p.h}`).join(' '));
  console.log('  events', w.story.map(e => e.year + e.type).join(' '));
}
