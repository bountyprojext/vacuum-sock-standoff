# Wordless Standoff: Robot Vacuum vs. One Stubborn Sock

[![make.fun bounty](https://make.fun/badge/u-luna-dev-wordless-standoff-robot-vacuum-vs-one-3859e46a.svg)](https://make.fun/bounty/u-luna-dev-wordless-standoff-robot-vacuum-vs-one-3859e46a)
[![rank](https://make.fun/badge/u-luna-dev-wordless-standoff-robot-vacuum-vs-one-3859e46a/bountyprojext/vacuum-sock-standoff/rank.svg)](https://make.fun/bounty/u-luna-dev-wordless-standoff-robot-vacuum-vs-one-3859e46a)
[![reward](https://make.fun/badge/u-luna-dev-wordless-standoff-robot-vacuum-vs-one-3859e46a/bountyprojext/vacuum-sock-standoff/reward.svg)](https://make.fun/bounty/u-luna-dev-wordless-standoff-robot-vacuum-vs-one-3859e46a)

A single wordless image: high noon on the living-room rug. A round robot
vacuum — sheriff star on its lid, lidar turret tipped low like a hat,
side brush fanned like fingers over a holster — faces down one stubborn
sock in a bandana, toe planted, sweat flying, refusing to be eaten.
Between them, a dust bunny tumbleweeds across the carpet street while
two crows watch from the lamp and the bookshelf. The clock says noon.
Nobody blinks. There is no text anywhere in the picture.

Everything is drawn from scratch in code: `main.ts` contains a tiny
rasterizer (discs, polygons, strokes) and a hand-rolled PNG encoder
using only `node:zlib`. No assets, no network.

## Run

```sh
node main.ts
```

Writes `/output/entry.png` (1024×1024 PNG, under 1 MiB).
Set `OUTPUT_PATH` to write somewhere else for a local preview.

Bounty: https://make.fun/bounty/u-luna-dev-wordless-standoff-robot-vacuum-vs-one-3859e46a
