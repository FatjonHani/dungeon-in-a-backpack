import { describe, expect, it } from 'vitest';
import { MAX_DODGE, TACTICS, dodgeChance, dodgeDirection, orbitTarget, shotThreatens, shouldOrbit } from '../src/logic/ai';
import { ENEMIES, type EnemyId } from '../src/logic/combat';

const ids = Object.keys(ENEMIES) as EnemyId[];

describe('enemy tactics', () => {
  it('only agile enemies circle and dodge, brutes and the boss do not', () => {
    for (const id of ['skeleton', 'pumpkin'] as EnemyId[]) {
      expect(TACTICS[id].orbit).toBeGreaterThan(ENEMIES[id].reach);
      expect(dodgeChance(id, 1)).toBeGreaterThan(0);
    }
    for (const id of ['slime', 'zombie', 'orc'] as EnemyId[]) {
      expect(TACTICS[id].orbit).toBe(0);
      expect(dodgeChance(id, 30)).toBe(0);
    }
  });

  it('dodge chance grows deeper down but some hits always land', () => {
    for (const id of ids) {
      let last = 0;
      for (let floor = 1; floor <= 100; floor++) {
        const c = dodgeChance(id, floor);
        expect(c).toBeGreaterThanOrEqual(last);
        expect(c).toBeLessThanOrEqual(MAX_DODGE);
        last = c;
      }
    }
    expect(dodgeChance('skeleton', 5)).toBeGreaterThan(dodgeChance('skeleton', 1));
    expect(MAX_DODGE).toBeLessThan(0.6);
  });

  it('circling keeps the ring distance and moves around in the chosen direction', () => {
    const px = 100, py = 100;
    let ex = 140, ey = 100;
    let angle = 0;
    for (let i = 0; i < 5; i++) {
      const o = orbitTarget(ex, ey, px, py, 30, 1);
      expect(Math.hypot(o.x - px, o.y - py)).toBeCloseTo(30, 5);
      const a = Math.atan2(o.y - py, o.x - px);
      const turned = (a - angle + Math.PI * 3) % (Math.PI * 2) - Math.PI;
      expect(turned).toBeGreaterThan(0);
      angle = a; ex = o.x; ey = o.y;
    }
    const back = orbitTarget(140, 100, px, py, 30, -1);
    expect(back.y).toBeLessThan(py);
  });

  it('circles only while the attack recovers and the player is close', () => {
    const t = TACTICS.skeleton;
    expect(shouldOrbit(t, 1, 30)).toBe(true);
    expect(shouldOrbit(t, 0, 30)).toBe(false);
    expect(shouldOrbit(t, 1, 200)).toBe(false);
    expect(shouldOrbit(TACTICS.slime, 1, 30)).toBe(false);
  });

  it('a projectile only threatens an enemy on its path and soon', () => {
    expect(shotThreatens(0, 0, 200, 0, 40, 2, 6)).toBe(true);
    expect(shotThreatens(0, 0, 200, 0, 40, 30, 6)).toBe(false);
    expect(shotThreatens(0, 0, 200, 0, -40, 0, 6)).toBe(false);
    expect(shotThreatens(0, 0, 200, 0, 400, 0, 6)).toBe(false);
    expect(shotThreatens(0, 0, 0, 0, 1, 0, 6)).toBe(false);
  });

  it('dodges at a right angle to the attack, to the side the enemy stands on', () => {
    const up = dodgeDirection(40, -3, 0, 0, 0);
    expect(up.x).toBeCloseTo(0, 5);
    expect(up.y).toBeCloseTo(-1, 5);
    const down = dodgeDirection(40, 3, 0, 0, 0);
    expect(down.y).toBeCloseTo(1, 5);
    const diag = dodgeDirection(10, 0, 0, 0, Math.PI / 4);
    expect(diag.x * Math.cos(Math.PI / 4) + diag.y * Math.sin(Math.PI / 4)).toBeCloseTo(0, 5);
    expect(Math.hypot(diag.x, diag.y)).toBeCloseTo(1, 5);
  });
});
