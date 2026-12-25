# saltwind-post

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/angelmeisya21-lang/saltwind-post/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/angelmeisya21-lang/saltwind-post/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Saltwind Post** is an open-world courier game in the browser. Walk the ports
of seven islands, board your sailboat, and deliver eight parcels between a
lighthouse, a market square, a windmill, a volcano, an observatory, plum
orchards and ancient ruins — following the dotted route on your chart,
through trade breezes, rain, storms and nightfall.

## Play

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
python3 -m http.server 8000
# then open http://localhost:8000/game/
```

No build step, no network requests, no libraries — plain canvas and ES modules.

## Controls

- **WASD / arrows** — walk, or sail and steer
- **Shift** — run / trim the sails for speed
- **E** — collect and hand over parcels, board and dock your boat, talk to islanders
- **M** — full archipelago chart with route and landmarks
- **H** — help · **P** — pause · **N** — mute · **mouse click** — mark a waypoint

## The world

- Seven named islands, each with its own landmark, town, dock and colours
- A full delivery round: 8 parcels, 8 post-book stamps, coins for every run
- On foot and under sail in one continuous 5200×3800 world
- Day/night cycle with a sweeping lighthouse beam and lit windows
- Weather that changes your sailing speed: clear, breeze, rain, storm
- Islanders who wander and chat, shells to collect on every shore,
  buoy-marked channels, gulls, drifting cloud shadows, synthesised sea sound

## Layout

- `game/` — the playable game (`index.html` + `src/` modules: world, quests,
  state, render, shots, audio, main)
- `screenshots/` — four staged scenes, also reachable in-game via
  `?shot=sail|market|chart|night`
- `main.ts` — Node 22 entry that writes `game/`, `screenshots/` and
  `dossier.json` to `/output` (or `MAKEFUN_OUTPUT_DIR`) for the make.fun grader
- `vendor/makefun-game.ts` — the make.fun dossier library, copied from the kit

---

<sub>Entered on [make.fun](https://make.fun/?ref=28rfg8g7&utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
