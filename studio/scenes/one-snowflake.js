module.exports = { music: { scale: 'Lydian', breeze: 26, seed: 6 }, stage: { width: 1280, height: 860, scale: 1.5 }, async play(s) {
  const all = { x: 20, y: 106, w: 1240 }; const b = await s.stage.box('#cv'), close = { x: b.x + b.w / 2 - 310, y: b.y + b.h / 2 - 152, w: 620 }; await s.look(all, 0); await s.eval(`$('wind').checked=false;$('humid').value=12;$('feed').value=15;$('new').click()`); s.title('One Snowflake', 'Grow a crystal by changing the air around it.'); await s.wait(2.6);
  s.say('It starts as a tiny hexagon. With fine edges, it grows thin needles.'); await s.look(close, 2); await s.wait(2.6);
  s.say('Make the edges broad, and the arms fill out.'); await s.look(all, 1); await s.slide('#feed', 88, .9); await s.wait(3.2); await s.slide('#feed', 22, .8); await s.wait(3.4);
  s.say('Or let the wind steer, and see what falls.'); await s.click('#wind', .7); await s.wait(.3); await s.click('#new', .6); await s.look(close, 1.4); await s.wait(5); await s.look(all, 2.4); await s.wait(4);
  s.say('All six arms match, because they all met the same weather.'); await s.skip(9); await s.wait(5.5);
} };
