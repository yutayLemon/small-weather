/* works out a level by asking for hints until it is solved, then puts it back and plays it */
const plan = `(()=>{const out=[];for(let i=0;i<60;i++){document.querySelector('#hint').click();const m=document.querySelector('.mir.hint');if(!m)break;out.push([m.dataset.x,m.dataset.y]);m.dispatchEvent(new MouseEvent('click',{bubbles:true}))}document.querySelector('#restart').click();return out})()`;
module.exports = { music: { scale: 'Pentatonic', breeze: 40, seed: 5 }, stage: { width: 1700, height: 1060, scale: 1.2, state: { L: 2 } }, async play(s) {
  const solve = async (pace, stop = 0) => { const l = await s.eval(plan); for (const [i, [x, y]] of l.entries()) { if (stop && i >= stop) break; await s.click(`.mir[data-x="${x}"][data-y="${y}"]`, pace); await s.wait(pace * .7); } };
  await s.look({ x: 0, y: 20, w: 1700 }, 0); s.title('Sunroom', 'A greenhouse, some mirrors, one beam of sun.'); await s.wait(2.4); await s.look('#sv', 1.6, 10);
  s.say('Turn the mirrors so the sunlight reaches every seedling.'); await s.wait(1.4); await solve(.8); await s.wait(3);
  s.say('Levels are made as you go, so they never run out.'); await s.click('#next2', .7); await s.wait(.8); await s.look('#sv', .8, 10); await solve(.55); await s.wait(2.4);
  s.say('They get harder.'); await s.eval(`(()=>{for(let i=0;i<40;i++){document.querySelector('#next2').click();if(+document.querySelector('#sLevel').textContent>=10)break;${plan.replace("document.querySelector('#restart').click();", '')}}})()`); await s.look('#sv', 0, 10); await s.wait(.8); await solve(.42); await s.wait(3);
} };
