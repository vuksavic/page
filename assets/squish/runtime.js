const s = (t) => 1 / (1 + Math.exp(-4.2 * (t - 0.5)));
const curve = Uint8ClampedArray.from({ length: 256 }, (_, v) => 10 + 236 * ((s(v / 255) - s(0)) / (s(1) - s(0))) ** 1.15);

export function film(ctx, grain = 18) {
  const img = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const v = curve[Math.round(0.3 * d[i] + 0.55 * d[i + 1] + 0.15 * d[i + 2])];
    d[i] = d[i + 1] = d[i + 2] = v + (Math.random() + Math.random() - 1) * grain * (0.3 + 2.8 * (v / 255) * (1 - v / 255));
  }
  ctx.putImageData(img, 0, 0);
}

// Hover plays draw(p) from 0 to 1 over duration() ms, leaving plays it back. Returns a getter for the current p.
export function animate(canvas, duration, draw) {
  let p = 0;
  let dir = -1;
  let last = 0;
  let running = false;
  const tick = (now) => {
    p = Math.min(1, Math.max(0, p + dir * (last && now - last) / duration()));
    last = now;
    draw(p);
    running = dir > 0 ? p < 1 : p > 0;
    if (running) requestAnimationFrame(tick);
  };
  const go = (d) => {
    dir = d;
    if (running) return;
    running = true;
    last = 0;
    requestAnimationFrame(tick);
  };
  canvas.addEventListener('pointerenter', () => go(1));
  canvas.addEventListener('pointerleave', () => go(-1));
  return () => p;
}
