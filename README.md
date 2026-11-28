# Rimfall — the world ends at the edges

[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/WuYuanJie-211/rimfall/rank.svg)](https://make.fun/bounty/make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/WuYuanJie-211/rimfall/reward.svg)](https://make.fun/bounty/make-minecraft-01)

![Rimfall: the cracked east rim of Anchor Isle dropping into the void](screenshots/01-cover.jpg)

A browser voxel sandbox with a twist: you are born on a floating island whose
edges crumble away — glowing cracks, shaking blocks, then the edge falls into
the void. Mine blocks, bridge to other islands, collect 4 shards and restore
the broken portal on the home island to win. Fall into the void and you are
reborn back home, shards kept.

Built for the [make.fun "Make Minecraft (with a twist!)" bounty](https://make.fun/bounty/make-minecraft-01),
with Freebuff only.

## How it plays

- WASD to move, SPACE to jump, LMB to mine, RMB to place blocks; bridge across the void to reach other islands.
- Each island holds one glowing shard; collect all 4 to repair the portal on Anchor Isle.
- Island edges crumble in stages (crack → shake → fall) — grab blocks before they go.
- Slot 4 is tuffdust: right-click a cracking rim block to hold it for 20 seconds.
- Fall into the void and you respawn on the home island, shards kept; the run's time and stats show when the portal wakes.

| Bridge across the void | Frozen rim under tuffdust |
| --- | --- |
| ![A greystone bridge leaving the island](screenshots/02-bridge.jpg) | ![Tuffdust holding three rim blocks](screenshots/03-frost.jpg) |

![The restored portal on Anchor Isle](screenshots/04-portal.jpg)

## Run it

The game is the static folder `game/`; it opens directly in desktop Chrome
(classic scripts, vendored three.js, no network, no build step needed).

```sh
node main.ts                # hand in: copies game/ + screenshots/, writes dossier.json
npm install && npm run dev  # optional local dev server (Vite, rooted at game/)
npm run build               # optional: playable copy of game/ in dist/
```

`main.ts` uses only the Node standard library and the unchanged
`vendor/makefun-game.ts`, and applies the bounty's gate caps (4 screenshots at
most, each under 256 KiB; at most 993 files and 48 MiB under `game/`).

## Layout

```
main.ts               entry program (copy + dossier)
vendor/makefun-game.ts make.fun's unmodified hand-in library
game/                 the playable game
  index.html          page, HUD and title/win screens
  src/                blocks, atlas, world, mesher, isles, player, crumble, portal, hud, shots
  vendor/three.min.js vendored renderer
screenshots/          3 or 4 real renders; 01-cover.jpg is the cover
```

LICENSE: MIT.
