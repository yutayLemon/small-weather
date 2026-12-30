# Letter Drift for agents

`cli.js` runs the same engine as the page, with no browser and no packages. It needs Node 18 or later.

```
node letter-drift/cli.js --on paper --seed 7 --year 600 --out drift.ttf --out words.png --text "Hello there"
```

It prints a JSON summary: how many letters are still distinct, how many a reader from year 0 would know, what merged, and the files written. The same options always give the same result. `node cli.js --help` lists every option.

## Design an alphabet

Write a JSON file and pass it with `--from my.json`, or pipe it in with `--from -`.

```json
{
  "letters": {
    "A": ["M0 1 L.4 0 L.8 1", "M.15 .65 L.65 .65"],
    "O": ["M.4 0 C-.1 0 -.1 1 .4 1 C.9 1 .9 0 .4 0"],
    "7": [[[0, 0], [0.6, 0], [0.2, 1]]]
  }
}
```

- Each key is one character. Capitals and small letters share one shape, so use either. 2 to 80 characters.
- Each value is a list of pen strokes, in writing order. **A stroke is a line the pen follows, not a filled outline.** The pen's thickness comes from the surface.
- A stroke is an SVG path (`M L H V Q C Z`, either case) or a list of `[x, y]` points.
- `y` runs down: 0 is the top line, 1 is the foot line. Tails may reach 1.3 and tall parts -0.3. Letters are usually 0.4 to 0.9 wide. The left edge doesn't matter.
- One to four strokes per letter works best. Direction and order count: fewer lifts and less backtracking survive longer.
- J, U and W are written with I, V and VV if you leave them out. Fonts also get `. , - ’ ! ? :`.

## Look, then change it

1. Check the design itself: `--year 0 --out start.png`.
2. See all ten centuries at once: `--chart chart.png`.
3. Letters that start out alike merge first. `--events` says which and when.
4. Pick the year you like and export it: `--year 400 --out font.ttf`.

A `.json` export can go back in through `--from`, so one history can begin where another stopped.

## As a module

```js
const E = require('./letter-drift/script.js'), F = require('./letter-drift/font.js');
const school = E.run({ id: 1, from: 0, sets: [{ year: 0, on: 'stone', hurry: 0.5, care: 0.4 }] }, E.custom(spec), 7);
const bytes = F.font(school.frames[60], 'stone', { name: 'Year 600' }); // Uint8Array; frames are ten years apart
```
