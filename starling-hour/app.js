const S = window.Starlings, $ = id => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EVENING = 270, STEP = 1 / 30, DEPTH = 150, EYE = 3;
let seed = 4, f, light = 0, run = !still, last = 0, owed = 0, one = -1, W = 0, H = 0, foc = 1, g, scene = null, sceneAt = -1, count = { big: [0], alone: 0 }, nextCount = 0;

/* ---- the sky, from late gold to nearly dark ---- */
const SKY = [[0, '#4a5f94', '#a78fae', '#f3b183', '#ffd9a0'], [.4, '#33416f', '#8a6b98', '#ea8a68', '#ffbd7a'], [.75, '#1d2549', '#4c4475', '#a75a70', '#e08a62'], [1, '#10142b', '#252647', '#4c3a5a', '#7a4d58']];
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), blend = (a, b, t) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join()})`; };
function tones(l) { let i = 0; while (i < SKY.length - 2 && l > SKY[i + 1][0]) i++; const a = SKY[i], b = SKY[i + 1], t = Math.min(1, Math.max(0, (l - a[0]) / (b[0] - a[0]))); return [1, 2, 3, 4].map(k => blend(a[k], b[k], t)); }
const horizon = () => H * .87;
function paint() { /* sky and reeds change slowly, so they're painted once and kept */
  const d = $('sky').width / W, c = scene ||= [document.createElement('canvas'), document.createElement('canvas')]; for (const q of c) { q.width = $('sky').width; q.height = $('sky').height; }
  const s = c[0].getContext('2d'), r = c[1].getContext('2d'), hz = horizon(), T = tones(light); s.scale(d, d); r.scale(d, d); let R = seed * 7919 + 3; const rnd = () => (R = (R * 16807) % 2147483647) / 2147483647;
  const a = s.createLinearGradient(0, 0, 0, hz); [0, .45, .82, 1].forEach((p, i) => a.addColorStop(p, T[i])); s.fillStyle = a; s.fillRect(0, 0, W, hz);
  const sx = W * .24, gl = s.createRadialGradient(sx, hz, 0, sx, hz, W * .5); gl.addColorStop(0, `rgba(255,226,170,${.75 * (1 - light)})`); gl.addColorStop(1, 'rgba(255,200,140,0)'); s.fillStyle = gl; s.fillRect(0, 0, W, hz);
  for (let i = 0; i < 9; i++) { /* thin bars of cloud, lit from below */ const y = hz * (.42 + rnd() * .5), x = rnd() * W, w = W * (.12 + rnd() * .3), h = 2 + rnd() * 7; s.fillStyle = T[rnd() < .5 ? 3 : 1]; s.globalAlpha = .13 + rnd() * .2; s.beginPath(); s.ellipse(x, y, w, h, 0, 0, 7); s.fill(); s.beginPath(); s.ellipse(x + w * .3, y + h * .8, w * .6, h * .7, 0, 0, 7); s.fill(); } s.globalAlpha = 1;
  s.fillStyle = blend('#5a4a68', '#1a1a2b', light); s.beginPath(); s.moveTo(0, hz + 1); for (let x = 0; x <= W + 8; x += 8) s.lineTo(x, hz - 11 - 5 * Math.sin(x * .006 + seed) - 4 * Math.sin(x * .021) - rnd() * 3); s.lineTo(W, hz + 1); s.fill();
  const w = s.createLinearGradient(0, hz, 0, H); w.addColorStop(0, T[3]); w.addColorStop(.6, T[2]); w.addColorStop(1, T[1]); s.fillStyle = w; s.fillRect(0, hz, W, H - hz);
  s.fillStyle = '#ffffff22'; for (let i = 0; i < 26; i++) s.fillRect(rnd() * W, hz + 3 + rnd() * (H - hz) * .5, 20 + rnd() * 90, 1);
  const ink = blend('#2a2230', '#15131b', Math.min(1, light + .25)); r.strokeStyle = r.fillStyle = ink; r.lineCap = 'round';
  const n = Math.round(W / 3.2); for (let i = 0; i < n; i++) { const x = rnd() * W, bed = 1 + 1.1 * Math.exp(-(((x - bedX()) / (W * .17)) ** 2)), h = (H - hz) * (.55 + rnd() * .55) * bed, lean = (rnd() - .35) * h * .22; r.lineWidth = .8 + rnd() * 1.3; r.beginPath(); r.moveTo(x, H + 2); r.quadraticCurveTo(x, H - h * .6, x + lean, H - h); r.stroke(); if (rnd() < .4) { r.lineWidth = 2.6; r.beginPath(); r.moveTo(x + lean * .72, H - h * .88); r.lineTo(x + lean, H - h); r.stroke(); } }
  const e = r.createLinearGradient(0, H - (H - hz) * .55, 0, H); e.addColorStop(0, 'rgba(21,19,27,0)'); e.addColorStop(1, '#15131b'); r.fillStyle = e; r.fillRect(0, hz, W, H - hz); sceneAt = light;
}
const bedX = () => W / 2 + S.ROOST.x * foc / DEPTH;
function size() { const c = $('sky'), d = Math.min(2, devicePixelRatio || 1); W = c.clientWidth; H = c.clientHeight; c.width = Math.round(W * d); c.height = Math.round(H * d); g = c.getContext('2d'); foc = Math.min(Math.max(W, 520), H * 1.55); scene = null; paint(); }

/* ---- the birds ---- */
function draw(rem = 0) {
  if (Math.abs(light - sceneAt) > .012) paint(); const d = $('sky').width / W; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(scene[0], 0, 0); g.setTransform(d, 0, 0, d, 0, 0);
  const { p, v, bank, state, n } = f, hz = horizon(), bins = [[], [], [], []], X = i => { const q = foc / (p[3 * i + 2] + v[3 * i + 2] * rem + DEPTH); return [W / 2 + (p[3 * i] + v[3 * i] * rem) * q, hz - (p[3 * i + 1] + v[3 * i + 1] * rem - EYE) * q, q]; };
  for (let i = 0; i < n; i++) if (state[i] !== S.ASLEEP && p[3 * i + 2] > -DEPTH + 25) bins[Math.min(3, bank[i] * 4 | 0)].push(i);
  g.lineCap = 'round'; g.strokeStyle = blend('#1d1626', '#07060c', light);
  bins.forEach((b, k) => { g.globalAlpha = .62 + k * .12; g.lineWidth = Math.max(.9, foc / DEPTH * (.17 + k * .055)); g.beginPath(); for (const i of b) { const [x, y, q] = X(i), o = 3 * i, s = q * (.036 + k * .006); g.moveTo(x - v[o] * s, y + v[o + 1] * s); g.lineTo(x + v[o] * s, y - v[o + 1] * s); } g.stroke(); }); g.globalAlpha = 1;
  if (one >= 0 && state[one] !== S.ASLEEP) { const [x, y] = X(one); g.strokeStyle = '#fff1c9'; g.lineWidth = 1.4; g.beginPath(); for (let q = 0; q < f.k; q++) { const j = f.near[one * S.MAXK + q]; if (j < 0 || state[j] === S.ASLEEP) continue; const [a, b] = X(j); g.moveTo(x, y); g.lineTo(a, b); g.moveTo(a + 2.4, b); g.arc(a, b, 2.4, 0, 7); } g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 3.6, 0, 7); g.fill(); g.strokeStyle = '#fff1c9aa'; g.beginPath(); g.arc(x, y, 26, 0, 7); g.stroke(); }
  const h = f.hawk; if (h && h.z > -DEPTH + 20) { const q = foc / (h.z + DEPTH), x = W / 2 + h.x * q, y = hz - (h.y - EYE) * q, a = Math.atan2(-h.vy, h.vx || .01), z = q * 1.9; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#120c14'; const w = .75 + .25 * Math.sin(f.t * 9); g.beginPath(); g.moveTo(z * .8, 0); g.quadraticCurveTo(z * .1, -z * .2, -z * .5, -z * 1.15 * w); g.quadraticCurveTo(-z * .15, -z * .3, -z * .9, -z * .12); g.lineTo(-z * .9, z * .12); g.quadraticCurveTo(-z * .15, z * .3, -z * .5, z * 1.15 * w); g.quadraticCurveTo(z * .1, z * .2, z * .8, 0); g.fill(); g.restore(); }
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(scene[1], 0, 0);
}

/* ---- words ---- */
const num = n => n.toLocaleString('en'), WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
function words() {
  const up = f.state.reduce((a, s) => a + (s !== S.ASLEEP), 0), k = count.big.length; let t;
  if (!up) t = 'All down. The reeds are full of chatter.'; else if (f.going) t = up < f.n ? `${num(f.n - up)} down in the reeds, ${num(up)} still to come.` : 'The first ones are thinking about bed.';
  else t = `${num(f.n)} birds in ${WORDS[k] || k} ${k === 1 ? 'flock' : 'flocks'}${count.alone ? `, and ${count.alone} ${count.alone === 1 ? 'stray' : 'strays'}` : ''}.${f.hawk ? ' There’s a hawk.' : ''}`;
  if ($('say').textContent !== t) $('say').textContent = t; $('hawk').disabled = !!f.hawk || !up; $('roost').textContent = f.going ? 'Lift them off again' : 'Call them to roost';
}
function labels() {
  const k = +$('k').value, w = +$('wind').value; $('kn').textContent = k; $('wn').textContent = w === 0 ? 'still' : w < 2.5 ? 'light' : w < 4.5 ? 'fresh' : 'strong';
  $('kh').textContent = k < 4 ? 'So few that small groups can lose touch with the rest.' : k < 9 ? 'About what real starlings seem to do.' : 'More than real starlings seem to manage. The flock holds tight.';
}

/* ---- time ---- */
function tick(dt) { f.step(dt); light = Math.min(1, light + dt / EVENING); if (light > .86 && !f.going && !f.stay) f.roost(); if (f.t > nextCount) { count = f.flocks(); nextCount = f.t + .8; if (one >= 0 && f.state[one] === S.ASLEEP) one = pick(); words(); } }
const pick = () => { for (let q = 0; q < 200; q++) { const i = Math.floor(Math.random() * f.n); if (f.state[i] === S.FLY) return i; } return -1; };
function loop(t) { requestAnimationFrame(loop); const dt = Math.min(.1, (t - last) / 1000 || 0); last = t; if (!run) return; owed += dt; let n = 0; while (owed >= STEP && n++ < 3) { tick(STEP); owed -= STEP; } if (owed > STEP) owed = 0; draw(owed); }
function fresh(d) { f = new S.Flock(+$('n').value, seed, +$('k').value); f.gust = +$('wind').value; light = d?.light || 0; nextCount = 0; sceneAt = -1; for (let i = 0; i < 240; i++) f.step(STEP); f.t = 8; count = f.flocks(); one = $('one').checked ? pick() : -1; words(); draw(); }
const go = v => { run = v; $('pause').textContent = run ? 'Pause' : 'Play'; };

$('hawk').onclick = () => { const m = f.mid, s = Math.random() < .5 ? -1 : 1; f.startle(m[0] + s * 48, m[1] + 26, m[2] - 10); go(true); words(); };
$('sky').onpointerdown = e => { if (f.hawk || !f.up) return; const r = $('sky').getBoundingClientRect(), z = f.mid[2] - 14, q = foc / (z + DEPTH); f.startle((e.clientX - r.left - W / 2) / q, Math.max(6, (horizon() - e.clientY + r.top) / q + EYE), z); go(true); words(); };
$('roost').onclick = () => { if (f.going) { f.rise(); f.stay = true; } else f.roost(); go(true); words(); };
$('pause').onclick = () => go(!run);
$('again').onclick = () => { seed = seed % 9999 + 1; fresh(); go(true); };
$('k').oninput = e => { f.k = +e.target.value; for (let i = 0; i < f.n; i++) if (f.state[i] !== S.ASLEEP) f.look(i); labels(); if (!run) draw(); };
$('wind').oninput = e => { f.gust = +e.target.value; labels(); };
$('n').onchange = () => fresh({ light });
$('one').onchange = e => { one = e.target.checked ? pick() : -1; if (!run) draw(); };
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { size(); draw(); }, 80); });

function begin(d) { if (innerWidth < 760) $('n').value = 1000; if (d?.seed) { seed = d.seed; $('k').value = d.k; $('wind').value = d.wind; $('n').value = d.n; } size(); labels(); fresh(d); go(run); requestAnimationFrame(loop); }
window.claude?.hot?.snapshot?.(() => ({ seed, light, k: f.k, wind: f.gust, n: f.n }));
if (window.claude?.hot?.ready) window.claude.hot.ready(begin); else begin(window.claude?.hot?.data);
