import { Component, computed, inject, signal } from '@angular/core';
import { EditService } from './edit.service';
import { Fireworks } from './fireworks';
import { HolidayClock, hms, partyOf } from './holiday';

// New Year's Eve countdown: a corner pill, full screen for the last minute, fireworks and a greeting at midnight; tap to close
@Component({
  selector: 'app-new-year',
  imports: [Fireworks],
  template: `
    @if (!ed.on() && party(); as p) {
      @if (p.phase === 'wait') {
        <div class="ny-pill" role="timer">🎆 Újévig <b>{{ hms(p.left) }}</b></div>
      } @else if (!closed()) {
        <div class="ny" (click)="closed.set(true)">
          @if (p.phase === 'final') {
            @for (n of [p.left]; track n) { <div class="ny-num" [class.last]="n <= 10">{{ n }}</div> }
          } @else {
            <app-fireworks finale />
            <div class="ny-happy" role="status"><b>{{ p.year }}</b>Boldog új évet!</div>
          }
        </div>
      }
    }`,
})
export class NewYear {
  readonly ed = inject(EditService);
  private readonly clock = inject(HolidayClock);
  readonly party = computed(() => partyOf(this.clock.now()), { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) });
  readonly closed = signal(false);
  readonly hms = hms;
}
