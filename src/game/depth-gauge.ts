/**
 * The depth gauge: a glowing line from floor 1 to floor 100 with the legendary record (55,
 * a gold crown), the player's deepest floor (a cyan marker) and the current floor (a pulsing
 * diamond). Used on the title screen, in the HUD and at the gate.
 */
import { GOAL_FLOOR, LEGEND_RECORD, gaugeX } from '../logic/quest';

const CROWN = ['x.x.x', 'xxxxx', 'xxxxx'];
const SKULL = ['.xxx.', 'xxxxx', 'x.x.x', 'xxxxx', '.x.x.'];
const DIAMOND = ['.x.', 'xxx', '.x.'];
const ARROW = ['xxx', '.x.'];

function pixels(c: CanvasRenderingContext2D, rows: string[], x: number, y: number, color: string): void {
  c.fillStyle = color;
  rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === 'x') c.fillRect(x + i, y + j, 1, 1); });
}

function glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color.replace('A', String(alpha)));
  g.addColorStop(1, color.replace('A', '0'));
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  c.globalCompositeOperation = 'source-over';
}

/**
 * Draws the gauge with its line at height `y` from `x` to `x + width`. `current` is the floor
 * the player stands on (null in the camp or on the title screen).
 */
export function drawDepthGauge(c: CanvasRenderingContext2D, x: number, y: number, width: number, deepest: number, current: number | null, time: number): void {
  x = Math.round(x); y = Math.round(y);
  const pulse = 0.5 + 0.5 * Math.sin(time * 3);
  // track: dark groove with a frame and a tick every ten floors
  c.fillStyle = '#05030a'; c.fillRect(x - 1, y - 2, width + 3, 5);
  c.fillStyle = '#231a38'; c.fillRect(x, y - 1, width + 1, 3);
  c.fillStyle = '#3b2d5c';
  for (let f = 10; f < GOAL_FLOOR; f += 10) c.fillRect(gaugeX(f, x, width), y - 1, 1, 3);
  // the way the player already went: violet to cyan, with a light line on top
  const reach = deepest >= 1 ? gaugeX(deepest, x, width) : x - 1;
  if (reach >= x) {
    const g = c.createLinearGradient(x, 0, x + width, 0);
    g.addColorStop(0, '#7a3cff'); g.addColorStop(1, '#3fd8ff');
    c.fillStyle = g; c.fillRect(x, y - 1, reach - x + 1, 3);
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x, y - 1, reach - x + 1, 1);
  }
  // legendary record: a gold tick with a crown above it
  const lx = gaugeX(LEGEND_RECORD, x, width);
  glow(c, lx, y - 4, 6, 'rgba(255,209,102,A)', 0.25 + pulse * 0.15);
  c.fillStyle = '#ffd166'; c.fillRect(lx, y - 2, 1, 5);
  pixels(c, CROWN, lx - 2, y - 6, '#ffd166');
  c.fillStyle = '#fff2a8'; c.fillRect(lx, y - 6, 1, 1);
  // the bottom: a skull with a ruby glow at floor 100
  const gx = gaugeX(GOAL_FLOOR, x, width);
  glow(c, gx + 3, y, 8, 'rgba(255,45,85,A)', 0.3 + pulse * 0.2);
  pixels(c, SKULL, gx + 2, y - 2, '#0b0910');
  pixels(c, SKULL, gx + 1, y - 3, deepest >= GOAL_FLOOR ? '#ffd166' : '#e8e2f0');
  c.fillStyle = '#ff2d55'; c.fillRect(gx + 2, y - 1, 1, 1); c.fillRect(gx + 4, y - 1, 1, 1);
  // the player's deepest floor: a small cyan arrow under the line
  if (deepest >= 1) {
    glow(c, reach, y + 2, 5, 'rgba(63,216,255,A)', 0.35);
    pixels(c, ARROW, reach - 1, y + 3, '#7ff3ff');
  }
  // where the player is now: a pulsing white-gold diamond
  if (current !== null && current >= 1) {
    const cx = gaugeX(current, x, width);
    glow(c, cx, y, 5 + pulse * 2, 'rgba(255,242,168,A)', 0.5 + pulse * 0.3);
    pixels(c, DIAMOND, cx - 1, y - 1, pulse > 0.5 ? '#ffffff' : '#ffd166');
  }
}
