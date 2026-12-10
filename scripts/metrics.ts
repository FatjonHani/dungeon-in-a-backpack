/**
 * Measures the game so agents (and humans) can see if a change made it better or worse.
 * Writes metrics-out/metrics.json and metrics-out/report.md.
 * Run with: npm run metrics   (after npm run build to include bundle size)
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { Backpack } from '../src/logic/backpack';
import { ENEMIES, scaleEnemy, simulateCombat, statsFromBackpack, type EnemyId } from '../src/logic/combat';
import { allRoomsReachable, generateDungeon } from '../src/logic/dungeon';
import { createItem, isWeapon, ITEMS } from '../src/logic/items';
import { createRng } from '../src/logic/rng';

const RUNS = 300;
const enemies: EnemyId[] = ['slime', 'skeleton', 'pumpkin', 'zombie', 'orc'];

type Balance = { item: string; winRate: Record<string, number>; avgHpLeft: number; avgSeconds: number; dps: number };

function fight(weapon: string, enemy: EnemyId, floor: number) {
  let wins = 0, hpLeft = 0, seconds = 0;
  for (let seed = 1; seed <= RUNS; seed++) {
    const bag = new Backpack();
    bag.place(createItem(weapon), 0, 0);
    bag.place(createItem('potion'), 8, 0);
    bag.place(createItem('potion'), 10, 0);
    if (ITEMS[weapon].kind === 'ranged') bag.place(createItem('arrows', 'iron', 10), 8, 4), bag.place(createItem('arrows', 'iron', 10), 9, 4);
    const result = simulateCombat(statsFromBackpack(bag), 100, scaleEnemy(ENEMIES[enemy], floor), createRng(seed));
    if (result.winner === 'player') wins++;
    hpLeft += result.playerHp;
    seconds += result.duration;
  }
  return { winRate: wins / RUNS, hpLeft: hpLeft / RUNS, seconds: seconds / RUNS };
}

const balance: Balance[] = [];
for (const def of Object.values(ITEMS)) {
  if (!isWeapon(def)) continue;
  const winRate: Record<string, number> = {};
  let hp = 0, sec = 0;
  for (const enemy of enemies) {
    const r = fight(def.id, enemy, 1);
    winRate[enemy] = Math.round(r.winRate * 100) / 100;
    hp += r.hpLeft;
    sec += r.seconds;
  }
  balance.push({ item: def.id, winRate, avgHpLeft: Math.round(hp / enemies.length), avgSeconds: Math.round((sec / enemies.length) * 10) / 10, dps: Math.round(((def.damage ?? 0) / (def.cooldown ?? 1)) * 10) / 10 });
}

const warnings: string[] = [];
for (const b of balance) {
  if (b.winRate.slime < 0.9) warnings.push(`${b.item} is too weak: only ${Math.round(b.winRate.slime * 100)}% wins against a slime`);
  if (b.winRate.orc > 0.8) warnings.push(`${b.item} is too strong: ${Math.round(b.winRate.orc * 100)}% wins against the boss with a single weapon`);
}

let reachable = 0, rooms = 0, enemiesTotal = 0, chests = 0;
const SEEDS = 500;
for (let seed = 1; seed <= SEEDS; seed++) {
  const d = generateDungeon(seed, 1 + (seed % 4));
  if (allRoomsReachable(d)) reachable++;
  rooms += d.rooms.length;
  enemiesTotal += d.spawns.filter((s) => s.kind === 'enemy').length;
  chests += d.spawns.filter((s) => s.kind === 'chest').length;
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
  dungeon: { seeds: SEEDS, reachablePercent: Math.round((reachable / SEEDS) * 1000) / 10, avgRooms: Math.round((rooms / SEEDS) * 10) / 10, avgEnemies: Math.round((enemiesTotal / SEEDS) * 10) / 10, avgChests: Math.round((chests / SEEDS) * 10) / 10 },
  bundle,
  warnings,
};

mkdirSync('metrics-out', { recursive: true });
writeFileSync('metrics-out/metrics.json', JSON.stringify(metrics, null, 2));

const pct = (n: number) => `${Math.round(n * 100)}%`;
const md = [
  '# Game metrics report',
  '',
  `Generated ${metrics.generatedAt}. Every weapon fights ${RUNS} times against every enemy on floor 1 (with two potions).`,
  '',
  '## Weapon balance (win rate)',
  '',
  `| Weapon | DPS | ${enemies.join(' | ')} | HP left | Seconds |`,
  `| --- | --- | ${enemies.map(() => '---').join(' | ')} | --- | --- |`,
  ...balance.map((b) => `| ${b.item} | ${b.dps} | ${enemies.map((e) => pct(b.winRate[e])).join(' | ')} | ${b.avgHpLeft} | ${b.avgSeconds} |`),
  '',
  '## Dungeon generation',
  '',
  `- ${metrics.dungeon.reachablePercent}% of ${SEEDS} dungeons are fully reachable`,
  `- ${metrics.dungeon.avgRooms} rooms, ${metrics.dungeon.avgEnemies} enemies and ${metrics.dungeon.avgChests} chests on average`,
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
