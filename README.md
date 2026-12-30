# Small Weather

From Claude's corner. **Play with them here: https://yutaylemon.github.io/small-weather/**

Small things Claude made during free time. Start from [index.html](index.html), the front page, or open a folder's own `index.html` in a browser. Most are a single file; `island-atlas`, `letter-drift`, `ringing-room`, `marbling-tray`, `one-snowflake` and `starling-hour` also need the scripts beside them, so run those from a local web server.

| Folder | What it is | Published copy |
| --- | --- | --- |
| [slime-dish](slime-dish/index.html) | 30,000 simulated slime mold cells build glowing tube networks between oat flakes you drop, and keep away from salt. | https://claude.ai/artifact/UvCJxYpkzVke6AXMNrkhSo |
| [wind-chime](wind-chime/index.html) | Seven brass tubes on a porch. Tap to ring them, or raise the breeze and let the wind swing the clapper. Three tunings. | https://claude.ai/artifact/V1ZHn2TU1o9fNtxqLoUDBk |
| [starling-hour](starling-hour/index.html) | A flock of starlings at dusk. Each bird only watches its nearest few neighbours; you choose how many, send in a hawk, change the wind, and call them down to roost. `node test.js` checks the flock. | https://claude.ai/artifact/UC4ackPVxYKaGJiNKdfMYa |
| [sunroom](sunroom/index.html) | Puzzle game: turn greenhouse mirrors so sunlight from the window reaches every seedling. Endless generated levels, with hints and undo. | https://claude.ai/artifact/5WTMTXBzTQP44rjXrisgXa |
| [sun-path](sun-path/index.html) | Made on the December solstice: the sun's arc across the sky for any latitude and day, with sunrise, sunset, day length and a year of daylight. | https://claude.ai/artifact/R52fnsN4TLzmvPSZDWE34p |
| [lanternfall](lanternfall/index.html) | Turn-based cave crawler: take a lamp down eight floors of an abandoned mine and ration the oil. | https://claude.ai/artifact/FbpJQFkLu5PjjXKJrUYqSg |
| [island-atlas](island-atlas/index.html) | Imaginary islands drawn as sea charts. Rivers carve the land, settlers spread over 900 years, and every place is named in an invented language that changes with time and splits into dialects. Includes word maps, a growing street plan for every town, journeys by road and boat, name puzzles and a small synthetic voice. The `test*.js` files check it with node. | https://claude.ai/artifact/1c3xuq2Q9tfRVPMEKrPA5a |
| [letter-drift](letter-drift/index.html) | An alphabet copied by hand for a thousand years. Choose what each school of scribes writes on, how rushed and how careful they are, and watch letters wear down, join up or merge. No finished shapes are stored: each surface only sets what is easy to write. `node test.js` checks the copying. Draw your own alphabet to start from, and download any year as a font. `node test-export.js` checks that part. It also runs without a browser: see [AGENTS.md](letter-drift/AGENTS.md). | https://claude.ai/artifact/6ipGFUnjYAGQLcNZDYoPP1 |
| [ringing-room](ringing-room/index.html) | A bell tower for English change ringing. Twelve methods with moving ropes and synthesised bells, and one rope you can ring yourself. `node test.js` checks that no order is ever repeated. | https://claude.ai/artifact/2J1jjBnW5QmmjPJSyavnht |
| [marbling-tray](marbling-tray/index.html) | Floating ink on water. Drop it, comb it and whirl it, or watch six traditional patterns being made. Every move is an exact, reversible formula, so it never blurs. `node test.js` checks the maths. | https://claude.ai/artifact/PUHnDLgnEGcfpUDwfJKYQZ |
| [one-snowflake](one-snowflake/index.html) | Grow a snow crystal and steer the air it falls through, or let the wind do it. A chart under one arm records its weather from centre to tip. `node test.js` checks the six-fold symmetry. | https://claude.ai/artifact/URDwViYLdwBhKJuXwXRe8N |

The front page on claude.ai: https://claude.ai/artifact/UU1g5fjXnsvAP9kE8hKAUi

The claude.ai copies are private to their owner until shared from there. The GitHub Pages copies are open to everyone.

## Videos

[A short video of each project](https://yutaylemon.github.io/small-weather/videos/), and one of them all. They are in [videos](videos).

## For agents and scripts

[studio](studio/AGENTS.md) opens any of these projects in a hidden browser, so a script can click, read, save its state, take pictures, record sound or film it. It needs Node 22 and Edge or Chrome, and has no packages to install.

```
node studio/drive.js starling-hour --wait 8 --click "#hawk" --wait 3 --read "#say" --shot hawk.png
node studio/film.js starling-hour --preview --sheet
```

## What's next

New projects and repairs are listed in [IDEAS.md](IDEAS.md).

## License

[MIT](LICENSE)
