#!/usr/bin/env node
/* Use any project from the command line: do things in order, read the page, take pictures. `node studio/drive.js --help` */
const fs = require('fs'), path = require('path'), { Stage } = require('./stage.js');
const HELP = `Open a page in a hidden browser and do things to it, in the order given.

  node studio/drive.js PAGE [step ...]

  PAGE is a project folder, such as starling-hour, or a full http address.

Steps
  --wait SECONDS        let the page's clock run (as fast as the computer can go)
  --click TARGET        a CSS selector, or X,Y in the window
  --drag "X,Y X,Y ..."  press, move through the points, let go
  --set SELECTOR=VALUE  sliders, menus, text boxes and tick boxes (true or false)
  --type TEXT           into whatever has the focus
  --key KEY             a, Enter, ArrowUp ...
  --eval CODE           run JavaScript in the page and print the value
  --read SELECTOR       print an element's text
  --state               print the project's saved state as JSON
  --shot FILE.png       a picture of the window (or .jpg)
  --shot-of SELECTOR FILE.png   a picture of one element
  --sound FILE.wav      everything the page has played so far; one use, as the last step
Options, anywhere
  --size 1280x800       window size          --scale 2      pixels per CSS pixel
  --seed N              repeatable chance    --date DATE    what the page thinks the date is
  --state-from FILE     start from a saved state (from --state)
  --dark                dark colours         --still        ask for reduced motion

Printed values come out one per line as JSON. Page errors go to stderr, and make the exit code 3.

  node studio/drive.js starling-hour --wait 8 --click "#hawk" --wait 3 --read "#say" --shot hawk.png`;
