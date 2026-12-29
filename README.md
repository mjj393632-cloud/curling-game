# Lantern & Granite

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/mjj393632-cloud/curling-game/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/mjj393632-cloud/curling-game/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete curling game under the lanterns: you skip Ember Red against Frost
Blue's simulation-driven skip on a lantern-lit outdoor rink at dusk, four ends
of six stones each, with the hammer, guards, draws, take-outs, sweeping, and
proper end scoring. Everything is procedural — canvas art and WebAudio sound,
no assets, no library, no network — and it plays offline in a desktop browser
from static files. Built for the make.fun "best curling game" bounty.

## How to play

Serve the game folder and open it in a desktop browser:

```sh
node serve.ts          # then open the printed address
```

- **Aim** with the mouse (or ↑ / ↓). The dotted arc is the predicted line at
  draw weight, curl included, with an ✕ where the stone would first touch
  another.
- **Weight**: hold the mouse button or SPACE — the meter fills through Hog,
  Guard, Draw, Hack, Take-out, and Peel — and release to deliver. The call
  you hear matches the shot you played.
- **Turn**: A / D puts turn on the stone. It bends late, harder as it slows.
- **Sweep**: hold SPACE or the mouse while your stone runs. Sweeping makes it
  travel farther and curl less, and leaves a polished brush trail on the ice.
- **Rules**: a stone that never crosses the hog line is removed; stones
  through the back or sides are out. Only the team closest to the button
  scores, one point per counting stone. The hammer (last stone) passes to
  the team that did not score; a blank end keeps it. Tied after four ends?
  An extra end decides it.
- **Keys**: M sound, H help, R restart. Pick Frost Blue's skip level —
  Club night, League, or Champion — on the title screen.

Frost Blue does not follow a script: she lists the shots a skip would call,
simulates each with the real physics, and plays the best one with a little
human error. Difficulty is only the size of that error.

## Layout

- `game/` — the playable game: `index.html`, `style.css`, and ES modules
  under `game/src/` split by job (physics, scoring, AI opponent, match flow,
  sheet/stone rendering, HUD, input, audio, screenshot scenes).
- `main.ts` — hands the entry in: copies `game/`, decodes the base64
  screenshot twins in `screenshots/` into JPEGs, and writes `dossier.json`
  via `vendor/makefun-game.ts`. Run it with `MAKEFUN_OUTPUT_DIR=out node main.ts`.
- `serve.ts` — a tiny local static server for `game/`.
- `shots.json` — the deterministic screenshot scenes (`?shot=cover|aim|sweep|score`).

## License

MIT — see `LICENSE`.
