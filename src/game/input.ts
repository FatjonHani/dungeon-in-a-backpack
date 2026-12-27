import { BACK_BOX, controlAt, inRect, stickVector } from '../logic/touch';

/** State of the touch controls (phones and tablets). */
export type TouchState = {
  /** true after the first touch, false again once a real mouse moves */
  active: boolean;
  stick: { id: number | null; ox: number; oy: number; kx: number; ky: number; dx: number; dy: number };
  attackId: number | null;
  /** the attack button went down this frame */
  attackPressed: boolean;
};

/** Keyboard, mouse and touch state in internal (pixel) coordinates. */
export class Input {
  touch: TouchState = { active: false, stick: { id: null, ox: 0, oy: 0, kx: 0, ky: 0, dx: 0, dy: 0 }, attackId: null, attackPressed: false };
  /** set by the game: fingers drive the stick and buttons (exploring) instead of acting like a mouse */
  touchControls = false;
  /** set by the game: a back button sits in the top right corner (map, smith, gate) */
  touchBack = false;
  /** touch that currently acts like the mouse */
  private mouseTouch: number | null = null;

  private down = new Set<string>();
  private pressed = new Set<string>();
  mouse = { x: 0, y: 0, shift: false, down: false, rightDown: false, clicked: false, released: false, rightClicked: false, rightReleased: false, wheel: 0, moved: false };

  constructor(private canvas: HTMLCanvasElement, private width: number, private height: number) {
    window.addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase();
      if ([' ', 'tab', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) e.preventDefault();
      if (!this.down.has(key)) this.pressed.add(key);
      this.down.add(key);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => { this.down.clear(); this.mouse.down = false; this.mouse.rightDown = false; });
    canvas.addEventListener('mousemove', (e) => { this.move(e); this.touch.active = false; });
    const opts = { passive: false } as const;
    canvas.addEventListener('touchstart', (e) => { e.preventDefault(); for (const t of Array.from(e.changedTouches)) this.touchStart(t); }, opts);
    canvas.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of Array.from(e.changedTouches)) this.touchMove(t); }, opts);
    const end = (e: TouchEvent) => { e.preventDefault(); for (const t of Array.from(e.changedTouches)) this.touchEnd(t); };
    canvas.addEventListener('touchend', end, opts);
    canvas.addEventListener('touchcancel', end, opts);
    canvas.addEventListener('mousedown', (e) => {
      this.move(e);
      if (e.button === 2) { this.mouse.rightClicked = true; this.mouse.rightDown = true; return; }
      if (e.button !== 0) return;
      this.mouse.down = true;
      this.mouse.clicked = true;
      this.mouse.shift = e.shiftKey;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) { this.mouse.rightDown = false; this.mouse.rightReleased = true; return; }
      if (e.button !== 0) return;
      this.mouse.down = false;
      this.mouse.released = true;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.mouse.wheel += Math.sign(e.deltaY); }, { passive: false });
  }

  private move(e: { clientX: number; clientY: number }): void {
    const p = this.point(e);
    this.mouse.x = p.x;
    this.mouse.y = p.y;
    this.mouse.moved = true;
  }

  private point(e: { clientX: number; clientY: number }): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return { x: ((e.clientX - rect.left) / rect.width) * this.width, y: ((e.clientY - rect.top) / rect.height) * this.height };
  }

  private touchStart(t: Touch): void {
    this.touch.active = true;
    const { x, y } = this.point(t);
    if (this.touchBack && inRect(BACK_BOX, x, y)) { this.pressed.add('escape'); return; }
    const control = this.touchControls ? controlAt(x, y) : null;
    const press = (key: string) => this.pressed.add(key);
    if (control === 'stick' && this.touch.stick.id === null) {
      Object.assign(this.touch.stick, { id: t.identifier, ox: x, oy: y, kx: x, ky: y, dx: 0, dy: 0 });
    } else if (control === 'attack') {
      this.touch.attackId = t.identifier;
      this.touch.attackPressed = true;
    } else if (control === 'dash') press(' ');
    else if (control === 'action') press('f');
    else if (control === 'bag') press('e');
    else if (control === 'settings') press('escape');
    else if (control === 'map') press('m');
    else if (control?.startsWith('slot')) press(`${Number(control.slice(4)) + 1}`);
    else if (this.touchControls) return; // while exploring, a tap next to the controls does nothing
    else if (this.mouseTouch !== null) {
      // a second finger while the first one is down works like a right click (rotates a dragged item)
      this.mouse.rightClicked = true;
    } else {
      this.mouseTouch = t.identifier;
      this.move(t);
      this.mouse.down = true;
      this.mouse.clicked = true;
      this.mouse.shift = false;
    }
  }

  private touchMove(t: Touch): void {
    const s = this.touch.stick;
    if (t.identifier === s.id) {
      const { x, y } = this.point(t);
      Object.assign(s, stickVector(s.ox, s.oy, x, y));
    } else if (t.identifier === this.mouseTouch) this.move(t);
  }

  private touchEnd(t: Touch): void {
    const s = this.touch.stick;
    if (t.identifier === s.id) Object.assign(s, { id: null, dx: 0, dy: 0 });
    if (t.identifier === this.touch.attackId) this.touch.attackId = null;
    if (t.identifier === this.mouseTouch) {
      this.mouseTouch = null;
      this.mouse.down = false;
      this.mouse.released = true;
    }
  }

  isDown(...keys: string[]): boolean {
    return keys.some((k) => this.down.has(k));
  }

  wasPressed(...keys: string[]): boolean {
    return keys.some((k) => this.pressed.has(k));
  }

  endFrame(): void {
    this.pressed.clear();
    this.mouse.clicked = false;
    this.mouse.released = false;
    this.mouse.rightClicked = false;
    this.mouse.rightReleased = false;
    this.mouse.wheel = 0;
    this.mouse.moved = false;
    this.touch.attackPressed = false;
  }
}
