module.exports = { music: { scale: 'Pentatonic', breeze: 30, seed: 13 }, stage: { width: 1360, height: 900, scale: 1.5, state: { seed: 7 } }, async play(s) {
  const top = { x: 0, y: 0, w: 1360 };
  await s.skip(.3); await s.eval('setYear(0)'); await s.look(top, 0); s.title('Island Atlas', 'Invented islands with 900 years of history.'); await s.wait(2.6);
  s.say('Rivers carve the land. Settlers arrive, spread out and name what they see.'); await s.look(['#chart', '#year'], 1.6, 8); await s.slide('#year', 900, 15); await s.wait(1.2);
  s.say('Every name means something true about its place.'); await s.look({ x: 740, y: 150, w: 620 }, 2); await s.wait(5);
  s.say('Their language drifts apart. This is how each town says one word.'); await s.look(top, 1); await s.click('#modes [data-m=words]', 1); await s.look('#chart', 1.4, 60); await s.wait(5);
  s.say('Every town has a street plan, and it grows too.'); await s.look(top, 1); await s.click('#modes [data-m=plan]', 1); await s.eval('setYear(100)'); await s.look(['#chart', '#year'], 1.4, 8); await s.slide('#year', 900, 9); await s.wait(1.5);
} };
