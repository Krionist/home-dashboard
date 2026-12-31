import { Component, computed, inject, signal } from '@angular/core';
import { EditService } from './edit.service';
import { Fireworks } from './fireworks';
import { HolidayClock, NEAR, hms, partyOf } from './holiday';

// New Year's Eve countdown: a corner pill, a big banner above the widgets for the last two hours, full screen for the
// last minute, then the year rolls over with fireworks and confetti; tap closes the current full-screen phase
@Component({
  selector: 'app-new-year',
  imports: [Fireworks],
  template: `
    @if (!ed.on() && party(); as p) {
      @switch (p.phase) {
        @case ('wait') { <div class="ny-pill" role="timer">🎆 Újévig <b>{{ hms(p.left) }}</b></div> }
        @case ('near') {
          <section class="ny-hero ny-frame" [class.hot]="p.left <= 600">
            <app-fireworks [finale]="p.left <= 600" />
            <div class="ny-top"><span>{{ p.year - 1 }}</span><i>➜</i><b>{{ p.year }}</b></div>
            <div class="ny-time" role="timer" [attr.aria-label]="'Újévig ' + hms(p.left)">
              @for (u of units(p.left); track u.label) {
                <!-- a changed digit is a new element, so it flips in -->
                <div aria-hidden="true"><span>@for (c of u.digits; track $index) { @for (x of [c]; track x) { <b>{{ x }}</b> } }</span><small>{{ u.label }}</small></div>
              }
            </div>
            <div class="ny-bar"><i [style.width.%]="100 - (p.left / NEAR) * 100"></i></div>
          </section>
        }
        @case ('final') {
          @if (closed() !== p.phase) {
            <div class="ny ny-frame" [class.hot]="p.left <= 10" (click)="closed.set(p.phase)">
              <svg class="ny-ring" viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="46" /><circle class="run" cx="50" cy="50" r="46" pathLength="60" [style.stroke-dashoffset]="60 - p.left" />
              </svg>
              @for (n of [p.left]; track n) {
                @if (n <= 10) { <i class="ny-wave"></i> }
                <div class="ny-num" [class.last]="n <= 10">{{ n }}</div>
              }
            </div>
          }
        }
        @case ('happy') {
          @if (closed() !== p.phase) {
            <div class="ny ny-frame hot" (click)="closed.set(p.phase)">
              <app-fireworks finale />
              @for (c of confetti; track $index) { <i class="ny-conf" [style]="c"></i> }
              <i class="ny-wave"></i><i class="ny-wave late"></i>
              <div class="ny-happy" role="status" [attr.aria-label]="p.year + ' Boldog új évet!'">
                <b>@for (d of roll(p.year); track $index) { <span [class.roll]="d.from !== d.to"><i>{{ d.to }}</i>@if (d.from !== d.to) { <i class="old">{{ d.from }}</i> }</span> }</b>
                <em>Boldog új évet! 🥂</em>
              </div>
              <div class="ny-flash"></div>
            </div>
          }
        }
      }
    }`,
})
export class NewYear {
  readonly ed = inject(EditService);
  private readonly clock = inject(HolidayClock);
  readonly party = computed(() => partyOf(this.clock.now()), { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) });
  readonly closed = signal(''); // the phase tapped away: closing the last minute must not hide midnight
  readonly hms = hms;
  readonly NEAR = NEAR;
  readonly units = (left: number) => hms(left).split(':').map((digits, i) => ({ digits: [...digits], label: ['óra', 'perc', 'mp'][i] }));
  // digits of the new year next to those of the old one
  readonly roll = (year: number) => [...String(year)].map((to, i) => ({ to, from: String(year - 1)[i] }));
  readonly confetti = Array.from({ length: 60 }, (_, i) => {
    const r = Math.random;
    return `left:${r() * 100}%;width:${6 + r() * 7}px;height:${9 + r() * 10}px;background:hsl(${(i * 47) % 360} 95% 62%);--dx:${r() * 240 - 120}px;animation-duration:${3.5 + r() * 4}s;animation-delay:${.4 + r() * 5}s`;
  });
}
