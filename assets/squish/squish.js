import { film, animate } from './runtime.js';

if (new URLSearchParams(location.search).has('tune')) import('./tune.js');
else document.querySelectorAll('canvas.face').forEach(async (canvas) => {
  const grain = 'film' in canvas.dataset;
  const n = Number(canvas.dataset.frames);
  const cols = Math.ceil(Math.sqrt(n));
  const duration = Number(canvas.dataset.duration) || 700;
  const sprite = new Image();
  sprite.src = canvas.dataset.sprite;
  await sprite.decode();
  const s = sprite.naturalWidth / cols;
  [canvas.width, canvas.height] = [s, s];
  const ctx = canvas.getContext('2d', { willReadFrequently: grain });

  const draw = (p) => {
    const k = Math.round(p * (n - 1));
    ctx.clearRect(0, 0, s, s);
    ctx.drawImage(sprite, (k % cols) * s, Math.floor(k / cols) * s, s, s, 0, 0, s, s);
    if (grain) film(ctx);
  };
  animate(canvas, () => duration, draw);
  draw(0);
});
