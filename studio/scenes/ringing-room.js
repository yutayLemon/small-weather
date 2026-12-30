module.exports = { stage: { width: 1280, height: 900, scale: 1.5 }, async play(s) {
  const all = { x: 0, y: 0, w: 1280 }, h = await s.stage.box('.hall'), hall = { x: h.x - 14, y: h.y - 14, w: h.w + 28 }; await s.eval(`$('pace').value='0.2';$('pace').onchange({target:$('pace')})`); await s.look(all, 0); s.title('Ringing Room', 'Church bells, rung the English way.'); await s.wait(2);
  s.say('Every row is a new order, and no order is ever repeated.'); await s.look(hall, 1.2); await s.wait(.8); await s.click('#play', .8); await s.wait(13);
  s.say('Each ringer learns one line by heart. Follow any bell to see its path.'); await s.look({ ...hall, y: h.y + 90 }, 1); await s.click('#bells [data-b="5"]', 1); await s.look({ x: h.x + h.w * .5, y: h.y + 20, w: h.w * .54 }, 2); await s.wait(8);
  s.say('Eight bells have 40,320 orders. Ringing them all takes about 18 hours.'); await s.look(all, 1); await s.wait(.6); const id = await s.eval(`[...document.querySelectorAll('#method option')].find(o=>/8 bells/.test(o.textContent)).value`); await s.choose('#method', id); await s.look(hall, 1.2); await s.click('#play', 1); await s.wait(10);
} };
