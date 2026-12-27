# Dungeon in a Backpack

[![build](https://github.com/FatjonHani/dungeon-in-a-backpack/actions/workflows/build.yml/badge.svg?event=push)](https://github.com/FatjonHani/dungeon-in-a-backpack/actions/workflows/build.yml?query=event%3Apush)
[![publish](https://github.com/FatjonHani/dungeon-in-a-backpack/actions/workflows/publish.yml/badge.svg)](https://github.com/FatjonHani/dungeon-in-a-backpack/actions/workflows/publish.yml)
[![spellcheck](https://github.com/FatjonHani/dungeon-in-a-backpack/actions/workflows/spellcheck.yml/badge.svg)](https://github.com/FatjonHani/dungeon-in-a-backpack/actions/workflows/spellcheck.yml)

A pixel art action dungeon crawler where your backpack decides how strong you are. Every item has the shape of a Tetris block, so you have to puzzle your loot into the bag. Put up to five weapons, shields and potions on your hotbar and switch between them in the fight.

**Play it:** <https://fatjonhani.github.io/dungeon-in-a-backpack/> (also on a phone in landscape, with a touch stick and buttons)
**Latest metrics:** <https://fatjonhani.github.io/dungeon-in-a-backpack/metrics/report.md>

The game started as the [Tetris game](https://github.com/ViktorHofer/typescript-tetris-game) from the USTP CI/CD course and is rebuilt step by step, mostly by AI agents that work on it every day. See [DEVLOG.md](DEVLOG.md) for what changed and [AGENTS.md](AGENTS.md) for how the agents work.

## How to play

| Action | Keys |
| --- | --- |
| Move | WASD or arrow keys |
| Aim | Mouse |
| Choose the item in your hand | 1 to 5 or mouse wheel |
| Use it (attack, shoot, cast, drink) | Left click |
| Block with a shield in your hand | Hold left click |
| Dodge roll | Space |
| Backpack | E, Tab or I |
| Put an item on the hotbar | Point at it in the backpack and press 1 to 5, or drag it onto a slot |
| Open chest, pick up loot, rest at checkpoint, take stairs | F |
| Map | M |
| Rotate item while dragging | R or right click |

- Large items snap to whole backpack cells. Small items like gems and arrows only need a quarter of a cell, so four of them fit into one cell.
- A gem that touches a weapon gives it an element: ruby burns, sapphire slows, emerald poisons, topaz adds critical hits.
- Weapons and armor come in iron, silver, gold and diamond.
- Checkpoints save the game, heal you and have a chest with unlimited storage.
- Enemies flash red before they attack. Dodge, block or hit them hard to interrupt.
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
