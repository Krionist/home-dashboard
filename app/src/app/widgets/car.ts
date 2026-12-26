import { Component, computed, DestroyRef, ElementRef, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { W } from '../config';
import { HaService } from '../ha.service';
import { poll } from '../poll';
import { addOdometer, addRecord, CarLog, carStats, closeReminder, FullReminder, Kind, KINDS, loadCarLog, localDay, nextReminder, RecordForm, toPayload } from '../lubelogger';
import { PriusArt } from './prius-art';

const PAGE = 12;
const hu = (n: number) => Math.round(n).toLocaleString('hu-HU');

// LubeLogger car tab: figure + plate + metrics, quick odometer entry, reminders to close,
// then every record in one list with an add form
@Component({
  selector: 'app-car',
  imports: [FormsModule, PriusArt],
  template: `
    <section class="card car-fig">
      <h2>{{ w().title }}</h2>
      @if (error()) { <div class="err">LubeLogger: {{ error() }}</div> }
      @if (log(); as l) {
        <app-prius-art [plate]="l.plate" />
        <div class="car-id"><span class="plate"><i>H</i>{{ l.plate }}</span><small class="muted">{{ l.name }} · {{ l.year }}</small></div>
        <div class="car-stats">
          @for (s of stats(); track s.label) {
            <div [title]="s.hint"><b class="val">{{ s.value }}<small> {{ s.unit }}</small></b><small class="muted">{{ s.label }}</small></div>
          }
        </div>
      } @else if (!error()) { <p class="muted">Betöltés…</p> }
    </section>

    @if (log(); as l) {
      <div class="car-side">
        <section class="card">
          <h2>Km-állás</h2>
          <form class="car-km" (ngSubmit)="saveKm()">
            <input name="km" inputmode="numeric" aria-label="Mai km-állás" [ngModel]="km()" (ngModelChange)="km.set($event); kmMsg.set('')" [placeholder]="lastKm()" />
            <button class="on" type="submit" [disabled]="busy() || !km().trim()">Rögzít</button>
          </form>
          <div role="status">@if (kmMsg()) { <small class="muted">{{ kmMsg() }}</small> }</div>
          @if (kmError()) { <div class="err" role="alert">{{ kmError() }}</div> }
        </section>
        <section class="card">
          <h2>Teendők</h2>
          @if (remError()) { <div class="err" role="alert">{{ remError() }}</div> }
          @for (r of l.reminders; track r.raw.id) {
            <div class="car-rem" [class.on]="closing()?.r?.id === r.raw.id">
              <span [title]="r.raw.notes ?? ''"><b>{{ r.text }}</b><small [class]="'l-' + r.lvl">{{ r.due }}</small></span>
              <button (click)="done(r.raw)" [disabled]="busy()" [attr.aria-label]="'Kész: ' + r.text">Kész</button>
            </div>
          } @empty { <p class="muted">Nincs teendő</p> }
        </section>
      </div>
      <section class="card car-log">
        <h2>Bejegyzések</h2>
        <div class="car-bar">
          <button [class.on]="!filter()" [attr.aria-pressed]="!filter()" (click)="show('')">Mind</button>
          @for (k of kinds; track k) { <button [class.on]="filter() === k" [attr.aria-pressed]="filter() === k" (click)="show(k)">{{ KINDS[k] }}</button> }
          <button class="car-new" [attr.aria-expanded]="!!form()" (click)="toggleForm()">{{ form() ? 'Mégse' : '＋ Új' }}</button>
        </div>

        @if (form(); as f) {
          <form class="car-form" (ngSubmit)="save(f)">
            <label>Típus<select name="kind" [(ngModel)]="f.kind">@for (k of kinds; track k) { <option [value]="k">{{ KINDS[k] }}</option> }</select></label>
            <label>Dátum<input name="date" type="date" [(ngModel)]="f.date" /></label>
            @if (f.kind !== 'tax') { <label>Km-állás<input name="km" inputmode="numeric" [(ngModel)]="f.km" [placeholder]="lastKm()" /></label> }
            <label>Összeg (Ft)<input name="cost" inputmode="decimal" [(ngModel)]="f.cost" /></label>
            @if (f.kind === 'gas') {
              <label>Liter<input name="liters" inputmode="decimal" [(ngModel)]="f.liters" /></label>
              <label class="car-chk"><input name="full" type="checkbox" [(ngModel)]="f.full" />Tele tank</label>
              <label class="car-chk"><input name="missed" type="checkbox" [(ngModel)]="f.missed" />Előtte kimaradt egy tankolás</label>
            } @else { <label class="wide">Leírás<input name="text" [(ngModel)]="f.text" /></label> }
            <label class="wide">Megjegyzés<textarea name="notes" rows="2" [(ngModel)]="f.notes"></textarea></label>
            @if (closing(); as c) {
              @if (c.r.userMetric !== 'Odometer') { <label>Következő dátum<input name="ndate" type="date" [(ngModel)]="c.date" /></label> }
              @if (c.r.userMetric !== 'Date') { <label>Következő km<input name="nkm" inputmode="numeric" [(ngModel)]="c.km" /></label> }
              <small class="wide muted">„{{ c.r.description }}” lezárása: {{ c.date || c.km.trim() ? 'mentéskor a következő esedékességre ugrik.' : 'következő esedékesség nélkül mentéskor törlődik a teendők közül.' }}</small>
            }
            <div class="wide car-save">
              <button class="on" type="submit" [disabled]="busy()">{{ busy() ? 'Mentés…' : 'Mentés' }}</button>
              @if (formError()) { <span class="err" role="alert">{{ formError() }}</span> }
            </div>
          </form>
        }

        <small class="muted">{{ rows().length }} bejegyzés · {{ total() }} Ft</small>
        @for (r of rows().slice(0, limit()); track r.key) {
          <div class="car-rec">
            <time class="muted">{{ r.date.replaceAll('-', '.') }}</time>
            <span [class]="'chip k-' + r.kind"><i></i>{{ KINDS[r.kind] }}</span>
            <span class="car-text">{{ r.text }}@if (r.notes) { <small class="muted">{{ r.notes }}</small> }</span>
            <span class="val muted">{{ r.km ? hu(r.km) + ' km' : '' }}</span>
            <span class="val">{{ hu(r.cost) }} Ft</span>
          </div>
        } @empty { <p class="muted">Nincs bejegyzés</p> }
        @if (rows().length > limit()) { <button class="more" (click)="limit.set(rows().length)">+{{ rows().length - limit() }} további</button> }
      </section>
    }`,
})
export class CarWidget {
  private readonly ha = inject(HaService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly w = input.required<W<'car'>>();
  readonly KINDS = KINDS;
  readonly kinds = Object.keys(KINDS) as Kind[];
  readonly hu = hu;
  readonly log = signal<CarLog | null>(null);
  readonly error = signal('');
  readonly filter = signal<Kind | ''>('');
  readonly limit = signal(PAGE);
  readonly form = signal<RecordForm | null>(null);
  readonly formError = signal('');
  readonly busy = signal(false);
  readonly km = signal('');
  readonly kmMsg = signal('');
  readonly kmError = signal('');
  readonly remError = signal('');
  readonly closing = signal<{ r: FullReminder; date: string; km: string } | null>(null); // reminder the open form will close

  readonly rows = computed(() => (this.log()?.records ?? []).filter(r => !this.filter() || r.kind === this.filter()));
  readonly total = computed(() => hu(this.rows().reduce((s, r) => s + r.cost, 0)));
  readonly lastKm = computed(() => String(this.log()?.readings.at(-1)?.km ?? ''));
  readonly stats = computed(() => {
    const l = this.log();
    if (!l) return [];
    const s = carStats(l, new Date()), approx = 'a bejegyzések óraállásaiból becsülve', cost = 'vételár nélkül';
    return [
      { label: 'km-óra', value: hu(s.km), unit: 'km', hint: 'utolsó rögzített állás' },
      { label: '30 nap', value: '+' + hu(s.km30), unit: 'km', hint: approx },
      { label: 'idén', value: '+' + hu(s.kmYear), unit: 'km', hint: approx },
      { label: 'költés 30 nap', value: hu(s.cost30), unit: 'Ft', hint: cost },
      { label: 'költés idén', value: hu(s.costYear), unit: 'Ft', hint: cost },
      { label: 'költés összesen', value: hu(s.costAll), unit: 'Ft', hint: cost },
    ];
  });

  constructor() {
    poll(inject(DestroyRef), 30 * 60_000, () => this.load());
  }

  // a failed fetch keeps the last data
  private load() {
    return loadCarLog().then(l => { this.log.set(l); this.error.set(''); }).catch(e => this.error.set(String(e?.message ?? e)));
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

  // the reminder's text and notes go into the record, so nothing is lost when it is deleted
  done(r: FullReminder) {
    this.formError.set('');
    this.remError.set('');
    this.closing.set({ r, date: '', km: '' });
    this.form.set({ ...this.blank(), kind: 'service', km: this.lastKm(), text: r.description, notes: r.notes ?? '' });
    setTimeout(() => this.host.nativeElement.querySelector('.car-form')?.scrollIntoView({ block: 'center' }));
  }

  async saveKm() {
    if (this.busy()) return;
    this.kmError.set('');
    this.kmMsg.set('');
    const n = Number(this.km().replace(/\s/g, '')), last = Number(this.lastKm());
    if (n < last) return this.kmError.set(`Kevesebb, mint az utolsó (${hu(last)} km)`);
    // the dashboard can't undo a typo
    if (last && n - last > 5000 && !confirm(`${hu(n - last)} km-rel több, mint az utolsó. Biztosan jó?`)) return;
    this.busy.set(true);
    try {
      await addOdometer(this.log()!.id, this.km(), () => this.ha.token());
      this.kmMsg.set(`Rögzítve: ${hu(n)} km`);
      this.km.set('');
      await this.load();
    } catch (e) {
      this.kmError.set(e instanceof Error ? e.message : String(e));
    } finally {
      this.busy.set(false);
    }
  }

  async save(f: RecordForm) {
    if (this.busy()) return;
    this.busy.set(true);
    this.formError.set('');
    this.remError.set('');
    const c = this.closing(), token = () => this.ha.token();
    try {
      toPayload(f); // both halves validated before anything is written
      const next = c && nextReminder(c.r, c);
      await addRecord(this.log()!.id, f, token);
      this.form.set(null); // saved: a failure below must not invite a second submit
      this.closing.set(null);
      if (c) await closeReminder(c.r, next, token).catch(e => this.remError.set(`A bejegyzés mentve, de a teendő nem zárult le: ${e?.message ?? e}`));
      await this.load();
    } catch (e) {
      this.formError.set(e instanceof Error ? e.message : String(e));
    } finally {
      this.busy.set(false);
    }
  }
}
