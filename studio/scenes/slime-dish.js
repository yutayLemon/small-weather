module.exports = { music: { scale: 'In scale', breeze: 30, seed: 4 }, stage: { width: 1440, height: 900, scale: 1.4 }, async play(s) {
  const all = { x: 0, y: 128, w: 1440 }; await s.look(all, 0); s.title('Slime Mold Dish', 'Thirty thousand cells, one simple rule.'); await s.click('#bReset', 1.2); await s.wait(1.8);
  s.say('Each cell turns towards the strongest smell. That’s the whole rule.'); await s.look({ x: 60, y: 170, w: 960 }, 3); await s.wait(7);
  s.say('Tubes that join two oat flakes last. The others fade away.'); await s.look({ x: 0, y: 128, w: 1440 }, 3); await s.wait(8);
  s.say('Change the rule a little, and they build something else.'); await s.click('#presets [data-p=Coral]', .8); await s.click('#bReset', .5); await s.wait(5.5); await s.click('#presets [data-p=Tendrils]', .8); await s.click('#bReset', .5); await s.wait(6.5);
} };
