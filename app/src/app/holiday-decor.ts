import { Component, computed, input } from '@angular/core';
import { Fireworks } from './fireworks';
import { Holiday } from './holiday';
import { ground, rng } from './landscape';

const r = rng(211);
// spots on the meadow, far ones first so near ones overlap them
const spots = (n: number) => Array.from({ length: n }, (_, i) => {
  const x = Math.round(40 + ((i + r() * .8) / n) * 1520), d = r();
  return { x, y: Math.round(ground(x) + 25 + d * 130), s: +(.7 + d * .8).toFixed(2), k: i };
}).sort((a, b) => a.y - b.y);

const FLAGS: Partial<Record<Holiday, string[]>> = {
  national: ['#ce2939', '#f4f4f0', '#477050'], august20: ['#ce2939', '#f4f4f0', '#477050'], mayday: ['#f2b134', '#e8505b', '#4aa8ff', '#6cc070', '#c58be8'],
};
// four swags of pennants along the top edge
const PENNANTS = Array.from({ length: 48 }, (_, i) => {
  const t = (i % 12 + .5) / 12;
  return { x: Math.floor(i / 12) * 400 + t * 400, y: 4 + 240 * t * (1 - t), rot: Math.atan((240 * (1 - 2 * t)) / 400) * 57.3 };
});

