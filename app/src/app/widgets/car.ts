import { Component, inject, input } from '@angular/core';
import { CarService } from '../car.service';
import { W } from '../config';
import { PriusArt } from './prius-art';

// the car itself with its licence plate; the other car-* widgets hold the numbers
@Component({
  selector: 'app-car',
  imports: [PriusArt],
  template: `
    <section class="card">
      <h2>{{ w().title }}</h2>
      @if (car.error()) { <div class="err">LubeLogger: {{ car.error() }}</div> }
      @if (car.log(); as l) {
        <app-prius-art [plate]="l.plate" />
        <div class="car-id"><span class="plate"><i>H</i>{{ l.plate }}</span><small class="muted">{{ l.name }} · {{ l.year }}</small></div>
      } @else if (!car.error()) { <p class="muted">Betöltés…</p> }
    </section>`,
})
export class CarWidget {
  readonly car = inject(CarService);
  readonly w = input.required<W<'car'>>();
  constructor() { this.car.attach(); }
}
