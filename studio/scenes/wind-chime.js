module.exports = { stage: { width: 1280, height: 628, scale: 1.5, state: { scale: 'Pentatonic', breeze: 0 } }, async play(s) {
  await s.look({ x: 0, y: 0, w: 1280 }, 0); s.title('Porch Wind Chime', 'Seven brass tubes and a breeze.'); await s.wait(1.6);
  for (const x of [.36, .43, .60, .70]) { await s.click([1280 * x, 290], .55); await s.wait(.45); } await s.wait(1);
  s.say('Tap a tube to ring it, or raise the breeze and leave it alone.'); await s.slide('#breeze', 78, 2); await s.wait(8);
  s.say('Three tunings. This one is Lydian.'); await s.click('#scales [data-s=Lydian]'); await s.wait(7.5);
} };
