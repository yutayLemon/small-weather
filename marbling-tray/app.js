'use strict';
const M = window.Marble, $ = id => document.getElementById(id), cv = $('cv'), still = matchMedia('(prefers-reduced-motion: reduce)');
/* first colour is the bare water, then five inks */
const SETS = [
  { name: 'Old bindings', c: ['#e9dfc8', '#22304f', '#9d2f2a', '#d39b3c', '#f6efdd', '#3f6b5c'] },
  { name: 'Harbour', c: ['#dfe8e8', '#0f3b57', '#2f8596', '#f0f4ee', '#e2694a', '#8fc3c0'] },
  { name: 'Orchard', c: ['#f1ead6', '#5d7a2f', '#d9532c', '#f2b632', '#fbf7ea', '#6b2540'] },
  { name: 'Soot and gold', c: ['#efece6', '#17181b', '#6d6f75', '#c79a35', '#fdfcf9', '#a9aaae'] },
  { name: 'Violets', c: ['#ece6ef', '#3a2a63', '#8b5fb0', '#e9a7b8', '#fbf6fa', '#2f7f86'] },
];
let ops = [], steps = [], tool = 'line', ink = 0, set = 0, gl = null, U = {}, tex = null, data = new Float32Array(M.MAX * 8), seed = Date.now() % 99991, show = null, live = null;   // steps: the whole tray as it was before each act

/* ---- drawing on the graphics card: quick while things move, then a fine pass in strips */
function setup() {
  gl = cv.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true }); if (!gl) return false;
  const sh = (t, s) => { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(q)); return q; }, p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, M.VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, M.FRAG)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  for (const k of ['ops', 'count', 'size', 'ink', 'many', 'raw']) U[k] = gl.getUniformLocation(p, k); tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return true;
}
let fine = 0, asked = 0, rest = 0;
function put(part, scale) {
  const w = Math.max(2, Math.round(cv.clientWidth * scale)), h = Math.round(w / M.WIDE); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } gl.viewport(0, 0, w, h);
  const list = live ? [...ops, live] : ops; M.pack(list, part, data); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 2, M.MAX, 0, gl.RGBA, gl.FLOAT, data);
  gl.uniform1i(U.count, list.length); gl.uniform2f(U.size, w, h); gl.uniform1f(U.raw, 0); gl.uniform3fv(U.ink, new Float32Array([...SETS[set].c, '#000000'].flatMap(q => [1, 3, 5].map(i => parseInt(q.slice(i, i + 2), 16) / 255)))); return [w, h];
}
function draw(part = 1) { if (!gl || gl.isContextLost()) return; cancelAnimationFrame(fine); clearTimeout(rest); gl.disable(gl.SCISSOR_TEST); put(part, Math.min(1, devicePixelRatio || 1)); gl.uniform1i(U.many, 1); gl.drawArrays(gl.TRIANGLES, 0, 3); rest = setTimeout(finish, 160); }
function finish() { if (show || live || !gl || gl.isContextLost()) return; const [w, h] = put(1, Math.min(2, devicePixelRatio || 1)), N = 10; gl.uniform1i(U.many, 1); gl.disable(gl.SCISSOR_TEST); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.uniform1i(U.many, 4); gl.enable(gl.SCISSOR_TEST); let i = 0; const go = () => { const a = Math.floor(h * (N - 1 - i) / N), b = Math.floor(h * (N - i) / N); gl.scissor(0, a, w, b - a); gl.drawArrays(gl.TRIANGLES, 0, 3); if (++i < N) fine = requestAnimationFrame(go); }; fine = requestAnimationFrame(go); }
const soon = () => { if (!asked) asked = requestAnimationFrame(() => { asked = 0; draw(); }); };

/* ---- acts */
const room = n => { if (ops.length + n <= M.MAX) return true; $('say').textContent = 'The tray can’t hold any more moves. Undo a few, or clear it.'; return false; };
function state() { $('undo').disabled = !steps.length; $('replay').disabled = $('clear').disabled = !ops.length; }
const keep = () => { steps.push(ops); if (steps.length > 80) steps.shift(); };
function add(list) { if (!room(list.length)) return; halt(); keep(); ops = ops.concat(list); state(); draw(); }
function halt() { if (show) { cancelAnimationFrame(show.id); ops = show.all; show = null; state(); } }
/* play a list of moves: drops patter down quickly, drawn tools take their time */
function play(list) {
  halt(); if (still.matches) { ops = list; state(); return draw(); } show = { all: list, i: 0, t: 0, id: 0 }; ops = []; let last = performance.now();
  const go = t => { if (!show) return; let d = Math.min(60, t - last); last = t; while (d > 0 && show.i < list.length) { const need = list[show.i].t === 0 ? 14 : list[show.i].t === 2 ? 1 : list[show.i].t === 3 ? 90 : 800, left = need - show.t; if (d >= left) { d -= left; show.t = 0; show.i++; } else { show.t += d; d = 0; } }
    if (show.i >= list.length) { ops = list; show = null; state(); return draw(); } const need = list[show.i].t === 0 ? 14 : list[show.i].t === 3 ? 90 : 800, u = show.t / need; ops = list.slice(0, show.i + 1); draw(u * u * (3 - 2 * u)); show.id = requestAnimationFrame(go); }; show.id = requestAnimationFrame(go);
}
function pattern(id) { halt(); if (ops.length) keep(); const p = M.PATTERNS.find(q => q.id === id); seed++; const list = p.make(M.rng(seed)); $('say').textContent = `${p.name}. ${p.about}`; play(list); }

