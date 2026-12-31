import { afterNextRender, booleanAttribute, Component, DestroyRef, ElementRef, inject, input, viewChild } from '@angular/core';

interface Spark { x: number; y: number; vx: number; vy: number; life: number; max: number; hue: number; rocket?: boolean }

// canvas fireworks filling the parent; `finale` = midnight, otherwise a rocket every few seconds
@Component({ selector: 'app-fireworks', template: `<canvas #c aria-hidden="true"></canvas>` })
export class Fireworks {
  readonly finale = input(false, { transform: booleanAttribute });
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('c');

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const el = this.canvas().nativeElement, g = el.getContext('2d');
      if (!g) return;
      let sparks: Spark[] = [], next = 0, last = performance.now(), id = 0;
      const launch = (W: number, H: number) => {
        const top = H * (.12 + Math.random() * .33); // the speed that runs out at `top`
        sparks.push({ x: W * (.08 + Math.random() * .84), y: H, vx: (Math.random() - .5) * 60, vy: -Math.sqrt(2 * 260 * (H - top)), life: 9, max: 9, hue: Math.random() * 360, rocket: true });
      };
      const burst = (s: Spark, H: number) => {
        const n = this.finale() ? 90 : 60, speed = H * (.2 + Math.random() * .16), second = Math.random() < .4 ? 40 + Math.random() * 140 : 0;
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2, v = speed * Math.sqrt(Math.random()), max = 1.1 + Math.random() * 1.1;
          sparks.push({ x: s.x, y: s.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: max, max, hue: s.hue + (i % 2 ? second : 0) });
        }
      };
      const frame = (t: number) => {
        id = requestAnimationFrame(frame);
        const dt = Math.min(.05, (t - last) / 1000), W = el.clientWidth, H = el.clientHeight; // clamped: a hidden tab pauses the frames
        last = t;
        if (!W) return; // display: none (eco tablet banner)
        if (el.width !== W || el.height !== H) { el.width = W; el.height = H; }
        g.clearRect(0, 0, W, H);
        if ((next -= dt) <= 0) { launch(W, H); next = this.finale() ? .15 + Math.random() * .35 : 1.5 + Math.random() * 3; }
        g.globalCompositeOperation = 'lighter';
        g.lineCap = 'round';
        const now = sparks;
        sparks = [];
        for (const s of now) {
          const drag = s.rocket ? 1 : Math.exp(-1.5 * dt);
          s.vx *= drag;
          s.vy = s.vy * drag + (s.rocket ? 260 : 90) * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.life -= dt;
          if (s.rocket && s.vy >= -20) { burst(s, H); continue; }
          if (s.life <= 0) continue;
          const k = s.life / s.max;
          g.strokeStyle = s.rocket ? '#ffd9a0b0' : `hsl(${s.hue} 100% ${55 + 30 * k}% / ${Math.min(1, k * 1.6)})`;
          g.lineWidth = s.rocket ? 2 : 1 + 1.6 * k;
          g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - s.vx * .07, s.y - s.vy * .07); g.stroke();
          sparks.push(s);
        }
      };
      id = requestAnimationFrame(frame);
      destroy.onDestroy(() => cancelAnimationFrame(id));
    });
  }
}