// what a holiday adds to the background landscape, in its 1600x1000 coordinates
@Component({
  selector: 'app-holiday-decor',
  imports: [Fireworks],
  template: `
    @if (kind() === 'newyear' || (kind() === 'august20' && !day())) { <app-fireworks /> }
    @if (flags(); as colours) {
      <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMin slice">
        @for (x of [0, 400, 800, 1200]; track x) { <path [attr.d]="'M' + x + ' 4q200 120 400 0'" fill="none" stroke="#d8d2c4" stroke-width="2" /> }
        @for (p of PENNANTS; track $index) { <path d="M-14 0H14L0 34Z" [attr.fill]="colours[$index % colours.length]" [attr.transform]="'translate(' + p.x + ' ' + p.y + ') rotate(' + p.rot + ')'" /> }
      </svg>
    }
    @switch (kind()) {
      @case ('christmas') {
        <!-- same class as the tree, so the lights sway with it -->
        <svg class="tree" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
          @for (d of lights(); track $index) {
            <g class="lamp" fill="none" stroke-linecap="round" [attr.stroke]="LAMPS[$index]" [style.animation-delay.s]="$index * -.9"><path [attr.d]="d" stroke-width="20" opacity=".22" /><path [attr.d]="d" stroke-width="7" /></g>
          }
          <path d="M0-26 6-8 25-8 10 3 15 21 0 10-15 21-10 3-25-8-6-8Z" fill="#ffe08a" stroke="#fff6d0" stroke-width="2" [attr.transform]="'translate(' + top()[0] + ' ' + top()[1] + ')'" />
        </svg>
        <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
          @for (g of GIFTS; track $index) {
            <g [attr.transform]="'translate(' + g.x + ' ' + g.y + ')'">
              <rect [attr.width]="g.w" [attr.height]="g.h" rx="3" [attr.fill]="g.c" /><path [attr.d]="'M' + g.w / 2 + ' 0v' + g.h + 'M0 ' + g.h / 2 + 'h' + g.w" [attr.stroke]="g.r" stroke-width="6" />
              <path [attr.d]="'M' + g.w / 2 + ' 0c-22-22-26 2 0 0c22-22 26 2 0 0'" fill="none" [attr.stroke]="g.r" stroke-width="4" />
            </g>
          }
        </svg>
      }
      @case ('easter') {
        <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
          @for (q of SPOTS; track q.k) {
            <g [attr.transform]="'translate(' + q.x + ' ' + q.y + ') rotate(' + (q.k * 37 % 50 - 25) + ') scale(' + q.s + ')'">
              <path d="M0-22C11-22 16-4 16 4A16 15 0 0 1-16 4C-16-4-11-22 0-22Z" [attr.fill]="EGGS[q.k % EGGS.length]" />
              <path d="M-15 0l5-5 5 5 5-5 5 5 5-5 5 5M-14 9H14" fill="none" stroke="#fffbe8" stroke-width="2.5" />
            </g>
          }
        </svg>
      }
      @case ('halloween') {
        <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
          @for (q of SPOTS; track q.k) {
            @if (q.k % 2) {
              <g [attr.transform]="'translate(' + q.x + ' ' + q.y + ') scale(' + q.s * 1.3 + ')'">
                <path d="M-2-22q0-10 7-13l3 4q-5 3-4 9Z" fill="#4d6b2c" /><ellipse rx="32" ry="24" fill="#c85a12" /><ellipse rx="19" ry="24" fill="#e2701a" /><ellipse rx="8" ry="24" fill="#f0852c" />
                <path class="glow" d="M-17-4l6-9 6 9ZM5-4l6-9 6 9ZM-20 5l7 4 5-3 5 4 5-4 5 4 5-4 8-1Q12 18 0 18T-20 5Z" fill="#ffd75a" [style.animation-delay.s]="q.k * -.7" />
              </g>
            }
          }
          @for (b of BATS; track $index) {
            <g class="bat" [style.--y.px]="b.y" [style.--s]="b.s" [style.animation-duration.s]="b.dur" [style.animation-delay.s]="b.delay"><path d="M0-4 3-9 5-3Q16-16 34-10 26-6 27 3 19-1 14 6 8 2 0 11-8 2-14 6-19-1-27 3-26-6-34-10-16-16-5-3L-3-9Z" fill="#07070c" /></g>
          }
        </svg>
      }
      @case ('allsaints') {
        <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
          <defs><radialGradient id="candle"><stop offset="0" stop-color="#ffc060" stop-opacity=".6" /><stop offset="1" stop-color="#ff8a30" stop-opacity="0" /></radialGradient></defs>
          @for (q of SPOTS; track q.k) {
            <g [attr.transform]="'translate(' + q.x + ' ' + q.y + ') scale(' + q.s + ')'">
              <circle class="glow" cy="-8" r="60" fill="url(#candle)" [style.animation-delay.s]="q.k * -.7" />
              <rect x="-9" y="-14" width="18" height="28" rx="3" [attr.fill]="q.k % 3 ? '#a3202a' : '#e8dcc0'" /><path d="M0-32q9 11 0 17-9-6 0-17Z" fill="#ffe28a" />
            </g>
          }
        </svg>
      }
      @case ('valentine') {
        <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
          @for (h of HEARTS; track $index) {
            <g class="heart" [style.--x.px]="h.x" [style.--s]="h.s" [style.animation-duration.s]="h.dur" [style.animation-delay.s]="h.delay"><path d="M0 14C-26-4-14-20 0-8 14-20 26-4 0 14Z" [attr.fill]="$index % 2 ? '#e8456b' : '#ff9ab0'" /></g>
          }
        </svg>
      }
    }`,
})
export class HolidayDecor {
  readonly kind = input.required<Holiday>();
  readonly day = input(false); // daylight
  readonly ends = input.required<[number, number][]>(); // twig ends of the tree
  readonly flags = computed(() => FLAGS[this.kind()]);
  readonly top = computed(() => this.ends().reduce((a, b) => (b[1] < a[1] ? b : a)));
  // ~200 bulbs in four colours, one path each: a zero-length line with round caps is a dot
  readonly lights = computed(() => {
    const step = Math.max(1, Math.floor(this.ends().length / 200)), out = LAMPS.map(() => '');
    this.ends().filter((_, i) => i % step === 0).forEach(([x, y], i) => (out[i % out.length] += `M${x.toFixed(1)} ${y.toFixed(1)}h0`));
    return out;
  });
  readonly LAMPS = LAMPS;
  readonly PENNANTS = PENNANTS;
  readonly SPOTS = spots(16);
  readonly EGGS = ['#e8505b', '#4aa8ff', '#f2b134', '#6cc070', '#c58be8'];
  readonly GIFTS = [
    { x: 372, y: 722, w: 54, h: 44, c: '#b3202c', r: '#f3d27a' }, { x: 508, y: 716, w: 66, h: 52, c: '#1f6b46', r: '#f4f0e4' }, { x: 556, y: 742, w: 42, h: 34, c: '#d9a63a', r: '#a01c28' },
  ];
  readonly BATS = Array.from({ length: 7 }, (_, i) => ({ y: 90 + ((i * 137) % 380), s: .6 + (i % 3) * .35, dur: 19 + (i * 5) % 14, delay: -i * 4.3 }));
  readonly HEARTS = Array.from({ length: 22 }, (_, i) => ({ x: 40 + ((i * 397) % 1520), s: .7 + (i % 4) * .4, dur: 16 + (i * 7) % 13, delay: -i * 1.9 }));
}
const LAMPS = ['#ffcf5a', '#ff5a5f', '#5fb4ff', '#6fe08f'];
