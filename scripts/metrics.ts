/**
 * Measures the game so agents (and humans) can see if a change made it better or worse.
 * Writes metrics-out/metrics.json and metrics-out/report.md.
 * Run with: npm run metrics   (after npm run build to include bundle size)
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { Backpack } from '../src/logic/backpack';
import { dodgeChance } from '../src/logic/ai';
import { ENEMIES, scaleEnemy, type EnemyId } from '../src/logic/combat';
import { allRoomsReachable, generateDungeon } from '../src/logic/dungeon';
import { createItem, isWeapon, ITEMS } from '../src/logic/items';
import { RARITY_ORDER, rarityChances, stormChance, UNIQUE_ORDER, UNIQUES } from '../src/logic/rarity';
import { createRng } from '../src/logic/rng';
import { expectedMaterials } from '../src/logic/crafting';
import { applyElements, handProfile, rollHit, statusDps } from '../src/logic/weapons';

const RUNS = 300;
const enemies: EnemyId[] = ['slime', 'skeleton', 'pumpkin', 'zombie', 'orc'];

type Balance = { item: string; ttk: Record<string, number>; dps: number };

/** Seconds a weapon needs to kill an enemy on floor 1 when every attack hits (action fight). */
function timeToKill(weapon: string, enemy: EnemyId): number {
  const stats = scaleEnemy(ENEMIES[enemy], 1);
  const bag = new Backpack();
  const item = createItem(weapon);
  bag.place(item, 0, 0);
  const profile = handProfile(bag, item);
  let total = 0;
  for (let seed = 1; seed <= RUNS; seed++) {
    const rng = createRng(seed);
    let hp = stats.hp, t = 0, status = { burn: 0, poison: 0, slow: 0 }, tick = 0;
    while (hp > 0 && t < 120) {
      hp -= rollHit(profile, stats.armor, rng).damage;
      status = applyElements(status, profile.elements);
      t += profile.cooldown;
      tick += profile.cooldown;
      while (tick >= 1) { tick -= 1; hp -= statusDps(status); status.burn = Math.max(0, status.burn - 1); }
    }
    total += t;
  }
  return Math.round((total / RUNS) * 10) / 10;
}

const balance: Balance[] = [];
for (const def of Object.values(ITEMS)) {
  if (!isWeapon(def)) continue;
  const ttk: Record<string, number> = {};
  for (const enemy of enemies) ttk[enemy] = timeToKill(def.id, enemy);
  const profile = handProfile(new Backpack(), createItem(def.id));
  balance.push({ item: def.id, ttk, dps: Math.round((profile.damage / profile.cooldown) * 10) / 10 });
}

const warnings: string[] = [];
for (const b of balance) {
  const budget = ITEMS[b.item].kind === 'melee' ? 4 : 6; // ranged and magic keep you at a safe distance
  if (b.ttk.slime > budget) warnings.push(`${b.item} is too weak: ${b.ttk.slime}s to kill a slime (budget ${budget}s)`);
  if (b.ttk.orc < 12) warnings.push(`${b.item} is too strong: kills the boss in ${b.ttk.orc}s (budget at least 12s)`);
}

let reachable = 0, rooms = 0, enemiesTotal = 0, chests = 0, crystals = 0, treasures = 0, columns = 0, crates = 0, skulls = 0;
const roomsByFloor = [0, 0, 0, 0, 0];
const SEEDS = 500;
for (let seed = 1; seed <= SEEDS; seed++) {
  const d = generateDungeon(seed, 1 + (seed % 5));
  roomsByFloor[seed % 5] += d.rooms.length / (SEEDS / 5);
  treasures += d.spawns.filter((s) => s.kind === 'chest' && s.treasure).length;
  if (allRoomsReachable(d)) reachable++;
  rooms += d.rooms.length;
  enemiesTotal += d.spawns.filter((s) => s.kind === 'enemy').length;
  chests += d.spawns.filter((s) => s.kind === 'chest').length;
  crystals += d.crystals.length;
  columns += d.decor.filter((o) => o.kind === 'column').length;
  crates += d.decor.filter((o) => o.kind === 'crate').length;
  skulls += d.decor.filter((o) => o.kind === 'skull').length;
}
if (reachable < SEEDS) warnings.push(`${SEEDS - reachable} of ${SEEDS} dungeons have unreachable rooms`);

