/* a simple player: fight what is next to you, pick up what you see, otherwise explore, then take the ladder */
const W = 48, KEYS = { '0,-1': 'ArrowUp', '0,1': 'ArrowDown', '-1,0': 'ArrowLeft', '1,0': 'ArrowRight' };
function think(G) {
  const p = G.p, at = (x, y) => G.map[y * W + x], free = t => t === 1 || t === 2 || t === 3, near = G.mons.find(m => Math.abs(m.x - p.x) + Math.abs(m.y - p.y) === 1); if (near) return [near.x - p.x, near.y - p.y]; if (at(p.x, p.y) === 3) return 'down';
  const from = new Map([[p.y * W + p.x, -1]]), q = [[p.x, p.y]], seen = (x, y) => G.seen[y * W + x]; let far = null, ladder = null, loot = null; for (let h = 0; h < q.length; h++) { const [x, y] = q[h], k = y * W + x; if (h) { if (!loot && G.items.some(i => i.x === x && i.y === y && !(G.inv[i.t] >= 5))) loot = k; if (!ladder && at(x, y) === 3) ladder = k; if (!far && [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([a, b]) => !seen(x + a, y + b))) far = k; } for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const n = (y + b) * W + x + a; if (from.has(n) || !seen(x + a, y + b) || !free(at(x + a, y + b)) || G.npc && G.npc.x === x + a && G.npc.y === y + b) continue; from.set(n, k); q.push([x + a, y + b]); } }
  let k = loot ?? ladder ?? far; if (k === null) return null; while (from.get(k) !== p.y * W + p.x) k = from.get(k); return [k % W - p.x, Math.floor(k / W) - p.y];
}
module.exports = { think, music: { scale: 'In scale', breeze: 20, seed: 8, volume: .5 }, stage: { width: 1280, height: 900, scale: 1.5, seed: 21 }, async play(s) {
  const cv = await s.stage.box('#cv'), follow = async G => { const z = cv.w / 21, at = (v, n, all) => v - Math.max(0, Math.min(all - n, v - (n >> 1))) + .5, x = cv.x + at(G.p.x, 21, 48) * z, y = cv.y + at(G.p.y, 15, 32) * z, w = 720; await s.chase({ x: Math.max(cv.x, Math.min(cv.x + cv.w - w, x - w / 2)), y: y - w / 4.08, w }); };
  const go = async (sec, pace) => { const end = s.t + sec; while (s.t < end) { const G = await s.state(), m = think(G); if (G.over || !m) break; if (G.p.hp < 9 && G.inv.tonic) await s.key('2', 'Digit2'); else if (G.p.oil < 60 && G.inv.oil) await s.key('1', 'Digit1'); else await s.key(m === 'down' ? '>' : KEYS[m.join()], m === 'down' ? 'Period' : KEYS[m.join()]); const q = await s.state(); await follow(q); await s.wait(pace); } };
  await s.look({ x: 0, y: 0, w: 1280 }, 0); s.title('Lanternfall', 'Eight floors down, and the lamp is burning.'); await s.wait(2.4); await follow(await s.state()); await s.wait(1);
  s.say('Every step burns oil. When the oil is gone, so is the light.'); await go(11, .2);
  s.say('Things live down here. Fight them, or keep out of their way.'); await go(12, .16);
  s.say('Find the ladder on each floor. The Heartstone is at the bottom.'); await go(12, .13); await s.wait(1);
} };
