import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { CarService } from '../car.service';
import { W } from '../config';
import { HaService } from '../ha.service';
import { complete, dueLabel, dueSoon, Item, openItems } from './todo-due';

export type CarTodo = { uid: string; summary: string; due: string; days: number | null }; // days: null = no due date

// every open item: dated ones first, soonest on top, then the rest in the list's own order
export function carTodos(items: Item[], now = new Date()): CarTodo[] {
  return [
    ...dueSoon({ '': items }, Infinity, now).map(d => ({ uid: d.uid, summary: d.summary, due: dueLabel(d), days: d.days })),
    ...items.filter(t => !t.due && t.status !== 'completed').map(t => ({ uid: t.uid, summary: t.summary, due: '', days: null })),
  ];
}

// the car's to-do list (a Vikunja project through HA): tick one off, or turn it into a LubeLogger record
@Component({
  selector: 'app-car-todo',
  template: `
    <section class="card">
      <h2>{{ w().title }}</h2>
      @if (error()) { <div class="err" role="alert">{{ error() }}</div> }
      @for (t of items(); track t.uid) {
        <div class="car-todo" [class.on]="car.request()?.uid === t.uid" [class.late]="t.days !== null && t.days < 0" [class.today]="t.days === 0">
          <button class="chk" (click)="done(t.uid)" [attr.aria-label]="'Kész: ' + t.summary" title="Kész"></button>
          <span>{{ t.summary }}@if (t.due) { <small>{{ t.due }}</small> }</span>
          @if (car.forms()) { <button class="car-todo-log" (click)="log(t)" [attr.aria-label]="'Bejegyzés ebből: ' + t.summary" title="Bejegyzés a LubeLoggerbe, mentéskor kész">＋</button> }
        </div>
      } @empty { @if (!error()) { <p class="muted">{{ loaded() ? 'Nincs teendő' : 'Betöltés…' }}</p> } }
    </section>`,
})
export class CarTodoWidget {
  private readonly ha = inject(HaService);
  readonly car = inject(CarService);
  readonly w = input.required<W<'car-todo'>>();
  private readonly entity = computed(() => this.w().entity);
  readonly items = signal<CarTodo[]>([]);
  readonly loaded = signal(false);
  readonly error = signal('');
  // changes when HA (re)connects or the list gains, loses or edits an item
  private readonly version = computed(() => { const e = this.ha.entities()[this.entity()]; return this.ha.connected() && e ? e.state + e.last_updated : ''; });

  constructor() {
    effect(() => { if (this.version()) untracked(() => this.load()); });
  }

  log(t: CarTodo) {
    this.car.request.set({ entity: this.entity(), uid: t.uid, summary: t.summary });
  }

  // when HA refuses, the item is back on the list with an error
  async done(uid: string) {
    this.items.update(xs => xs.filter(x => x.uid !== uid));
    try {
      await complete(this.ha, this.entity(), uid);
      this.error.set('');
    } catch (e) {
      await this.load();
      this.error.set(`Nem sikerült lezárni: ${(e as Error)?.message ?? e}`);
    }
  }

  private async load() {
    try {
      this.items.set(carTodos((await openItems(this.ha, [this.entity()]))[this.entity()] ?? []));
      this.loaded.set(true);
      this.error.set('');
    } catch (e) { this.error.set(`Vikunja: ${(e as Error)?.message ?? e}`); } // keeps the last list
  }
}
