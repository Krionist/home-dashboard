import { Component, computed, DestroyRef, effect, ElementRef, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CarService, LogRequest } from '../car.service';
import { W } from '../config';
import { HaService } from '../ha.service';
import { addRecord, Kind, KINDS, localDay, matches, RecordForm } from '../lubelogger';
import { complete } from './todo-due';

const PAGE = 12;
const hu = (n: number) => Math.round(n).toLocaleString('hu-HU');

// every LubeLogger record in one filterable list, with a form to add one
@Component({
  selector: 'app-car-log',
  imports: [FormsModule],
  template: `
    <section class="card">
      <h2>{{ w().title }}</h2>
      @if (car.error()) { <div class="err">LubeLogger: {{ car.error() }}</div> }
      @if (todoError()) { <div class="err" role="alert">{{ todoError() }}</div> }
      @if (car.log()) {
        <div class="car-bar">
          <button [class.on]="!filter()" [attr.aria-pressed]="!filter()" (click)="show('')">Mind</button>
          @for (k of kinds; track k) { <button [class.on]="filter() === k" [attr.aria-pressed]="filter() === k" (click)="show(k)">{{ KINDS[k] }}</button> }
          <button class="car-new" [attr.aria-expanded]="!!form()" (click)="toggleForm()">{{ form() ? 'Mégse' : '＋ Új' }}</button>
        </div>

        @if (form(); as f) {
          <form class="car-form" (ngSubmit)="save(f)">
            <label>Típus<select name="kind" [(ngModel)]="f.kind">@for (k of kinds; track k) { <option [value]="k">{{ KINDS[k] }}</option> }</select></label>
            <label>Dátum<input name="date" type="date" [(ngModel)]="f.date" /></label>
            @if (f.kind !== 'tax') { <label>Km-állás<input name="km" inputmode="numeric" [(ngModel)]="f.km" [placeholder]="car.lastKm()" /></label> }
            <label>Összeg (Ft)<input name="cost" inputmode="decimal" [(ngModel)]="f.cost" /></label>
            @if (f.kind === 'gas') {
              <label>Liter<input name="liters" inputmode="decimal" [(ngModel)]="f.liters" /></label>
              <label class="car-chk"><input name="full" type="checkbox" [(ngModel)]="f.full" />Tele tank</label>
              <label class="car-chk"><input name="missed" type="checkbox" [(ngModel)]="f.missed" />Előtte kimaradt egy tankolás</label>
            } @else { <label class="wide">Leírás<input name="text" [(ngModel)]="f.text" /></label> }
            <label class="wide">Megjegyzés<textarea name="notes" rows="2" [(ngModel)]="f.notes"></textarea></label>
            @if (closing(); as c) { <small class="wide muted">Mentéskor a „{{ c.summary }}” teendő kész lesz a Vikunjában.</small> }
            <div class="wide car-save">
              <button class="on" type="submit" [disabled]="busy()">{{ busy() ? 'Mentés…' : 'Mentés' }}</button>
              @if (formError()) { <span class="err" role="alert">{{ formError() }}</span> }
            </div>
          </form>
        }

        <input class="search car-search" type="search" #q [value]="query()" (input)="query.set(q.value); limit.set(PAGE)" placeholder="Keresés: leírás, megjegyzés, dátum, összeg…" aria-label="Keresés a bejegyzésekben" />
        <small class="muted" role="status">{{ rows().length }} bejegyzés · {{ total() }} Ft</small>
        @for (r of rows().slice(0, limit()); track r.key) {
          <div class="car-rec">
            <time class="muted">{{ r.date.replaceAll('-', '.') }}</time>
            <span [class]="'chip k-' + r.kind"><i></i>{{ KINDS[r.kind] }}</span>
            <span class="car-text">{{ r.text }}@if (r.notes) { <small class="muted">{{ r.notes }}</small> }</span>
            <span class="val muted">{{ r.km ? hu(r.km) + ' km' : '' }}</span>
            <span class="val">{{ hu(r.cost) }} Ft</span>
          </div>
        } @empty { <p class="muted">{{ query().trim() ? 'Nincs találat' : 'Nincs bejegyzés' }}</p> }
        @if (rows().length > limit()) { <button class="more" (click)="limit.set(rows().length)">+{{ rows().length - limit() }} további</button> }
      } @else if (!car.error()) { <p class="muted">Betöltés…</p> }
    </section>`,
})
export class CarLogWidget {
  private readonly ha = inject(HaService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly car = inject(CarService);
  readonly w = input.required<W<'car-log'>>();
  readonly KINDS = KINDS;
  readonly PAGE = PAGE;
  readonly kinds = Object.keys(KINDS) as Kind[];
  readonly hu = hu;
  readonly filter = signal<Kind | ''>('');
  readonly query = signal('');
  readonly limit = signal(PAGE);
  readonly form = signal<RecordForm | null>(null);
  readonly formError = signal('');
  readonly todoError = signal('');
  readonly busy = signal(false);
  readonly closing = this.car.request; // to-do the open form will complete

  readonly rows = computed(() => (this.car.log()?.records ?? []).filter(r => (!this.filter() || r.kind === this.filter()) && matches(r, this.query())));
  readonly total = computed(() => hu(this.rows().reduce((s, r) => s + r.cost, 0)));

  constructor() {
    this.car.attach();
    this.car.forms.update(n => n + 1);
    inject(DestroyRef).onDestroy(() => { this.car.forms.update(n => n - 1); this.closing.set(null); });
    effect(() => { const r = this.closing(); if (r) untracked(() => this.prefill(r)); });
  }

  show(k: Kind | '') {
    this.filter.set(k);
    this.limit.set(PAGE);
  }

  toggleForm() {
    this.formError.set('');
    this.closing.set(null);
    this.form.update(f => f ? null : this.blank());
  }

  private blank(): RecordForm {
    return { kind: this.filter() || 'service', date: localDay(new Date()), km: '', cost: '', text: '', liters: '', full: true, missed: false, notes: '' };
  }

  private prefill(r: LogRequest) {
    this.formError.set('');
    this.todoError.set('');
    this.form.set({ ...this.blank(), km: this.car.lastKm(), text: r.summary });
    setTimeout(() => this.host.nativeElement.querySelector('.car-form')?.scrollIntoView({ block: 'center' }));
  }

  async save(f: RecordForm) {
    const log = this.car.log();
    if (this.busy() || !log) return;
    this.busy.set(true);
    this.formError.set('');
    this.todoError.set('');
    const c = this.closing();
    try {
      await addRecord(log.id, f, () => this.ha.token());
      this.form.set(null); // saved: a failure below must not invite a second submit
      this.closing.set(null);
      if (c) await complete(this.ha, c.entity, c.uid).catch(e => this.todoError.set(`A bejegyzés mentve, de a teendő nem zárult le: ${e?.message ?? e}`));
      await this.car.load();
    } catch (e) {
      this.formError.set(e instanceof Error ? e.message : String(e));
    } finally {
      this.busy.set(false);
    }
  }
}
