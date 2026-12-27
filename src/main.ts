import '@fontsource/press-start-2p';
import './style.css';
import { Game, H, W } from './game/game';
import { Input } from './game/input';
import { loadAtlas } from './render/sprites';
import { resetArtCache } from './game/art';
import { createItem } from './logic/items';

const canvas = document.querySelector<HTMLCanvasElement>('#game');
if (!canvas) throw new Error('Canvas missing');
const ctx = canvas.getContext('2d');
if (!ctx) throw new Error('Canvas 2D is not supported');

let game: Game | null = null;
let pixelScale = 1;

/** The canvas uses the real screen resolution so text and sprites stay sharp. */
const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
function fit(): void {
  // phones fill the whole screen (any scale); on a computer whole steps keep the pixels even
  const fill = Math.min(window.innerWidth / W, window.innerHeight / H);
  const scale = coarse ? Math.max(0.5, fill) : Math.max(1, Math.floor(fill));
  const dpr = window.devicePixelRatio || 1;
  pixelScale = scale * dpr;
  canvas!.width = Math.round(W * pixelScale);
  canvas!.height = Math.round(H * pixelScale);
  canvas!.style.width = `${W * scale}px`;
  canvas!.style.height = `${H * scale}px`;
  if (game) game.pixelScale = pixelScale;
}
window.addEventListener('resize', fit);
fit();

const base = import.meta.env.BASE_URL;
await Promise.all([
  loadAtlas(`${base}assets/0x72/tileset.png`, `${base}assets/0x72/tile_list.txt`),
  document.fonts.load('8px "Press Start 2P"').catch(() => undefined),
]);
resetArtCache();

game = new Game(ctx, new Input(canvas, W, H));
game.pixelScale = pixelScale;
(window as unknown as { __game: Game }).__game = game;
// browsers allow audio only after a user gesture
const unlockAudio = () => game?.audio.unlock();
window.addEventListener('keydown', unlockAudio);
window.addEventListener('mousedown', unlockAudio);
window.addEventListener('touchstart', unlockAudio);
// on a phone the first touch goes full screen and turns the game sideways where the browser allows it
window.addEventListener('touchend', () => {
  if (document.fullscreenElement || !document.documentElement.requestFullscreen) return;
  document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    .then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape'))
    .catch(() => undefined);
}, { once: true });
(window as unknown as { __items: unknown }).__items = { createItem };
let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game!.update(dt);
  game!.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
