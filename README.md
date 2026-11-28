# Gobble Run — A Turkey's Great Escape

A zero-dependency, offline canvas 2D runner game. A turkey escapes the
Thanksgiving dinner: run the farmyard, the barn and the kitchen, reach the
forest at 1400m and live.

## Play

Open `game/index.html` in a desktop browser. No build step, no network,
no external assets — all art is hand-drawn on canvas, all sound is
synthesised with WebAudio.

- **Space / Up** — jump
- **Down** — slide under (hold to keep sliding)
- **Left / Right** — shuffle
- **P** — pause, **M** — mute
- On-screen buttons also start / restart the run.

Eat corn for points, slide through haystacks to hide from the farmer,
dodge fences, foxes, ovens and falling carving knives. Three lives; the
farmer's chase meter fills on every hit — at 100 you are caught.

Score = distance + corn x10 + near-miss x5 + stage bonus x100.
Best score is saved in localStorage.

## Files

- `game/` — the game (single-page HTML + ES modules under `game/src/`)
- `screenshots/` — 4 shots (title / farm / kitchen / caught), 1280x720
- `main.ts` — make.fun dossier entry (builds the submission dossier)
- `test-world.mjs` — headless smoke tests for the game world
- `verify-browser.mjs` — browser playtest script (Chrome CDP)

## License

MIT
