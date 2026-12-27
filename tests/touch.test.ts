import { describe, expect, it } from 'vitest';
import { autoAimTarget, BACK_BOX, controlAt, hotbarSlots, inCircle, MINIMAP_BOX, STICK, stickVector, TOUCH_BUTTONS, TOUCH_H, TOUCH_W } from '../src/logic/touch';

describe('touch controls', () => {
  it('finds the button under a finger', () => {
    for (const name of ['attack', 'dash', 'action', 'bag', 'settings'] as const) {
      const b = TOUCH_BUTTONS[name];
      expect(controlAt(b.x, b.y)).toBe(name);
    }
    expect(controlAt(TOUCH_BUTTONS.attack.x + TOUCH_BUTTONS.attack.r + 2, TOUCH_BUTTONS.attack.y)).toBe('attack');
  });

  it('starts the move stick anywhere in the lower left', () => {
    expect(controlAt(20, 200)).toBe('stick');
    expect(controlAt(100, 90)).toBe('stick');
    expect(controlAt(STICK.home.x, STICK.home.y)).toBe('stick');
    expect(controlAt(20, 20)).toBeNull();
    expect(controlAt(TOUCH_W / 2, TOUCH_H / 2)).toBeNull();
  });

  it('selects hotbar slots and opens the map from the minimap', () => {
    hotbarSlots(5).forEach((b, i) => expect(controlAt(b.x + 10, b.y + 10)).toBe(`slot${i}`));
    expect(controlAt(MINIMAP_BOX.x + 30, MINIMAP_BOX.y + 20)).toBe('map');
  });

  it('keeps every button on screen and apart from the others', () => {
    const buttons = Object.values(TOUCH_BUTTONS);
    for (const b of buttons) {
      expect(b.x - b.r).toBeGreaterThanOrEqual(0);
      expect(b.x + b.r).toBeLessThanOrEqual(TOUCH_W);
      expect(b.y + b.r).toBeLessThanOrEqual(TOUCH_H);
      for (const slot of hotbarSlots(5)) expect(inCircle(b, slot.x + 10, slot.y + 10)).toBe(false);
    }
    for (let i = 0; i < buttons.length; i++) for (let j = i + 1; j < buttons.length; j++) {
      expect(Math.hypot(buttons[i].x - buttons[j].x, buttons[i].y - buttons[j].y)).toBeGreaterThan(buttons[i].r + buttons[j].r);
    }
    expect(BACK_BOX.x + BACK_BOX.w).toBeLessThanOrEqual(TOUCH_W);
  });

  it('turns the stick into a direction with a dead zone and a full push', () => {
    expect(stickVector(50, 50, 51, 51)).toMatchObject({ dx: 0, dy: 0 });
    const half = stickVector(50, 50, 50 + (STICK.radius + STICK.dead) / 2, 50);
    expect(half.dx).toBeCloseTo(0.5, 5);
    const full = stickVector(50, 50, 50, 50 - 100);
    expect(full.dy).toBeCloseTo(-1, 5);
    expect(full.dx).toBeCloseTo(0, 5);
    // the knob stays on the edge of the stick
    expect(full.ky).toBeCloseTo(50 - STICK.radius, 5);
    const diag = stickVector(0, 0, 100, 100);
    expect(Math.hypot(diag.dx, diag.dy)).toBeCloseTo(1, 5);
  });

  it('aims at the closest enemy in reach', () => {
    const targets = [{ x: 100, y: 0 }, { x: 30, y: 40 }, { x: -200, y: 0 }];
    expect(autoAimTarget(0, 0, targets)).toBe(targets[1]);
    expect(autoAimTarget(0, 0, [{ x: 300, y: 0 }])).toBeNull();
    expect(autoAimTarget(0, 0, [])).toBeNull();
  });
});