class Bad extends Error {}
const wav = pcm => { const h = Buffer.alloc(44); h.write('RIFF'); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(192000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); return Buffer.concat([h, pcm]); };
const xy = t => { const p = t.split(',').map(Number); if (p.length !== 2 || !p.every(isFinite)) throw new Bad(`"${t}" should be X,Y`); return p; }, num = (v, n) => { const x = Number(v); if (!(x >= 0) || v === '') throw new Bad(`${n} should be a number, not "${v}"`); return x; };
(async () => {
  const a = process.argv.slice(2), steps = [], o = { width: 1280, height: 800, scale: 1 }; let page = null; if (!a.length || a.includes('--help')) return console.log(HELP); const take = (i, n = 1) => { const v = a.slice(i + 1, i + 1 + n); if (v.length < n) throw new Bad(`${a[i]} needs ${n > 1 ? n + ' values' : 'a value'}`); return n > 1 ? v : v[0]; };
  for (let i = 0; i < a.length; i++) { const k = a[i]; if (['--wait', '--click', '--drag', '--set', '--type', '--key', '--eval', '--read', '--shot', '--sound'].includes(k)) steps.push([k.slice(2), take(i++)]); else if (k === '--shot-of') { steps.push(['shot', ...take(i, 2).reverse()]); i += 2; } else if (k === '--state') steps.push(['state']); else if (k === '--size') { const m = /^(\d+)x(\d+)$/.exec(take(i++)); if (!m) throw new Bad('--size looks like 1280x800'); o.width = +m[1]; o.height = +m[2]; } else if (k === '--scale') o.scale = num(take(i++), k); else if (k === '--seed') o.seed = num(take(i++), k); else if (k === '--date') { o.date = take(i++); if (isNaN(new Date(o.date))) throw new Bad(`"${o.date}" isn't a date`); } else if (k === '--state-from') o.state = JSON.parse(fs.readFileSync(take(i++), 'utf8')); else if (k === '--dark') o.dark = true; else if (k === '--still') o.motion = false; else if (k.startsWith('--')) throw new Bad(`There is no ${k}. Try --help`); else if (page) throw new Bad(`One page at a time: ${page} or ${k}?`); else page = k; }
  if (!page) throw new Bad('Which page? Try --help'); if (!/^https?:/.test(page) && !fs.existsSync(path.join(__dirname, '..', page, 'index.html'))) throw new Bad(`There is no project called ${page}`);
  const heard = steps.findIndex(q => q[0] === 'sound'); if (heard >= 0 && heard !== steps.length - 1) throw new Bad('--sound has to be the last step');
  const s = await Stage.open(page, o), out = v => console.log(JSON.stringify(v ?? null)), J = JSON.stringify;
  try {
    for (const [k, v, sel] of steps) {
      if (k === 'wait') { for (let left = Math.round(num(v, '--wait') * 60); left > 0; left -= 30) await s.eval(`for(let i=0;i<${Math.min(30, left)};i++)__stage.tick(1000/60)`); }
      else if (k === 'click') { const p = await s.at(/^-?[\d.]+,-?[\d.]+$/.test(v) ? xy(v) : v); if (p[0] < 0 || p[1] < 0 || p[0] > o.width || p[1] > o.height) { if (Array.isArray(v)) throw new Bad(`${v} is outside the window`); await s.eval(`document.querySelector(${J(v)})?.scrollIntoView({block:'center'})`); } const q = await s.at(/^-?[\d.]+,-?[\d.]+$/.test(v) ? xy(v) : v); await s.point('mouseMoved', q); await s.point('mousePressed', q, true); await s.tick(60); await s.point('mouseReleased', q); await s.tick(17); }
      else if (k === 'drag') { const p = v.trim().split(/\s+/).map(xy); if (p.length < 2) throw new Bad('--drag needs at least two points'); await s.point('mouseMoved', p[0]); await s.point('mousePressed', p[0], true); for (let i = 1; i < p.length; i++) for (let j = 1; j <= 12; j++) { await s.point('mouseMoved', [0, 1].map(c => p[i - 1][c] + (p[i][c] - p[i - 1][c]) * j / 12), true); await s.tick(17); } await s.point('mouseReleased', p[p.length - 1]); await s.tick(17); }
      else if (k === 'set') { const i = v.lastIndexOf('='); if (i < 1) throw new Bad(`--set looks like "#wind=3", not "${v}"`); const q = v.slice(0, i), x = v.slice(i + 1); if (!await s.eval(`(()=>{const e=document.querySelector(${J(q)});if(!e)return false;if(e.type==='checkbox'||e.type==='radio')e.checked=${x === 'true'};else e.value=${J(x)};for(const t of['input','change'])e.dispatchEvent(new Event(t,{bubbles:true}));return true})()`)) throw Error(`Nothing on the page matches ${q}`); await s.tick(17); }
      else if (k === 'type') { await s.type(v); await s.tick(17); } else if (k === 'key') { await s.key(v, /^[a-z]$/i.test(v) ? `Key${v.toUpperCase()}` : /^\d$/.test(v) ? `Digit${v}` : v === ' ' ? 'Space' : v); await s.tick(17); }
      else if (k === 'eval') out(await s.eval(v)); else if (k === 'state') out(await s.state()); else if (k === 'read') { const t = await s.eval(`document.querySelector(${J(v)})?.innerText`); if (t === undefined) throw Error(`Nothing on the page matches ${v}`); out(t); }
      else if (k === 'shot') { let view; if (sel) { await s.eval(`document.querySelector(${J(sel)})?.scrollIntoView({block:'nearest'})`); view = await s.box(sel); } fs.writeFileSync(v, await s.shot({ view, type: /\.jpe?g$/i.test(v) ? 'jpeg' : 'png' })); }
      else if (k === 'sound') { const pcm = await s.sound(); if (!pcm) throw Error('The page has made no sound. Most need a click first'); fs.writeFileSync(v, wav(pcm)); }
    }
    if (s.errors.length) { console.error(`drive: the page reported\n${s.errors.join('\n')}`); process.exitCode = 3; }
  } finally { await s.close(); }
})().catch(e => { console.error(`drive: ${e.message}`); process.exitCode = e instanceof Bad ? 2 : 1; });
