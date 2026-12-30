module.exports = { music: { scale: 'Pentatonic', breeze: 28, seed: 11 }, stage: { width: 1280, height: 1000, scale: 1.5 }, async play(s) {
  const v = { x: 0, y: 130, w: 1280 }; await s.look(v, 0); s.title('The Shortest Day', 'The sun’s path for any place and date.'); await s.wait(2.2);
  s.say('Watch a December day pass over London. It lasts under eight hours.'); await s.eval(`document.querySelector('#hr').value=6;document.querySelector('#hr').dispatchEvent(new Event('input',{bubbles:true}))`); await s.click('#pDay', .8); await s.wait(7);
  s.say('Now run a whole year. The arc climbs to midsummer and sinks back.'); await s.click('#pDay', .3); await s.eval(`document.querySelector('#hr').value=12;document.querySelector('#hr').dispatchEvent(new Event('input',{bubbles:true}))`); await s.click('#pYear', .6); await s.wait(12); await s.click('#pYear', .3);
  s.say('In Tromsø the December sun never rises. In Ushuaia it’s midsummer.'); await s.look({ x: 0, y: 40, w: 1280 }, .8); await s.slide('#day', 355, .1); await s.click('#places button:nth-child(1)', .8); await s.wait(3.2); await s.click('#places button:nth-child(7)', .8); await s.wait(3.6);
} };
