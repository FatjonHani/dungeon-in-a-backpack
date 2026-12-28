import { describe, expect, it } from 'vitest';
import { GOAL_FLOOR, LEGEND_RECORD, deepestAfter, depthFraction, floorsLeft, gaugeX, questLine, recordMessage, recordNews, recordToBeat } from '../src/logic/quest';

describe('main quest', () => {
  it('has the goal on floor 100 and the legendary record on floor 55', () => {
    expect(GOAL_FLOOR).toBe(100);
    expect(LEGEND_RECORD).toBe(55);
  });

  it('remembers the deepest floor and ignores the camp', () => {
    expect(deepestAfter(0, 0)).toBe(0);
    expect(deepestAfter(0, 1)).toBe(1);
    expect(deepestAfter(7, 3)).toBe(7);
    expect(deepestAfter(7, 8)).toBe(8);
  });

  it('places floors on the gauge from floor 1 to floor 100', () => {
    expect(depthFraction(0)).toBe(0);
    expect(depthFraction(1)).toBe(0);
    expect(depthFraction(100)).toBe(1);
    expect(depthFraction(150)).toBe(1);
    expect(gaugeX(1, 10, 99)).toBe(10);
    expect(gaugeX(100, 10, 99)).toBe(109);
    expect(gaugeX(55, 10, 99)).toBe(64);
  });

  it('counts the floors left to the bottom', () => {
    expect(floorsLeft(0)).toBe(100);
    expect(floorsLeft(7)).toBe(93);
    expect(floorsLeft(120)).toBe(0);
  });

  it('announces a new personal deepest floor, but not the first floor of a new game', () => {
    expect(recordNews(0, 1)).toBe('none');
    expect(recordNews(3, 3)).toBe('none');
    expect(recordNews(3, 2)).toBe('none');
    expect(recordNews(3, 4)).toBe('personal');
  });

  it('announces beating the legendary record once, and reaching the bottom', () => {
    expect(recordNews(55, 56)).toBe('legend');
    expect(recordNews(56, 57)).toBe('personal');
    expect(recordNews(99, 100)).toBe('goal');
    expect(recordNews(100, 100)).toBe('none');
  });

  it('writes German messages', () => {
    expect(recordMessage('personal', 4)).toBe('Etage 4: neue Bestmarke!');
    expect(recordMessage('legend', 56)).toContain('tiefer als jeder Held');
    expect(recordMessage('goal', 100)).toContain('Grund');
    expect(recordMessage('none', 4)).toBe('');
    expect(questLine(0)).toContain('Etage 55');
    expect(questLine(7)).toBe('Noch 93 Etagen bis zum Grund');
    expect(questLine(60)).toContain('Neuer Rekord');
    expect(questLine(100)).toContain('Grund erreicht');
  });

  it('keeps the legend as the record until the player goes deeper', () => {
    expect(recordToBeat(10)).toBe(55);
    expect(recordToBeat(70)).toBe(70);
  });
});
