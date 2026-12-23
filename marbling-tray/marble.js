/* Marbling maths. Every move of the ink is a map of the plane that can be undone exactly, so a picture is just
   a list of moves: to colour a point, run the moves backwards until it lands inside a drop. No DOM.
   The tray is WIDE by 1. Moves: drop, line (stylus or comb), wave (sideways sway), whirl. */
(function (root) {
'use strict';
const WIDE = 1.5, DROP = 0, LINE = 1, WAVE = 2, WHIRL = 3, MAX = 500;
const drop = (x, y, r, col) => ({ t: DROP, x, y, r, col });
/* the ink beside a tine is dragged z along the direction `ang`, less and less with distance; gap > 0 makes a comb */
const line = (x, y, ang, z, soft = .03, gap = 0) => ({ t: LINE, x, y, ang, z, soft, gap });
const wave = (ang, z, len, ph = 0) => ({ t: WAVE, ang, z, len, ph });
const whirl = (x, y, z, size) => ({ t: WHIRL, x, y, z, size });

const drag = (o, x, y) => { const q = -(x - o.x) * Math.sin(o.ang) + (y - o.y) * Math.cos(o.ang), d = o.gap > 0 ? Math.abs(q - o.gap * Math.round(q / o.gap)) : Math.abs(q); return o.z * Math.exp(-d / o.soft); };
function move(o, x, y, k) {                             // k = 1 forwards, -1 backwards
  if (o.t === DROP) { const dx = x - o.x, dy = y - o.y, d = dx * dx + dy * dy, s = 1 + k * o.r * o.r / d; if (s < 0) return null; const q = Math.sqrt(s); return [o.x + dx * q, o.y + dy * q]; }
  if (o.t === LINE) { const z = k * drag(o, x, y); return [x + z * Math.cos(o.ang), y + z * Math.sin(o.ang)]; }
  if (o.t === WAVE) { const c = Math.cos(o.ang), s = Math.sin(o.ang), z = k * o.z * Math.sin((x * c + y * s) / o.len * 2 * Math.PI + o.ph); return [x - s * z, y + c * z]; }
  const dx = x - o.x, dy = y - o.y, a = k * o.z * Math.exp(-(dx * dx + dy * dy) / (o.size * o.size)), c = Math.cos(a), s = Math.sin(a); return [o.x + dx * c - dy * s, o.y + dx * s + dy * c];
}
/* colour number at a point; -1 is bare water */
function colour(ops, x, y) { for (let i = ops.length - 1; i >= 0; i--) { const p = move(ops[i], x, y, -1); if (!p) return ops[i].col; [x, y] = p; } return -1; }

/* pack moves for the graphics card: two groups of four numbers each. part: how far the last move has got */
function pack(ops, part = 1, into = new Float32Array(MAX * 8)) {
  ops.forEach((o, i) => { const k = i === ops.length - 1 ? part : 1, a = i * 8; into[a] = o.t;
    if (o.t === DROP) { into[a + 1] = o.x; into[a + 2] = o.y; into[a + 3] = o.r * o.r * k; into[a + 4] = o.col; }
    else if (o.t === LINE) { into[a + 1] = -o.x * Math.sin(o.ang) + o.y * Math.cos(o.ang); into[a + 2] = Math.cos(o.ang); into[a + 3] = Math.sin(o.ang); into[a + 4] = o.z * k; into[a + 5] = o.soft; into[a + 6] = o.gap; }
    else if (o.t === WAVE) { into[a + 1] = o.ph; into[a + 2] = Math.cos(o.ang); into[a + 3] = Math.sin(o.ang); into[a + 4] = o.z * k; into[a + 5] = 2 * Math.PI / o.len; }
    else { into[a + 1] = o.x; into[a + 2] = o.y; into[a + 3] = o.z * k; into[a + 4] = 1 / (o.size * o.size); } });
  return into;
}
const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D ops; uniform int count; uniform vec2 size; uniform vec3 ink[7]; uniform int many; uniform float raw; out vec4 o;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
vec3 at(vec2 p){
  int c = 0; vec2 q = vec2(0.); float rr = 1.;
  for (int i = count - 1; i >= 0; i--) {
    vec4 a = texelFetch(ops, ivec2(0, i), 0), b = texelFetch(ops, ivec2(1, i), 0);
    if (a.x < .5) { vec2 d = p - a.yz; float m = dot(d, d), s = 1. - a.w / m; if (s <= 0.) { c = int(b.x) + 1; q = d; rr = a.w; break; } p = a.yz + d * sqrt(s); }
    else if (a.x < 1.5) { float v = -p.x * a.w + p.y * a.z - a.y; if (b.z > 0.) v -= b.z * round(v / b.z); p -= b.x * exp(-abs(v) / b.y) * a.zw; }
    else if (a.x < 2.5) { float z = b.x * sin(dot(p, a.zw) * b.y + a.y); p -= z * vec2(-a.w, a.z); }
    else { vec2 d = p - a.yz; float t = -a.w * exp(-dot(d, d) * b.x), k = cos(t), s = sin(t); p = a.yz + vec2(d.x * k - d.y * s, d.x * s + d.y * k); }
  }
  if (raw > .5) return vec3(float(c) / 10.);
  if (c == 0) return ink[0] * (1. - .025 * noise(p * 90.));
  float e = dot(q, q) / rr;                             // pigment is a touch paler in the middle of a drop and grainy
  return ink[c] * (1. + .07 * (.5 - e)) + (noise(p * 240.) - .5) * .035;
}
void main(){
  vec2 px = size.yy; vec3 s = vec3(0.);
  if (many < 2) s = at(vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / px);
  else { for (int i = 0; i < 4; i++) { vec2 j = vec2(float(i & 1), float(i >> 1)) * .5 - .25; j = vec2(j.x * .8 + j.y * .45, j.y * .8 - j.x * .45); vec2 f = gl_FragCoord.xy + j; s += at(vec2(f.x, size.y - f.y) / px); } s /= 4.; }
  o = vec4(s, 1.);
}`;

/* ---- traditional patterns, as lists of moves */
function rng(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function sprinkle(r, n, lo, hi, cols) { return Array.from({ length: n }, () => drop(r() * (WIDE + .1) - .05, r() * 1.1 - .05, lo + (hi - lo) * r() ** 2, cols[Math.floor(r() * cols.length)])); }
const stone = r => [0, 1, 2, 3, 4, 0, 1].flatMap((c, i) => sprinkle(r, 24 - i, .045, .15 - i * .009, [c]));
const D = Math.PI / 2;
const PATTERNS = [
  { id: 'stone', name: 'Stone', about: 'Drops only, each pushing the others aside.', make: r => stone(r) },
  { id: 'gelgit', name: 'Gel-git', about: 'Turkish for “come and go”: a stylus drawn up and down the whole tray.', make: r => [...stone(r), line(0, 0, D, .3, .035, .24), line(.12, 0, -D, .3, .035, .24)] },
  { id: 'nonpareil', name: 'Nonpareil', about: 'Come and go, then a fine comb drawn once across.', make: r => [...stone(r), line(0, 0, D, .3, .035, .24), line(.12, 0, -D, .3, .035, .24), line(0, 0, 0, .13, .011, .042)] },
  { id: 'chevron', name: 'Chevron', about: 'Nonpareil with the comb brought back between its own tracks.', make: r => [...stone(r), line(0, 0, D, .3, .035, .24), line(.12, 0, -D, .3, .035, .24), line(0, 0, 0, .13, .014, .07), line(0, .035, Math.PI, .13, .014, .07)] },
  { id: 'peacock', name: 'Peacock', about: 'Nonpareil finished with a wide comb that sways from side to side as it is drawn.', make: r => [...stone(r), line(0, 0, D, .3, .035, .24), line(.12, 0, -D, .3, .035, .24), line(0, 0, 0, .13, .011, .042), wave(D, -.045, .26), line(0, 0, D, .1, .02, .15), wave(D, .045, .26), wave(D, .045, .26), line(.075, 0, D, .1, .02, .15), wave(D, -.045, .26)] },
  { id: 'curl', name: 'French curl', about: 'Rows of small whirls, each made with one turn of a stylus.', make: r => { const o = [...stone(r), line(0, 0, D, .3, .035, .24), line(.12, 0, -D, .3, .035, .24)]; for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) o.push(whirl(.125 + i * .25 + (j % 2 ? .0625 : -.0625), .125 + j * .25, 5.5, .085)); return o; } },
];
const api = { WIDE, MAX, drop, line, wave, whirl, move, colour, pack, VERT, FRAG, PATTERNS, rng, sprinkle };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Marble = api;
})(this);
