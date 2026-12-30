# Studio: use, test and film these projects without a screen

Everything here opens the real pages in a hidden browser. The page's clock only moves when the script moves it, and its random numbers are seeded, so the same steps give the same result, however slow the computer is.

Needs Node 22 and Edge, Chrome or Chromium (set `STAGE_BROWSER` if it isn't found). Films also need ffmpeg. There are no packages to install.

## Use a project

```
node studio/drive.js starling-hour --wait 8 --click "#hawk" --wait 3 --read "#say" --shot hawk.png
node studio/drive.js wind-chime --set "#breeze=70" --click 640,300 --wait 20 --sound chime.wav
node studio/drive.js island-atlas --wait 1 --state
```

Steps happen in the order given. `--state` prints a project's saved state, and `--state-from FILE` starts from one, so you can put a project exactly where you want it. One Snowflake is the only one without a saved state. `node studio/drive.js --help` lists every step.

Look in a project's `index.html` for the `id`s to click and set. Letter Drift also has its own command line: see [its guide](../letter-drift/AGENTS.md).

## Film a project

```
node studio/film.js starling-hour --preview --sheet     # rough and quick; look at the sheet first
node studio/film.js starling-hour                       # 1920x1080, 30 frames a second
node studio/film.js all                                 # every project
```

Files go to `studio/out`, which git ignores. Then `node studio/showcase.js` cuts the overall video from all of them, and `node studio/web.js [NAME…]` makes the smaller copies, posters and page in `videos`. A scene is a file in `studio/scenes`:

```js
module.exports = {
  page: 'starling-hour',                       // a project folder; the scene's own name if left out
  stage: { width: 1280, height: 940, scale: 1.5, seed: 5, state: null },
  music: { scale: 'Lydian', breeze: 30, seed: 2 },  // recorded from the wind chime; leave out if the page makes its own sound
  async play(s) {
    await s.look({ x: 0, y: 0, w: 1280 }, 0);  // where the camera points; 0 seconds is a cut
    s.title('Starling Hour', 'A flock at dusk.');
    await s.wait(3);
    s.say('Send in a hawk.');                  // one line, about 70 characters
    await s.click('#hawk');
    await s.wait(6);
  }
};
```

| Call | What it does |
| --- | --- |
| `s.wait(sec)` | film for a while |
| `s.skip(sec)` | let time pass without filming: a cut |
| `s.look(what, sec, room)` | move the camera to a selector, a list of them, `'all'`, or `{x, y, w}`. Doesn't wait |
| `s.chase(view)` | drift towards something that keeps moving; call it as often as you like |
| `s.move`, `s.click(target, sec)` | a selector, `{ sel, at: [0..1, 0..1] }`, or `[x, y]` |
| `s.press()`, `s.release()` | hold the button down |
| `s.drag([points], sec)` | press, move through the points, let go |
| `s.slide(sel, value, sec)` | drag a slider to a value |
| `s.choose(sel, value)`, `s.type(sel, text)`, `s.key(key, code)` | menus, text and keys |
| `s.eval(code)`, `s.state()` | reach into the page |
| `s.hide()` | put the pointer away |

The window can be taller than the picture: the camera shows a 1280 by 628 part of it, or a closer one.

## In your own script

```js
const { Stage } = require('./studio/stage.js');
const s = await Stage.open('sunroom', { width: 1280, height: 900, seed: 1 });
await s.tick(500);                              // milliseconds
console.log(await s.state(), s.errors);
await s.close();                                // always
```

`node studio/test.js` checks all of this.
