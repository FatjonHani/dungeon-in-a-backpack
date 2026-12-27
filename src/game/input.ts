/** Keyboard and mouse state in internal (pixel) coordinates. */
export class Input {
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
    canvas.addEventListener('mousemove', (e) => this.move(e));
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

  private move(e: MouseEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.x = ((e.clientX - rect.left) / rect.width) * this.width;
    this.mouse.y = ((e.clientY - rect.top) / rect.height) * this.height;
    this.mouse.moved = true;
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
  }
}
