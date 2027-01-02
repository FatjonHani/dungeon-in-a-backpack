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

1. Read the open issues of the repository and pick one in this order:
   1. An issue with the label `wichtig` (the oldest one if there are several).
   2. Otherwise the first open issue in the core list below, then the first one in the later list. If a feature is split over several days, keep working on it until it is finished before starting the next one.
   3. Otherwise the oldest open issue.
   4. If there are no issues, the top unchecked entry of `BACKLOG.md`.
2. Run `npm ci`, `npm test`, `npm run build` and `npm run metrics`. Read `metrics-out/report.md`.
3. Choose **one** task:
   - If the report has warnings, fix the most important warning unless an issue labelled `wichtig` is open.
   - Otherwise implement the chosen issue or backlog entry.
4. Implement it in a small change (aim for less than 400 changed lines). Split big features over several days and say in the pull request what is still missing.
5. Verify: all tests pass, `npm run build` works, `npm run metrics` shows no new warnings. Add or update unit tests in `tests/` for every rule you change in `src/logic`.
6. Add an entry at the top of `DEVLOG.md`: date, what you did, why, and the metric numbers before and after if they changed.
7. Create a branch named `agent/YYYY-MM-DD-short-name`, commit, push and open a pull request. Put `Closes #<issue>` in the description if you worked on an issue. Turn on auto merge (squash). The pipeline merges it when all checks are green.

## Priority

The owner's rule: **big changes that you can see and that change the game the most come first.** Small additions like one more weapon can be added later at any time.

The owner's main problem with the game right now: you get strong too fast and the floors are too easy. Dying must hurt (you lose your backpack) and winning must pay (portal home after every boss, better loot deeper down). The long term goal is a dungeon with 100 floors (see #33).

### Core (until the course submission on 2027-01-10)

Work through these in order. They make the core loop: risk, reward, difficulty, variety and a high quality look. About 25 daily runs are left, so stay on the core.

1. #26 Premium look, parts 1 to 4: new title screen, neon light (crystal blue, ruby red, toxic green), glitter and loot particles, depth
2. #16 Part 1: bigger and more varied floors, more tile sets and decorations, two new biomes (for example ice and lava)
3. #28 Start room with the storage chest, campfires in the dungeon, death costs the backpack, portal home after every boss
4. #15 Harder enemies and scaling per floor
5. #10 Readable map with icons and fog of war, plus a minimap in the corner
6. #31 Loot rarity with colors (common white, rare blue, epic purple, legendary gold, mythic rainbow)
7. #23 Status effects clearly visible on enemies
8. #33 Part 1 only: show the goal (floor 100), the record (55) and the player's deepest floor

Issues that are split into parts (#26, #16, #33) count as done for the core once their core parts are merged; they stay open for the rest, so write "Part of #N" instead of "Closes #N" in those pull requests.

### Later (after the core is done, also after the submission)

These ideas are kept on purpose and the owner will keep developing the game after the course. Only start them when every core issue is done.

1. #13 Armor window with four slots like Minecraft
2. #29 Crafting with monster materials and a workbench (needs #28 and #13)
3. #26 Part 5: UI polish (framed panels, glowing borders, open and close animations)
4. #16 Part 2: jungle, sand, darkness and dripstone cave biomes and a boss per floor
5. #33 Hub with NPCs, quest board, milestone bosses and the story to floor 100
6. #17 Better fight animations
7. #24 Elemental weaknesses and resistances per enemy type
8. #8 Orcs as bosses
9. #7 More undead enemies
10. #9 Plague doctor trader at checkpoints
11. #14 Mana bar for magic
12. #6 Materials must look different
13. #5 More weapon types (throwing axes still missing)
14. #49 More complex Tetris shapes for items

When the owner opens a new issue, sort it into one of these lists by the same rule in the same pull request where you work on the next task.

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
| `src/logic/biome.ts` | Which biome a floor has (stone, ice, lava), biome names and crystal colors |
| `src/logic/dungeon.ts` | Floor generation from block shaped rooms (grid grows per floor), treasure chests in dead ends, torches and neon crystal clusters |
| `src/logic/decor.ts` | Room themes (hall, storage, crypt, plain), floor styles, flame color per floor, columns, crates and skulls |
| `src/logic/hub.ts` | The camp in front of the cave (floor 0): storage, smith, workbench, NPCs, campfire and the gate that picks the floor |
| `src/logic/gems.ts` | Gem grades, no stacking of the same element, combos, fusion and sockets at the smith |
| `src/logic/equipment.ts` | Equipment window: four armor slots (helmet, chest, legs, boots), only worn armor protects, the shield counts in the hand, how the knight looks (bands per armor part), set count and set bonus |
| `src/logic/smith.ts` | The smith: weapons and gems from backpack and storage, sell prices |
| `src/logic/ai.ts` | Enemy path finding (flow field) and packs |
| `src/logic/map.ts` | Map: fog of war, which markers show, map scale, icon pixels |
| `src/logic/menu.ts` | Title menu entries and arrow key selection |
| `src/logic/touch.ts` | Touch controls for phones: button layout, which control a finger hits, move stick direction, auto aim |
| `src/logic/settings.ts` | Settings: volumes (all, music, effects), screen shake, damage numbers, loading saved settings |
| `src/logic/run.ts` | The run loop: storage only at home, campfires, what death costs, the portal home |
| `src/logic/rarity.ts` | Loot rarity: chances per floor and source, bonuses (damage, speed, crit, life steal, armor), unique effects of legendary and mythic weapons |
| `src/logic/quest.ts` | Main quest: goal floor 100, legendary record 55, the player's deepest floor, record news and gauge positions |
| `src/logic/crafting.ts` | Crafting (#29): which monster drops which material and how many, workbench recipes that lift weapons and armor one material up, armor set recipes |
| `src/logic/loot.ts` | What chests, treasure chests, enemies and bosses drop |
| `src/game/game.ts` | Scenes (title, explore, backpack, map, death), player actions, enemy behavior, rendering |
| `src/game/depth-gauge.ts` | Depth gauge from floor 1 to 100 with record crown, deepest floor marker and the current floor (title and HUD) |
| `src/game/title.ts` | Title screen: neon letters, crystals, fairy dust and embers |
| `src/render/neon.ts` | Pure pixel helpers for neon letters (glow palette, cracks, flicker), crystal colors, cluster shapes and pulse |
| `src/render/effects.ts` | Lighting, particles, glitter motes, floating numbers, screen shake |
| `src/render/glitter.ts` | Pure helpers for loot glitter: rarity and gem colors, rate and brightness per rarity, firefly fade and wobble |
| `src/render/depth.ts` | Pure helpers for depth: floor details, wall shadows, sprite shadows, parallax dust, light shafts |
| `src/render/biomes.ts` | Pure helpers for biome looks: tint, light colors, lava cracks, frost, icicles, fountains, snow and embers |
| `src/render/status.ts` | Pure helpers for status effects on enemies: outline color and flicker, particles, light, pixel icons and poison stacks |
| `src/render/camp.ts` | Pure pixel helpers for the animated campfire, the portal home and the smith's anvil |
| `src/render/sound.ts` | Sound recipes (synthesizer layers), music per biome, volume steps |
| `src/game/audio.ts` | Plays sounds and music with the Web Audio API |
| `src/render/sprites.ts` | Sprite atlas and handmade fallback sprites |
| `scripts/metrics.ts` | Seconds to kill every enemy with every weapon, dungeon and bundle measurements |
