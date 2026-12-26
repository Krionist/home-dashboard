import { Component, computed, inject, input } from '@angular/core';
import { CarService } from '../car.service';
import { W } from '../config';
import { carTrends } from '../lubelogger';
import { TrendTile } from './trend-tile';

// km and cost metrics as small line charts
@Component({
  selector: 'app-car-stats',
  imports: [TrendTile],
  template: `
    <section class="card">
      <h2>{{ w().title }}</h2>
      @if (car.error()) { <div class="err">LubeLogger: {{ car.error() }}</div> }
      @if (trends().length) { <div class="car-stats">@for (s of trends(); track s.label) { <app-trend-tile [t]="s" /> }</div> }
      @else if (!car.error()) { <p class="muted">Betöltés…</p> }
    </section>`,
})
export class CarStatsWidget {
  readonly car = inject(CarService);
  readonly w = input.required<W<'car-stats'>>();
  readonly trends = computed(() => { const l = this.car.log(); return l ? carTrends(l, new Date()) : []; });
  constructor() { this.car.attach(); }
}
