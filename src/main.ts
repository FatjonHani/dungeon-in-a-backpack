import '@fontsource/press-start-2p';
import './style.css';
import { Game, H, W } from './game/game';
import { Input } from './game/input';
import { loadAtlas } from './render/sprites';
import { resetArtCache } from './game/art';

const canvas = document.querySelector<HTMLCanvasElement>('#game');
if (!canvas) throw new Error('Canvas missing');
const ctx = canvas.getContext('2d');
if (!ctx) throw new Error('Canvas 2D is not supported');

function fit(): void {
  const scale = Math.max(1, Math.floor(Math.min(window.innerWidth / W, window.innerHeight / H)));
  canvas!.style.width = `${W * scale}px`;
  canvas!.style.height = `${H * scale}px`;
}
window.addEventListener('resize', fit);
fit();

const base = import.meta.env.BASE_URL;
await Promise.all([
  loadAtlas(`${base}assets/0x72/tileset.png`, `${base}assets/0x72/tile_list.txt`),
  document.fonts.load('8px "Press Start 2P"').catch(() => undefined),
]);
resetArtCache();

const game = new Game(ctx, new Input(canvas, W, H));
(window as unknown as { __game: Game }).__game = game;
let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.update(dt);
  game.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
