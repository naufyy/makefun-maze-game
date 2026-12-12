# makefun-maze-game

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/naufyy/makefun-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/naufyy/makefun-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Lantern Maze — a 2D top-down maze game. You carry a lantern through three dark floors; the map fills in only where your light has been. Find the glowing EXIT gate on each floor. Brass keys open locked doors, oil flasks feed your lantern, and spike traps in dead ends cost +5 seconds. Timed runs with move counts, keyboard (WASD/arrows) and click-to-move, synthesized WebAudio sounds, no network requests.

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 in a desktop browser. `?seed=`, `?level=` and `?shot=` URL parameters pick a deterministic maze, floor and staged scene.

---

<sub>Entered on [make.fun](https://make.fun/?ref=naufyy&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
