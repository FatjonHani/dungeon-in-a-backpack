# Dungeon in a Backpack

[![build](https://github.com/FatjonHani/dungeon-in-a-backpack/actions/workflows/build.yml/badge.svg?event=push)](https://github.com/FatjonHani/dungeon-in-a-backpack/actions/workflows/build.yml?query=event%3Apush)
[![publish](https://github.com/FatjonHani/dungeon-in-a-backpack/actions/workflows/publish.yml/badge.svg)](https://github.com/FatjonHani/dungeon-in-a-backpack/actions/workflows/publish.yml)
[![spellcheck](https://github.com/FatjonHani/dungeon-in-a-backpack/actions/workflows/spellcheck.yml/badge.svg)](https://github.com/FatjonHani/dungeon-in-a-backpack/actions/workflows/spellcheck.yml)

A pixel art dungeon crawler where your backpack decides how strong you are. Every item has the shape of a Tetris block, so you have to puzzle your loot into the bag. Fights run automatically: weapons, armor, potions and gems in your backpack do the work.

**Play it:** <https://fatjonhani.github.io/dungeon-in-a-backpack/>
**Latest metrics:** <https://fatjonhani.github.io/dungeon-in-a-backpack/metrics/report.md>

The game started as the [Tetris game](https://github.com/ViktorHofer/typescript-tetris-game) from the USTP CI/CD course and is rebuilt step by step, mostly by AI agents that work on it every day. See [DEVLOG.md](DEVLOG.md) for what changed and [AGENTS.md](AGENTS.md) for how the agents work.

## How to play

| Action | Keys |
| --- | --- |
| Move | WASD or arrow keys |
| Open chest, rest at checkpoint, take stairs | E |
| Backpack | Tab or I |
| Map | M |
| Rotate item while dragging | R or right click |
| Drink a potion | Right click it in the backpack |
| Speed up a fight | Hold Space |

- Large items snap to whole backpack cells. Small items like gems and arrows only need a quarter of a cell, so four of them fit into one cell.
- A gem that touches a weapon gives it an element: ruby burns, sapphire slows, emerald poisons, topaz adds critical hits.
- Weapons and armor come in iron, silver, gold and diamond.
- Checkpoints save the game, heal you and have a chest with unlimited storage.
- Beat the boss to open the stairs and grow your backpack.

## Build and test locally

You need [Node.js](https://nodejs.org/) 22 or newer.

```sh
git clone https://github.com/FatjonHani/dungeon-in-a-backpack.git
cd dungeon-in-a-backpack
npm ci
npm run dev        # play locally
npm test           # unit tests
npm run build      # production build in dist/
npm run metrics    # balance, dungeon and bundle report in metrics-out/
```

## Project structure

| Folder | Content |
| --- | --- |
| `src/logic` | Game rules without graphics: backpack grid, items, combat, dungeon generation, loot. Fully unit tested. |
| `src/render` | Sprites, lighting and particles |
| `src/game` | Game loop, scenes and input |
| `scripts/metrics.ts` | Measures the game so agents can see if a change made it better |
| `public/assets/0x72` | Pixel art |

## Credits

Pixel art: [16x16 DungeonTileset II](https://0x72.itch.io/dungeontileset-ii) by 0x72, released under CC0. Font: Press Start 2P by CodeMan38 (SIL Open Font License).
