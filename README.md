# GARUDA KICKOFF: Nusantara Cup — 3D 7v7 football, Momentum Wave, Penalty Duel, 8-club cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/eggyjroot/makefun-soccer-garuda-kickoff/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/eggyjroot/makefun-soccer-garuda-kickoff/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete, original, offline **3D soccer game** built with Three.js in eleven
named source modules. Play a full 7v7 match under floodlights — pass, through
balls, charged curving shots with trajectory dots, slide tackles, free kicks
with a three-man wall, offside calls, cards, slow-motion goal replays and
full-time statistics — then lift the **Nusantara Cup** through an 8-club
knockout, or settle it in the dual-role **Penalty Duel** where you shoot AND
keep goal. Fill the **Momentum Wave** and your next strike flies golden.
All names, clubs, kits, sounds and visuals are original.

## Play

Open `game/index.html` in a desktop browser (Chrome recommended), or serve it:

```sh
node serve.ts            # http://localhost:8080
# hand-in build:
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

No network requests and no external assets: the stadium, players, crowd,
confetti and every sound (whistle, kicks, crowd roar) are generated in code.
Three.js is vendored at `game/vendor/three.min.js`.

## Modes

- **Quick Match** — two halves (60/90/120 s), half-time, full-time stats:
  shots, on target, possession %, passes, tackles, saves, scorers.
- **Nusantara Cup** — 8 original clubs, quarter-final → semi-final → final;
  opponents press harder, run faster and their keepers react quicker each
  round. A drawn cup tie goes to a Penalty Duel decider.
- **Penalty Duel** — best of 5 plus sudden death, dual-role: drag to aim
  (drag length = power, drag curve = bend), then tap a goal zone to dive as
  keeper. HUD tracks GOALS · SHOTS · SAVES · STREAK.

## Controls

| Input | Action |
|---|---|
| `W A S D` / Arrow keys | Move |
| `Shift` | Sprint (drains stamina) |
| `J` | Pass (best lane) |
| `K` | Through ball (offside-checked) |
| Hold `L` | Charge shot — power gauge, trajectory dots, curve from steering; release to strike |
| `U` | Lob / cross |
| `Space` | Slide tackle / press |
| `Q` | Switch player |
| Mouse drag | Penalty Duel aim + power + curve |
| Mouse click | Keeper dive zone (Penalty Duel) |
| Touch | Virtual joystick + PASS / THROUGH / SHOOT / TACKLE buttons |

## Features (all visible in the screenshots)

- **Broadcast 3D**: ACES tone mapping, soft shadows, floodlit dusk stadium,
  striped procedural pitch with painted lines, netted goals, tiered stands
  with a 4,200-strong instanced crowd that waves on goals, advertising
  boards, corner flags, rain/day/dusk weather.
- **Articulated players**: run cycles, kicks, slide tackles, keeper dives,
  shirt numbers, name tags, stamina bars, gold ring on the controlled man.
- **Real match rules subset**: two halves and a clock, kickoff/throw-in/
  corner/goal-kick restarts, fouls with yellow/red cards, free kicks with a
  three-man wall, penalties in the box, offside on through balls, posts and
  bar physics, Magnus-curve shots.
- **Signature Momentum Wave**: possession, shots and tackles swing the bar;
  at full momentum the next shot gets a golden trail and extra power.
- **Goal theatre**: crowd explosion, confetti, banner, then a 0.25×
  slow-motion replay from a low side camera.
- **Depth on screen**: minimap radar, live stats panel, commentary line,
  offside line, pass-lane indicator, cup bracket with results.
- **Synthesized audio**: WebAudio whistle, kicks, tackles, saves and goal
  roar — no audio files.

## Source layout

`game/src/01-config.js` (pitch, kits, formations, cup clubs, difficulty) ·
`02-audio.js` (synth) · `03-world.js` (stadium, pitch, crowd) ·
`04-players.js` (models, animation) · `05-ball.js` (physics, spin, trail) ·
`06-ai.js` (positioning, pressing, keeper) · `07-input.js` (controls) ·
`08-match.js` (clock, rules, cup, duel, replay) · `09-hud.js` (broadcast
HUD) · `10-render.js` (renderer, cameras, effects) · `11-shots.js`
(deterministic screenshot staging).

Screenshot staging: `?shot=kickoff|attack|penalty|cup&seed=1`.
Automated playthrough check: `?test=1` (sets `window.__GK_TEST`).

MIT licensed. Built for the make.fun bounty `best-soccer-game-20261207-1600`.
