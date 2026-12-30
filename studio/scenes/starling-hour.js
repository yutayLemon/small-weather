module.exports = { music: { scale: 'In scale', breeze: 24, seed: 9 }, stage: { width: 1280, height: 940, scale: 1.5, seed: 5 }, async play(s) {
  await s.skip(6); await s.look({ x: 0, y: 0, w: 1280 }, 0); s.title('Starling Hour', 'A flock at dusk.'); await s.wait(3.5);
  s.say('Nobody leads. Each bird only watches its nearest seven neighbours.'); await s.wait(7);
  s.say('Send in a hawk, and fear crosses the flock as a dark wave.'); await s.look({ x: 0, y: 200, w: 1280 }, .9); await s.click('#hawk', 1); await s.wait(.3); await s.look({ x: 0, y: 0, w: 1280 }, 1.2); await s.hide(); await s.wait(9);
  s.say('Watch only two, in a strong wind, and the flock comes apart.'); await s.look({ x: 0, y: 312, w: 1280 }, 1); await s.wait(.6); await s.slide('#k', 2, 1.1); await s.slide('#wind', 5.5, .9); await s.look({ x: 0, y: 0, w: 1280 }, 1.2); await s.hide(); await s.skip(16); await s.wait(5.5);
  s.say('When the light goes, they come down to roost.'); await s.eval(`$('k').value=7;$('k').oninput({target:$('k')});$('wind').value=3;$('wind').oninput({target:$('wind')});light=.7;$('roost').click()`); await s.skip(7); await s.wait(9);
} };
