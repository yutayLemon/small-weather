// node test-plan.js [count] [first]   checks every town plan on several islands
const A = require('./core.js'), { makePlan, PER } = require('./plan.js');
const N = +process.argv[2] || 4, F = +process.argv[3] || 1, bad = [], ms = [], short = []; let plans = 0, quays = 0, mills = 0, walls = 0, ports = 0;
for (let s = F; s < F + N; s++) { const w = A.makeWorld(s);
  for (const t of w.towns) { const t0 = Date.now(), p = makePlan(w, t.id); ms.push(Date.now() - t0); plans++; const at = `#${s}/${t.id}`;
    if (!p.dry(...p.market, 0)) bad.push(at + ' market in water'); if (p.houses.some(h => !p.dry(h.x, h.y, 0))) bad.push(at + ' house in water');
    const hs = p.houses; let clash = 0; for (let i = 0; i < Math.min(hs.length, 500); i++) for (let j = 0; j < i; j++) if (Math.hypot(hs[i].x - hs[j].x, hs[i].y - hs[j].y) < 6) clash++; if (clash) bad.push(at + ' houses overlap ' + clash);
    if (p.per > PER * 1.6) short.push(`${at}:${p.per.toFixed(1)}`);
    let last = 0; for (let y = t.founded; y <= 900; y += 60) { const q = p.state(y); if (q.full > q.show.length) bad.push(at + ' missing homes ' + y); for (const h of q.show) if (q.ext[h.s] < h.i) { bad.push(at + ' house without street'); break; } last = q.show.length; }
    ports += t.port ? 1 : 0; quays += !!p.quay; mills += !!p.mill; walls += !!p.wall; } }
console.log(`plans ${plans} ms mean ${(ms.reduce((a, b) => a + b) / plans).toFixed(0)} max ${Math.max(...ms)}; quays ${quays}/${ports} mills ${mills} walls ${walls}; crowded ${short.length}: ${short.slice(0, 8).join(' ')}`);
console.log(bad.length ? 'FAILURES ' + bad.length + ' ' + bad.slice(0, 8).join('; ') : 'all plans pass');
