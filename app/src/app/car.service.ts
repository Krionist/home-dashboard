import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { CarLog, loadCarLog } from './lubelogger';

// a to-do being turned into a record: the record form completes it in its HA list on save
export interface LogRequest { entity: string; uid: string; summary: string }

// one LubeLogger car shared by the car-* widgets, wherever they are on the page
@Injectable({ providedIn: 'root' })
export class CarService {
  readonly log = signal<CarLog | null>(null);
  readonly error = signal('');
  readonly lastKm = computed(() => String(this.log()?.readings.at(-1)?.km ?? ''));
  readonly request = signal<LogRequest | null>(null);
  readonly forms = signal(0); // mounted record forms; without one a to-do can only be ticked off
  private users = 0;
  private timer?: ReturnType<typeof setInterval>;

  // call from a widget's constructor: polls while at least one is on screen
  attach() {
    if (!this.users++) {
      this.load();
      this.timer = setInterval(() => this.load(), 30 * 60_000);
    }
    inject(DestroyRef).onDestroy(() => { if (!--this.users) clearInterval(this.timer); });
  }

  // a failed fetch keeps the last data
  load() {
    return loadCarLog().then(l => { this.log.set(l); this.error.set(''); }).catch(e => this.error.set(String(e?.message ?? e)));
  }
}
