import { describe, expect, it } from 'vitest';
import { ENEMIES, scaleEnemy } from '../src/logic/combat';

describe('enemies', () => {
  it('makes enemies tougher on deeper floors', () => {
    const floor1 = scaleEnemy(ENEMIES.skeleton, 1);
    const floor4 = scaleEnemy(ENEMIES.skeleton, 4);
    expect(floor4.hp).toBeGreaterThan(floor1.hp);
    expect(floor4.damage).toBeGreaterThan(floor1.damage);
  });

  it('has exactly one boss type for now', () => {
    expect(Object.values(ENEMIES).filter((e) => e.boss).map((e) => e.id)).toEqual(['orc']);
  });

  it('gives the boss a longer warning before it attacks than normal enemies', () => {
    const normal = Object.values(ENEMIES).filter((e) => !e.boss);
    for (const e of normal) expect(ENEMIES.orc.windup).toBeGreaterThan(e.windup);
  });

  it('keeps every enemy fair: a warning of at least 0.3 seconds', () => {
    for (const e of Object.values(ENEMIES)) expect(e.windup).toBeGreaterThanOrEqual(0.3);
  });
});
