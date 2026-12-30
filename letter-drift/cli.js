#!/usr/bin/env node
/* Letter Drift without a browser. No packages needed. `node cli.js --help` */
const fs = require('fs'), path = require('path'), zlib = require('zlib'), E = require('./script.js'), F = require('./font.js');
const HELP = `Letter Drift: copy an alphabet by hand for a thousand years, then export it.

  node cli.js [options] --out FILE [--out FILE ...]

What to start from
  --from roman|invented|FILE.json|-   first alphabet; "-" reads JSON from stdin (default roman)
  --seed N                            which history, 1 to 4294967295 (default 1); same options, same result
Conditions
  --on SURFACE     ${Object.keys(E.SURFACES).join(', ')} (default skin, which is parchment)
  --hurry 0..1     pace of work, 1 is rushed (default 0.65)
  --care 0..1      teaching, 1 is strict (default 0.3)
  --change YEAR:SURFACE[:HURRY[:CARE]]   new conditions from that year on; may be repeated
What to make
  --year 0..1000   which year to export, in tens (default 1000)
  --out FILE       the type comes from the ending; may be repeated
                     .ttf   a TrueType font
                     .json  the letters as strokes; can be used again with --from
                     .svg   --text drawn as outlines
                     .png   --text as a picture
  --chart FILE     .svg or .png: every letter, century by century
  --text "..."     words for .svg and .png (default: the whole alphabet)
  --name "..."     font name (default "Letter Drift")
  --pen SURFACE    draw with this surface's pen instead of the one in use that year
  --events         include every event in the summary
Other
  --surfaces       list the surfaces as JSON
  --help

A JSON summary goes to stdout. Errors go to stderr, with exit code 1 (or 2 for a bad option).
The alphabet format is described in AGENTS.md.`;
class Bad extends Error {}
const main = argv => {
  const o = { from: 'roman', seed: 1, on: 'skin', hurry: .65, care: .3, change: [], year: 1000, out: [], name: 'Letter Drift' }, flags = ['help', 'events', 'surfaces'], many = ['change', 'out'], known = [...Object.keys(o), 'chart', 'text', 'pen'];
  for (let i = 0; i < argv.length; i++) { const m = /^--([a-z]+)(?:=([\s\S]*))?$/.exec(argv[i]); if (!m) throw new Bad(`Didn't understand "${argv[i]}". Try --help`); const k = m[1]; if (flags.includes(k)) { o[k] = true; continue; } if (!known.includes(k)) throw new Bad(`There is no --${k}. Try --help`); const v = m[2] ?? argv[++i]; if (v === undefined) throw new Bad(`--${k} needs a value`); many.includes(k) ? o[k].push(v) : o[k] = v; }
  if (o.help) return console.log(HELP); if (o.surfaces) return console.log(JSON.stringify(Object.fromEntries(Object.entries(E.SURFACES).map(([k, s]) => [k, { name: s.name, tool: s.tool }])), null, 2));
  const num = (v, n, a, b) => { const x = Number(v); if (String(v).trim() === '' || !(x >= a && x <= b)) throw new Bad(`${n} should be a number from ${a} to ${b}, not "${v}"`); return x; }, surface = (v, n) => { if (!Object.hasOwn(E.SURFACES, v)) throw new Bad(`${n} should be one of ${Object.keys(E.SURFACES).join(', ')}, not "${v}"`); return v; };
  const seed = Math.floor(num(o.seed, '--seed', 1, 4294967295)), year = Math.round(num(o.year, '--year', 0, 1000) / 10) * 10, sets = [{ year: 0, on: surface(o.on, '--on'), hurry: num(o.hurry, '--hurry', 0, 1), care: num(o.care, '--care', 0, 1) }];
  const jobs = o.change.map(c => { const p = c.split(':'); if (p.length < 2 || p.length > 4) throw new Bad(`--change looks like 500:stone or 500:stone:0.5:0.3, not "${c}"`); return { year: Math.round(num(p[0], 'The year in --change', 10, 990) / 10) * 10, on: surface(p[1], 'The surface in --change'), hurry: p[2], care: p[3] }; }).sort((a, b) => a.year - b.year);
  for (const c of jobs) { const q = sets[sets.length - 1]; if (q.year === c.year) throw new Bad(`Two changes in year ${c.year}`); sets.push({ year: c.year, on: c.on, hurry: c.hurry === undefined ? q.hurry : num(c.hurry, 'Hurry in --change', 0, 1), care: c.care === undefined ? q.care : num(c.care, 'Care in --change', 0, 1) }); }
  const ext = f => path.extname(f).slice(1).toLowerCase(); for (const f of o.out) if (!['ttf', 'json', 'svg', 'png'].includes(ext(f))) throw new Bad(`"${f}" should end in .ttf, .json, .svg or .png`); if (o.chart && !['svg', 'png'].includes(ext(o.chart))) throw new Bad('--chart should end in .svg or .png'); if (o.pen) surface(o.pen, '--pen');
  let start; if (o.from === 'roman' || o.from === 'invented') start = E.first(o.from, seed); else { let raw; try { raw = fs.readFileSync(o.from === '-' ? 0 : o.from, 'utf8'); } catch (e) { throw Error(`Couldn't read ${o.from}: ${e.message}`); } let j; try { j = JSON.parse(raw.replace(/^\uFEFF/, '')); } catch (e) { throw Error(`${o.from} isn't valid JSON: ${e.message}`); } start = E.custom(j); }
  const school = { id: 1, from: 0, sets }; E.run(school, start, seed); const f = school.frames[year / 10], keys = start.keys, on = o.pen || E.setAt(school, Math.max(0, year - 1)).on, text = o.text ?? keys.join(''), made = [];
  const lines = text.replace(/\\n/g, '\n'), missing = new Set();
  for (const c of text.replace(/\\n|\s/g, '')) if (E.spell(c, keys)[0]?.includes(null)) missing.add(c);
  const chart = z => ({ w: (keys.length * 1.7 + .6) * z, h: 11 * 1.9 * z + .4 * z, shapes: Array.from({ length: 11 }, (_, r) => { const q = school.frames[r * 10], pen = o.pen || E.setAt(school, Math.max(0, r * 100 - 1)).on; return q.letters.flatMap((l, i) => F.outlines(l, pen).map(c => c.map(p => [(p[0] + .5 + i * 1.7 + (1 - E.box(l).w) / 2) * z, (p[1] + .6 + r * 1.9) * z, p[2]]))); }).flat() });
  const picture = (d, file) => { fs.writeFileSync(file, ext(file) === 'png' ? png(d) : F.page(d)); made.push(file); };
  for (const file of o.out) { const t = ext(file); if (t === 'ttf') { fs.writeFileSync(file, F.font(f, on, { name: o.name, about: `Year ${year}, seed ${seed}` })); made.push(file); } else if (t === 'json') { fs.writeFileSync(file, JSON.stringify({ about: { from: o.from, seed, year, sets }, ...E.save(f, keys) }) + '\n'); made.push(file); } else picture(F.words(lines, f, on), file); }
  if (o.chart) picture(chart(Math.min(42, 1700 / (keys.length * 1.7 + .6))), o.chart);
  const known0 = E.reads(school.frames[0], f), log = school.log.filter(e => e.year <= year);
  const say = { year, surface: E.setAt(school, Math.max(0, year - 1)).on, seed, letters: keys.length, distinct: E.alive(f), readableByYear0: known0.filter(Boolean).length, unreadable: keys.filter((_, i) => !known0[i]), merged: f.same.flatMap((q, i) => q === i ? [] : [[keys[i], keys[q]]]), strokesPerLetter: +E.lifts(f).toFixed(2), conditions: sets, files: made };
  if (missing.size) say.missing = [...missing]; if (o.events) say.events = log.map(e => ({ year: e.year, type: { join: 'fewer strokes', mark: 'mark added', lose: 'letters merged' }[e.type], letter: keys[e.j ?? e.i], ...(e.j === undefined ? { from: e.from, to: e.to } : { other: keys[e.i] }) })); if (!made.length) say.note = 'Nothing was written. Use --out FILE or --chart FILE to export.'; console.log(JSON.stringify(say, null, 2));
};
/* fill outlines by the nonzero rule, four rows and exact spans to a pixel, and pack as a greyscale PNG */
function png({ w, h, shapes }) {
  const W = Math.ceil(w), H = Math.ceil(h), S = 4, cover = new Float32Array(W * H), rows = Array.from({ length: H * S }, () => []);
  for (const c of shapes) { const pts = [], n = c.length; c.forEach((p, i) => { if (p[2]) { pts.push(p); return; } const a = c[(i + n - 1) % n], b = c[(i + 1) % n], A = a[2] ? a : [(a[0] + p[0]) / 2, (a[1] + p[1]) / 2], B = b[2] ? b : [(b[0] + p[0]) / 2, (b[1] + p[1]) / 2]; for (let k = a[2] ? 1 : 0; k <= (b[2] ? 3 : 4); k++) { const t = k / 4, u = 1 - t; pts.push([u * u * A[0] + 2 * u * t * p[0] + t * t * B[0], u * u * A[1] + 2 * u * t * p[1] + t * t * B[1]]); } });
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], up = p[1] < q[1] ? 1 : -1, [a, b] = up > 0 ? [p, q] : [q, p]; if (a[1] === b[1]) return; for (let y = Math.max(0, Math.ceil(a[1] * S - .5)); y < Math.min(H * S, b[1] * S - .5); y++) rows[y].push([a[0] + (b[0] - a[0]) * ((y + .5) / S - a[1]) / (b[1] - a[1]), up]); }); }
  rows.forEach((r, y) => { r.sort((a, b) => a[0] - b[0]); let wind = 0; for (let i = 0; i < r.length - 1; i++) { wind += r[i][1]; if (!wind) continue; const a = Math.max(0, r[i][0]), b = Math.min(W, r[i + 1][0]), o = (y / S | 0) * W; for (let x = Math.floor(a); x < b; x++) cover[o + x] += (Math.min(b, x + 1) - Math.max(a, x)) / S; } });
  const raw = Buffer.alloc((W + 1) * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) raw[y * (W + 1) + x + 1] = Math.round(255 - 238 * Math.min(1, cover[y * W + x]));
  const crc = b => { let c = ~0; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; }, part = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), e = Buffer.alloc(4); l.writeUInt32BE(d.length); e.writeUInt32BE(crc(b)); return Buffer.concat([l, b, e]); }, head = Buffer.alloc(13); head.writeUInt32BE(W); head.writeUInt32BE(H, 4); head[8] = 8;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', zlib.deflateSync(raw)), part('IEND', Buffer.alloc(0))]);
}
if (require.main === module) { try { main(process.argv.slice(2)); } catch (e) { console.error(`letter-drift: ${e.message}`); process.exitCode = e instanceof Bad ? 2 : 1; } } else module.exports = { main, png };
