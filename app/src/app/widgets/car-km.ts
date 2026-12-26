import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CarService } from '../car.service';
import { W } from '../config';
import { HaService } from '../ha.service';
import { addOdometer } from '../lubelogger';

const hu = (n: number) => Math.round(n).toLocaleString('hu-HU');

// today's odometer in one field
@Component({
  selector: 'app-car-km',
  imports: [FormsModule],
  template: `
    <section class="card">
      <h2>{{ w().title }}</h2>
      <form class="car-km" (ngSubmit)="save()">
        <input name="km" inputmode="numeric" aria-label="Mai km-állás" [ngModel]="km()" (ngModelChange)="km.set($event); msg.set('')" [placeholder]="car.lastKm()" />
        <button class="on" type="submit" [disabled]="busy() || !car.log() || !km().trim()">Rögzít</button>
      </form>
      <div role="status">@if (msg()) { <small class="muted">{{ msg() }}</small> }</div>
      @if (error() || car.error(); as e) { <div class="err" role="alert">{{ e }}</div> }
    </section>`,
})
export class CarKmWidget {
  private readonly ha = inject(HaService);
  readonly car = inject(CarService);
  readonly w = input.required<W<'car-km'>>();
  readonly busy = signal(false);
  readonly km = signal('');
  readonly msg = signal('');
  readonly error = signal('');

  constructor() { this.car.attach(); }

  async save() {
    const log = this.car.log();
    if (this.busy() || !log) return;
    this.error.set('');
    this.msg.set('');
    const n = Number(this.km().replace(/\s/g, '')), last = Number(this.car.lastKm());
    if (n < last) return this.error.set(`Kevesebb, mint az utolsó (${hu(last)} km)`);
    // the dashboard can't undo a typo
    if (last && n - last > 5000 && !confirm(`${hu(n - last)} km-rel több, mint az utolsó. Biztosan jó?`)) return;
    this.busy.set(true);
    try {
      await addOdometer(log.id, this.km(), () => this.ha.token());
      this.msg.set(`Rögzítve: ${hu(n)} km`);
      this.km.set('');
      await this.car.load();
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : String(e));
    } finally {
      this.busy.set(false);
    }
  }
}