let bundle: { jsGzipKb: number; totalKb: number } | null = null;
if (existsSync('dist/assets')) {
  const files = readdirSync('dist/assets');
  const js = files.filter((f) => f.endsWith('.js')).reduce((sum, f) => sum + gzipSync(readFileSync(join('dist/assets', f))).length, 0);
  const walk = (dir: string): number => readdirSync(dir).reduce((sum, f) => { const p = join(dir, f); return sum + (statSync(p).isDirectory() ? walk(p) : statSync(p).size); }, 0);
  bundle = { jsGzipKb: Math.round(js / 102.4) / 10, totalKb: Math.round(walk('dist') / 102.4) / 10 };
  if (bundle.jsGzipKb > 150) warnings.push(`JavaScript bundle is large: ${bundle.jsGzipKb} kB gzip (budget 150 kB)`);
}

const metrics = {
  generatedAt: new Date().toISOString(),
  balance,
  dungeon: { seeds: SEEDS, reachablePercent: Math.round((reachable / SEEDS) * 1000) / 10, avgRooms: Math.round((rooms / SEEDS) * 10) / 10, avgEnemies: Math.round((enemiesTotal / SEEDS) * 10) / 10, avgChests: Math.round((chests / SEEDS) * 10) / 10, avgCrystals: Math.round((crystals / SEEDS) * 10) / 10, avgTreasureChests: Math.round((treasures / SEEDS) * 10) / 10, avgDecor: { columns: Math.round((columns / SEEDS) * 10) / 10, crates: Math.round((crates / SEEDS) * 10) / 10, skulls: Math.round((skulls / SEEDS) * 10) / 10 }, roomsByFloor: roomsByFloor.map((r) => Math.round(r * 10) / 10) },
  bundle,
  warnings,
};

mkdirSync('metrics-out', { recursive: true });
writeFileSync('metrics-out/metrics.json', JSON.stringify(metrics, null, 2));

const md = [
  '# Game metrics report',
  '',
  `Generated ${metrics.generatedAt}. Action fight: seconds a single weapon needs to kill each enemy on floor 1 if every attack hits (average of ${RUNS} runs).`,
  '',
  '## Weapon balance (seconds to kill)',
  '',
  `| Weapon | DPS | ${enemies.join(' | ')} |`,
  `| --- | --- | ${enemies.map(() => '---').join(' | ')} |`,
  ...balance.map((b) => `| ${b.item} | ${b.dps} | ${enemies.map((e) => `${b.ttk[e]}s`).join(' | ')} |`),
  '',
  '## Dungeon generation',
  '',
  `- ${metrics.dungeon.reachablePercent}% of ${SEEDS} dungeons are fully reachable`,
  `- ${metrics.dungeon.avgRooms} rooms, ${metrics.dungeon.avgEnemies} enemies and ${metrics.dungeon.avgChests} chests on average`,
  `- ${metrics.dungeon.avgCrystals} glowing crystal clusters per floor on average`,
  `- ${metrics.dungeon.avgTreasureChests} treasure chests in dead ends per floor on average`,
  `- Decorations per floor: ${metrics.dungeon.avgDecor.columns} columns, ${metrics.dungeon.avgDecor.crates} crates, ${metrics.dungeon.avgDecor.skulls} skulls`,
  `- Rooms per floor size: ${metrics.dungeon.roomsByFloor.map((r, i) => `floor ${i + 1}: ${r}`).join(', ')}`,
  `- Dodge chance (skeleton / pumpkin head): ${[1, 5, 10, 20].map((f) => `floor ${f}: ${Math.round(dodgeChance('skeleton', f) * 100)}% / ${Math.round(dodgeChance('pumpkin', f) * 100)}%`).join(', ')}`,
  '',
  '## Loot rarity (chance per weapon or armor drop: common / rare / epic / legendary / mythic)',
  '',
  ...(['enemy', 'chest', 'treasure', 'boss'] as const).map((source) => `- ${source}: ${[1, 5, 10, 20].map((f) => `floor ${f}: ${RARITY_ORDER.map((r) => `${+(rarityChances(f, source)[r] * 100).toFixed(1)}%`).join(' / ')}`).join(', ')}`),
  `- Unique effects on legendary and mythic weapons: ${UNIQUE_ORDER.map((u) => `${UNIQUES[u].name} (${UNIQUES[u].element})`).join(', ')}; chain lightning chance of Sturmruf: ${stormChance('legendary') * 100}% / ${stormChance('mythic') * 100}%`,
  `- Monster materials per kill on average: ${(Object.keys(ENEMIES) as EnemyId[]).map((e) => `${e} ${+expectedMaterials(e).toFixed(2)}`).join(', ')}`,
  '',
  '## Bundle size',
  '',
  bundle ? `- JavaScript: ${bundle.jsGzipKb} kB gzip, whole build: ${bundle.totalKb} kB` : '- Not measured (run `npm run build` first)',
  '',
  '## Warnings',
  '',
  ...(warnings.length ? warnings.map((w) => `- ${w}`) : ['- None']),
  '',
].join('\n');
writeFileSync('metrics-out/report.md', md);
console.log(md);
