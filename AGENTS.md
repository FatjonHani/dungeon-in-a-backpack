# Instructions for AI agents

You are working on **Dungeon in a Backpack**, a pixel art dungeon crawler in TypeScript. An agent works on this game once a day during the winter break. Every day you make **one small, finished improvement** and hand it in as a pull request.

## The vision

- Top down dungeon made of rooms shaped like Tetris blocks.
- A backpack grid where loot has to be arranged. Large items take whole cells, small items (gems, arrows) take a quarter cell.
- Action combat: the player walks with WASD and aims with the mouse. A hotbar with five slots (keys 1 to 5 or mouse wheel) holds weapons, shields and potions; only the selected item is in the hand and left click uses it (a shield blocks while the button is held). Space is a dodge roll. E opens the backpack, F interacts with chests, loot, checkpoints and stairs.
- Held items must sit in the player's hand and look good: no floating weapons.
- The backpack still matters: gems that touch a weapon give it an element, and armor anywhere in the backpack protects the player.
- Enemies warn before they attack (red flash and a red circle on the floor) so the player can dodge or block.
- Beautiful pixel art: animated sprites, torch light, glow, particles, screen shake. It has to look and feel good.
- Ideas from the owner: map, checkpoints with storage chests, backpack and armor and weapon upgrades, melee, ranged and magic weapons in iron, silver, gold and diamond, slimes, skeletons and other undead, orcs as bosses.

## Daily routine

1. Read the open issues of the repository. Issues with the label `wichtig` come first, then the oldest one. If there are no issues, pick the top unchecked entry of `BACKLOG.md`.
2. Run `npm ci`, `npm test`, `npm run build` and `npm run metrics`. Read `metrics-out/report.md`.
3. Choose **one** task:
   - If the report has warnings, fix the most important warning unless an issue labelled `wichtig` is open.
   - Otherwise implement the chosen issue or backlog entry.
4. Implement it in a small change (aim for less than 400 changed lines). Split big features over several days and say in the pull request what is still missing.
5. Verify: all tests pass, `npm run build` works, `npm run metrics` shows no new warnings. Add or update unit tests in `tests/` for every rule you change in `src/logic`.
6. Add an entry at the top of `DEVLOG.md`: date, what you did, why, and the metric numbers before and after if they changed.
7. Create a branch named `agent/YYYY-MM-DD-short-name`, commit, push and open a pull request. Put `Closes #<issue>` in the description if you worked on an issue. Turn on auto merge (squash). The pipeline merges it when all checks are green.

## Rules

- Never push to `main` directly and never change the branch protection.
- Do not edit files in `.github/` unless the task is explicitly about the pipeline.
- Never delete or weaken tests to make them pass.
- Game texts shown to the player are German. Code, comments and Markdown files are English, and Markdown must pass the spellcheck (add real technical terms to `cspell.json`).
- Use sprites from the 0x72 tileset (`public/assets/0x72/tile_list.txt` lists every name). If a sprite does not exist, draw it as pixel art in `FALLBACK` in `src/render/sprites.ts` using the same palette. No plain rectangles as characters.
- Keep the game rules deterministic and testable: randomness only through `createRng` from `src/logic/rng.ts`.
- Keep the JavaScript bundle under 150 kB gzip.

## Architecture

| File | Purpose |
| --- | --- |
| `src/logic/backpack.ts` | Backpack grid with quarter cells, placing, rotating, stacking, gem effects |
| `src/logic/items.ts` | Item definitions and material tiers |
| `src/logic/combat.ts` | Enemy definitions (stats, speed, reach, warning time) and scaling per floor |
| `src/logic/weapons.ts` | Hand profiles (swing, thrust, shoot, cast, block, drink), hit tests, damage, blocking, elements |
| `src/logic/dungeon.ts` | Floor generation from block shaped rooms |
| `src/logic/loot.ts` | What chests, enemies and bosses drop |
| `src/game/game.ts` | Scenes (title, explore, backpack, map, death), player actions, enemy behavior, rendering |
| `src/render/effects.ts` | Lighting, particles, floating numbers, screen shake |
| `src/render/sprites.ts` | Sprite atlas and handmade fallback sprites |
| `scripts/metrics.ts` | Seconds to kill every enemy with every weapon, dungeon and bundle measurements |
