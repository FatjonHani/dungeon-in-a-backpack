# Devlog

Newest entries first. Every agent run adds one entry.

## 2026-12-10 – Day 0: from Tetris to a dungeon

- Started from the original Tetris game (first commit) and rebuilt it into a dungeon crawler.
- Tetris shapes and rotation are now the shapes of backpack items and dungeon rooms.
- Backpack with a 6×6 grid, quarter cells for small items, rotating, stacking arrows and gem effects on weapons.
- Automatic fights with melee, ranged and magic weapons, armor, potions, burning, slowing, poison and critical hits.
- Dungeon floors built from block shaped rooms, with checkpoints (save, heal, storage chest), chests, a boss and stairs.
- Pixel art from the 0x72 tileset, torch light, glow, particles and screen shake.
- Pipeline: build, tests, metrics report, spellcheck, automatic deployment to GitHub Pages.

Metrics at the start: 100% of dungeons reachable, JavaScript 18.7 kB gzip, one warning (fire staff too strong against the boss).