/* ---- the hand */
const spot = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * M.WIDE, (e.clientY - r.top) / r.height]; };
let hold = null; const gap = () => $('gap').value / 100;
const TIPS = { drop: 'Press and hold: the longer you hold, the bigger the drop.', shake: 'Tap to flick a dozen drops around that spot.', line: 'Drag across the ink. The stylus runs from edge to edge along your line.', comb: 'Drag to pull a whole row of teeth through the ink.', whirl: 'Press on a spot and drag left or right to twist the ink around it.' };
function pickTool(t) { tool = t; for (const b of $('tools').children) b.setAttribute('aria-pressed', b.dataset.t === t); $('gapbox').hidden = t !== 'comb'; $('say').textContent = TIPS[t]; }
cv.onpointerdown = e => {
  if (e.button || hold) return; e.preventDefault(); halt(); const [x, y] = spot(e); if (tool === 'shake') return add(M.sprinkle(Math.random, 12, .012, .035, [ink]).map(d => { const a = Math.random() * 6.3, q = .17 * Math.sqrt(Math.random()); return { ...d, x: x + Math.cos(a) * q, y: y + Math.sin(a) * q }; }));
  if (!room(1)) return; cv.setPointerCapture(e.pointerId); hold = { x, y, id: e.pointerId, t: performance.now() }; if (tool === 'drop') { const grow = () => { if (!hold) return; live = M.drop(x, y, Math.min(.3, Math.sqrt(.0006 + (performance.now() - hold.t) * .00002)), ink); draw(); hold.f = requestAnimationFrame(grow); }; grow(); }
};
cv.onpointermove = e => {
  if (!hold || e.pointerId !== hold.id || tool === 'drop') return; const [x, y] = spot(e), dx = x - hold.x, dy = y - hold.y, d = Math.hypot(dx, dy); if (d < .006 && !live) return;
  if (tool === 'whirl') live = M.whirl(hold.x, hold.y, Math.max(-14, Math.min(14, dx * 16)), .13); else { const g = tool === 'comb' ? gap() : 0; live = M.line(hold.x, hold.y, Math.atan2(dy, dx), Math.min(.7, d), g ? Math.min(.035, g * .27) : .04, g); guide(live); } soon();
};
function done(e, keep) { if (!hold || e.pointerId !== hold.id) return; cancelAnimationFrame(hold.f); hold = null; $('guide').innerHTML = ''; const m = live; live = null; if (m && keep) add([m]); else draw(); }
cv.onpointerup = e => done(e, true); cv.onpointercancel = e => done(e, false);
/* thin lines showing where the teeth run */
function guide(o) { const c = Math.cos(o.ang), s = Math.sin(o.ang), n = o.gap ? Math.ceil(2 / o.gap) : 0; let h = ''; for (let i = -n; i <= n; i++) { const x = o.x - s * o.gap * i, y = o.y + c * o.gap * i; h += `<line x1="${(x - c * 3) * 1000}" y1="${(y - s * 3) * 1000}" x2="${(x + c * 3) * 1000}" y2="${(y + s * 3) * 1000}"/>`; } $('guide').innerHTML = `<g stroke="#fff" stroke-width="5" opacity=".55">${h}</g><g stroke="#111" stroke-width="2" opacity=".7">${h}</g>`; }

/* ---- bench */
function paints() { $('inks').innerHTML = SETS[set].c.slice(1).map((c, i) => `<button style="--c:${c}" data-i="${i}" aria-pressed="${i === ink}" aria-label="Ink ${i + 1} of 5"></button>`).join(''); }
$('tools').onclick = e => { const b = e.target.closest('button'); if (b) pickTool(b.dataset.t); };
$('inks').onclick = e => { const b = e.target.closest('button'); if (!b) return; ink = +b.dataset.i; for (const q of $('inks').children) q.setAttribute('aria-pressed', q === b); if (tool !== 'drop' && tool !== 'shake') pickTool('drop'); };
$('sets').innerHTML = SETS.map((s, i) => `<option value="${i}">${s.name}</option>`).join(''); $('sets').onchange = e => { set = +e.target.value; paints(); if (!show) draw(); };
$('pats').innerHTML = M.PATTERNS.map(p => `<button data-p="${p.id}">${p.name}</button>`).join(''); $('pats').onclick = e => { const b = e.target.closest('button'); if (b) pattern(b.dataset.p); };
$('undo').onclick = () => { halt(); if (steps.length) ops = steps.pop(); state(); draw(); };
$('clear').onclick = () => { halt(); keep(); ops = []; state(); draw(); $('say').textContent = 'A clean tray. Start with a few drops.'; pickTool('drop'); };
$('replay').onclick = () => { halt(); play(ops); };
new ResizeObserver(() => { if (!show) draw(); }).observe(cv);
cv.addEventListener('webglcontextlost', e => e.preventDefault()); cv.addEventListener('webglcontextrestored', () => { setup(); draw(); });
function begin(s) {
  let ok = false; try { ok = setup(); } catch (e) { console.error(e); } if (!ok) { $('say').textContent = 'This tray needs WebGL 2, which this browser has switched off or doesn’t support.'; return; }
  if (s?.ops) { ops = s.ops;  set = s.set || 0; ink = s.ink || 0; } $('sets').value = set; paints(); pickTool('line'); state(); if (ops.length) draw(); else pattern('peacock');
}
window.claude?.hot?.snapshot?.(() => ({ ops: show ? show.all : ops, set, ink }));
if (window.claude?.hot?.ready) window.claude.hot.ready(begin); else begin(window.claude?.hot?.data);
