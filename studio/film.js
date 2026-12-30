#!/usr/bin/env node
/* Makes the project videos: films a scene, then adds captions, sound and an end card. `node studio/film.js --help` */
const fs = require('fs'), path = require('path'), { spawn } = require('child_process'), { Stage, mind } = require('./stage.js');
const HELP = `Film a project from a script, in a hidden browser.

  node studio/film.js SCENE [SCENE ...] [options]

  SCENE           a name from studio/scenes, or a path to a scene file. "all" makes every project's
  --preview       quick look: 6 frames a second, half size
  --sheet         also save a contact sheet, one picture every 1.5 seconds
  --out DIR       where to put the files (default studio/out)
  --list          list the scenes

Each scene makes DIR/NAME.mp4 (1920x1080, 30 frames a second) and DIR/NAME.json (length, captions, page errors).
The same scene always gives the same frames. Needs ffmpeg. The scene format is described in studio/AGENTS.md.`;
const W = 1920, H = 1080, BAR = 138, PIC = H - BAR, SHAPE = W / PIC, ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
const run = (args, input) => new Promise((ok, no) => { const c = mind(spawn('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...args], { stdio: [input ? 'pipe' : 'ignore', 'ignore', 'pipe'] })); let e = ''; c.stderr.on('data', d => e += d); c.on('error', () => no(Error('ffmpeg is needed and was not found'))); c.on('exit', n => n ? no(Error(`ffmpeg: ${e.trim().slice(-700)}`)) : ok()); if (input) input(c); });

/* what a scene is given */
class Director {
  constructor(stage, { fps = 30, rate = 1, every = 1, width = W, sink }) { Object.assign(this, { stage, rate, still: 0, fps, every, out: width, sink, n: 0, t: 0, notes: [], view: { x: 0, y: 0, w: stage.width, h: stage.width / SHAPE }, pan: null, hand: null, shown: false, marks: [] }); }
  async frame() { /* one step of time, and a picture of it */
    const st = this.stage; if (this.pan) { const p = this.pan, u = ease((this.t + 1 / this.fps - p.t) / p.sec); for (const k of 'xywh') this.view[k] = mix(p.from[k], p.to[k], u); if (u >= 1) this.pan = null; } else if (this.goal) for (const k of 'xywh') this.view[k] += (this.goal[k] - this.view[k]) * 3 / this.fps;
    const spot = st.mouse.join(); this.still = spot === this.spot || this.down ? this.still + 1 : 0; this.spot = spot; if (this.down) this.still = 0; if (this.shown && this.still > this.fps * 1.3) await this.hide(); if (this.shown) await st.eval(`__stage.cursor(${st.mouse[0]},${st.mouse[1]},${st.press})`); await this.pass(1); if (this.n % this.every === 0) await this.sink(await st.shot({ view: this.view, out: this.out })); this.n++; this.t = this.n / this.fps; if (st.press > 0 && !this.down) st.press = Math.max(0, st.press - .12);
  }
  pass(n) { return this.eval(`for(let i=0;i<${n * this.rate};i++)__stage.tick(${1000 / this.fps / this.rate})`); }
  async wait(sec) { for (let i = Math.round(sec * this.fps); i > 0;) { const quiet = Math.min(i, this.every - this.n % this.every) - 1; if (quiet > 0 && !this.pan && !this.goal && this.n % this.every && !this.stage.press) { await this.skip(quiet / this.fps); this.n += quiet; this.t = this.n / this.fps; i -= quiet; } else { await this.frame(); i--; } } }
  /* let time pass off camera: a cut */
  async skip(sec) { for (let i = Math.round(sec * this.fps); i > 0; i -= 15) await this.pass(Math.min(15, i)); }
  say(text) { this.notes.push({ t: this.t, text }); }
  title(name, line) { this.notes.push({ t: this.t, name, line }); }
  eval(code) { return this.stage.eval(code); }
  state() { return this.stage.state(); }
  /* where the camera looks: 'all', a selector, a list of selectors, or {x, y, w}. room is the space left around it, in pixels */
  async frameOf(what, room = 24) { const S = this.stage; let b; if (what === 'all') b = { x: 0, y: 0, w: S.width, h: 1 }; else if (typeof what === 'object' && !Array.isArray(what)) b = { h: 1, ...what }; else { const l = []; for (const q of [what].flat()) l.push(await S.box(q)); const x = Math.min(...l.map(q => q.x)) - room, y = Math.min(...l.map(q => q.y)) - room; b = { x, y, w: Math.max(...l.map(q => q.x + q.w)) + room - x, h: Math.max(...l.map(q => q.y + q.h)) + room - y }; }
    const w = Math.min(S.width, S.height * SHAPE, Math.max(b.w, b.h * SHAPE)), h = w / SHAPE, own = typeof what === 'object' && !Array.isArray(what) || what === 'all'; return { w, h, x: Math.max(0, Math.min(S.width - w, own ? b.x : b.x + b.w / 2 - w / 2)), y: Math.max(0, Math.min(S.height - h, own ? b.y : b.y + b.h / 2 - h / 2)) }; }
  /* keep drifting towards a view that keeps changing */
  async chase(what, room) { this.goal = await this.frameOf(what, room); this.pan = null; }
  async look(what, sec = 1.2, room) { this.goal = null; const to = await this.frameOf(what, room); if (!sec) { this.view = to; this.pan = null; } else this.pan = { from: { ...this.view }, to, t: this.t, sec }; }
  async move(to, sec = .7) { const st = this.stage, a = st.mouse, b = await st.at(to), n = Math.max(1, Math.round(sec * this.fps)); this.shown = true; for (let i = 1; i <= n; i++) { const u = ease(i / n); await st.point('mouseMoved', [mix(a[0], b[0], u), mix(a[1], b[1], u)], this.down); await this.frame(); } }
  async press() { this.down = true; this.stage.press = 1; await this.stage.point('mousePressed', this.stage.mouse, true); }
  async release() { this.down = false; await this.stage.point('mouseReleased', this.stage.mouse, false); }
  async click(to, sec = .7) { await this.move(to, sec); await this.press(); await this.wait(.1); await this.release(); }
  /* draw through points, each a target; the pointer keeps an even speed */
  async drag(points, sec = 1) { const st = this.stage, P = []; for (const p of points) P.push(await st.at(p)); await this.move(P[0], .4); await this.press(); await this.frame(); const L = P.slice(1).map((p, i) => Math.hypot(p[0] - P[i][0], p[1] - P[i][1])), all = L.reduce((a, b) => a + b, 0), n = Math.max(2, Math.round(sec * this.fps)); for (let i = 1; i <= n; i++) { let d = all * (.3 * ease(i / n) + .7 * i / n), k = 0; while (k < L.length - 1 && d > L[k]) d -= L[k++]; const u = Math.min(1, d / L[k]); await st.point('mouseMoved', [mix(P[k][0], P[k + 1][0], u), mix(P[k][1], P[k + 1][1], u)], true); await this.frame(); } await this.release(); }
  /* take hold of a range slider and bring it to a value */
  async slide(sel, value, sec = 1) { const q = JSON.stringify(sel), S = this.stage, now = await S.eval(`(()=>{const e=document.querySelector(${q});return[+e.value,+e.min||0,e.max===''?100:+e.max]})()`), b = await S.box(sel), at = v => [b.x + 9 + (b.w - 18) * (v - now[1]) / (now[2] - now[1]), b.y + b.h / 2]; await this.move(at(now[0]), .6); this.down = true; S.press = 1; const n = Math.max(1, Math.round(sec * this.fps)); for (let i = 1; i <= n; i++) { const v = mix(now[0], value, ease(i / n)); S.mouse = at(v); await S.eval(`(()=>{const e=document.querySelector(${q});e.value=${v};e.dispatchEvent(new Event('input',{bubbles:true}))})()`); await this.frame(); } await S.eval(`document.querySelector(${q}).dispatchEvent(new Event('change',{bubbles:true}))`); this.down = false; }
  /* choose from a menu. The system draws the open menu, so only the choice is seen */
  async choose(sel, value) { await this.move(sel); this.stage.press = 1; await this.eval(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))})()`); await this.wait(.3); }
  async type(sel, text, pace = .07) { await this.click(sel); await this.eval(`document.querySelector(${JSON.stringify(sel)}).select?.()`); for (const c of text) { await this.stage.type(c); await this.wait(pace); } }
  key(k, code) { return this.stage.key(k, code); }
  async hide() { this.shown = false; await this.eval('__stage.hide()'); }
}

/* the porch wind chime, recorded as music for projects that make no sound of their own */
async function chime(file, { scale, breeze, sec, seed }) {
  const s = await Stage.open('wind-chime', { width: 900, height: 700, scale: 1, seed, state: { scale, breeze } }); try { for (let i = seed * 7 % 60; i > 0; i--) await s.tick(33); await s.key('1'); await s.point('mousePressed', [450, 300], true); await s.point('mouseReleased', [450, 300]); const from = await s.eval('__stage.now'); for (let i = 0; i < sec * 5; i++) await s.eval('for(let i=0;i<6;i++)__stage.tick(100/3)'); const pcm = await s.sound(); if (!pcm) throw Error('The wind chime made no sound'); fs.writeFileSync(file, pcm.subarray(Math.round(from * 48) * 4)); } finally { await s.close(); }
}
async function cards(list, dir) { /* captions as pictures */
  const s = await Stage.open('studio', { width: W, height: H, scale: 1 }); try { const out = []; for (const [i, c] of list.entries()) { await s.eval(`card(${JSON.stringify(c)})`); await s.eval('await document.fonts.ready.then(()=>Promise.all([...document.images].map(i=>i.decode().catch(()=>0)))).then(()=>1)'); const over = await s.eval('spill()'); if (over) throw Error(`This caption is too long for one line: ${c.text || c.line}`); const f = path.join(dir, `card${i}.png`); fs.writeFileSync(f, await s.shot({ type: 'png', view: c.end ? undefined : { x: 0, y: 0, w: W, h: BAR } })); out.push(f); } return out; } finally { await s.close(); }
}
const find = n => fs.existsSync(n) && fs.statSync(n).isFile() ? path.resolve(n) : path.join(__dirname, 'scenes', `${n}.js`), all = () => fs.readdirSync(path.join(__dirname, 'scenes')).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3));
async function film(name, { preview = false, sheet = false, out = path.join(__dirname, 'out') } = {}) {
  const file = find(name); if (!fs.existsSync(file)) throw Error(`There is no scene called ${name}. Try --list`); const scene = require(file), id = path.basename(file, '.js'), tmp = path.join(out, `.${id}`), t0 = Date.now(), every = preview ? 5 : 1; fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  const clock = [], lap = n => clock.push(`${n} ${((Date.now() - t0) / 1000).toFixed(0)}s`); const stage = await Stage.open(scene.page || id, scene.stage), raw = path.join(tmp, 'raw.mp4'); let d, pcm;
  try {
    await run(['-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(30 / every), '-i', '-', '-vf', `scale=${W}:${PIC}:flags=bicubic,format=yuv420p`, '-r', '30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', raw], c => { c.stdin.on('error', () => 0); (async () => { d = new Director(stage, { every, rate: scene.rate, width: preview ? W / 2 : W, sink: b => new Promise((ok, no) => c.exitCode !== null ? no(Error('ffmpeg stopped')) : c.stdin.write(b, e => e ? no(e) : ok())) }); await scene.play(d); })().then(() => c.stdin.end(), e => { d.failed = e; c.stdin.end(); }); });
    if (d.failed) throw d.failed; for (let i = 0; i < 90; i++) await stage.tick(1000 / 30); pcm = await stage.sound();
  } finally { await stage.close(); } lap('filmed');
  const long = d.t + 3.2, wav = path.join(tmp, 'page.pcm'), bed = path.join(tmp, 'bed.pcm'); if (pcm) fs.writeFileSync(wav, pcm); if (scene.music) await chime(bed, { sec: long, seed: 3, scale: 'Pentatonic', breeze: 38, ...scene.music });
  lap('music'); const list = [...d.notes.map(n => ({ ...n, page: scene.page || id })), { end: true, t: d.t, name: d.notes.find(n => n.name)?.name || id, page: scene.page || id }], pics = await cards(list, tmp), args = ['-i', raw]; lap('captions'); for (const p of pics) args.push('-i', p); let g = `[0:v]tpad=stop_mode=clone:stop_duration=6,pad=${W}:${H}:0:0:color=0xf3f4f5[v0]`;
  pics.forEach((_, i) => { const end = i === pics.length - 1, t = end ? d.t - .1 : Math.max(0, list[i].t), f = end ? .5 : i ? .3 : .01; g += `;[${i + 1}:v]format=yuva420p,loop=-1:1,setpts=N/30/TB,trim=duration=${((end ? long : list[i + 1].t + (i === pics.length - 2 ? .6 : .4)) - t + .1).toFixed(3)},fade=in:st=0:d=${f}:alpha=1,setpts=PTS+${t.toFixed(3)}/TB[c${i}];[v${i}][c${i}]overlay=0:${end ? 0 : PIC}:eof_action=pass[v${i + 1}]`; }); g += `;[v${pics.length}]${preview ? 'scale=960:-2,' : ''}format=yuv420p[v]`;
  const tracks = []; let k = pics.length + 1; const fmt = ['-f', 's16le', '-ar', '48000', '-ac', '2']; if (pcm) { args.push(...fmt, '-i', wav); g += `;[${k++}:a]volume=${scene.loud ?? 1}[a0]`; tracks.push('[a0]'); } if (scene.music) { args.push(...fmt, '-i', bed); g += `;[${k++}:a]volume=${scene.music.volume ?? 1}[a1]`; tracks.push('[a1]'); }
  if (tracks.length) g += `;${tracks.join('')}amix=inputs=${tracks.length}:normalize=0,loudnorm=I=-20:TP=-2:LRA=11,aresample=48000,afade=in:d=0.4,afade=out:st=${(long - 1.6).toFixed(2)}:d=1.6[a]`;
  const mp4 = path.join(out, `${id}${preview ? '-preview' : ''}.mp4`); await run([...args, '-filter_complex', g, '-map', '[v]', ...(tracks.length ? ['-map', '[a]', '-c:a', 'aac', '-b:a', '160k'] : []), '-t', long.toFixed(3), '-r', '30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', preview ? '26' : '15', '-movflags', '+faststart', mp4]);
  lap('joined'); const info = { scene: id, file: mp4, seconds: +long.toFixed(2), sound: pcm ? 'page' : scene.music ? 'chime' : 'none', captions: d.notes, marks: d.marks, errors: stage.errors, took: clock.join(', ') }; fs.writeFileSync(mp4.replace('.mp4', '.json'), JSON.stringify(info, null, 2));
  if (sheet) await run(['-i', mp4, '-vf', `fps=1/1.5,scale=350:-1,tile=4x${Math.ceil(long / 1.5 / 4)}:padding=6`, '-frames:v', '1', '-update', '1', mp4.replace('.mp4', '.jpg')]); /* the plain footage is kept for the showcase */ if (!preview) { fs.copyFileSync(raw, path.join(out, `${id}-raw.mp4`)); if (pcm) fs.copyFileSync(wav, path.join(out, `${id}-raw.pcm`)); } fs.rmSync(tmp, { recursive: true, force: true }); return info;
}
module.exports = { film, Director, run, chime, cards, W, H, PIC };
if (require.main === module) (async () => {
  const names = [], o = {}; for (let a = process.argv.slice(2), i = 0; i < a.length; i++) { const k = a[i]; if (k === '--help' || k === '-h') return console.log(HELP); if (k === '--list') return console.log(all().join('\n')); if (k === '--preview' || k === '--sheet') o[k.slice(2)] = true; else if (k === '--out' && a[i + 1]) o.out = path.resolve(a[++i]); else if (k.startsWith('-')) throw Error(`There is no ${k}. Try --help`); else names.push(k); }
  if (!names.length) return console.log(HELP); for (const n of names[0] === 'all' ? all() : names) { const r = await film(n, o); console.log(JSON.stringify({ scene: r.scene, seconds: r.seconds, sound: r.sound, errors: r.errors, took: r.took, file: r.file })); }
})().catch(e => { console.error(`film: ${e.message}`); process.exitCode = 1; });
