import { Component, ElementRef, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { dayKey } from '../calendar';
import { addDays, at, DavCalendar, davTimes, Ev, midnight, minuteOf } from '../calendar-board';

interface Form { title: string; cal: string; allDay: boolean; day1: string; time1: string; day2: string; time2: string; location: string; description: string }
export type Send = (method: 'POST' | 'PUT' | 'DELETE', body: object) => Promise<void>;

const hhmm = (ms: number) => { const m = minuteOf(ms); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

// pop-up to add, change or delete a calendar event; read-only for recurring ones and foreign calendars
@Component({
  selector: 'app-calendar-edit',
  imports: [FormsModule],
  template: `
    <dialog #dlg class="sparky-dlg vk-dlg" (click)="backdrop($event)" (close)="form.set(null)" aria-label="Esemény">
      @if (form(); as f) {
        <header><h3>{{ ev ? 'Esemény' : 'Új esemény' }}</h3><button type="button" (click)="dlg.close()" aria-label="Bezár">✕</button></header>
        <form (ngSubmit)="save(f)">
          <fieldset class="car-form cb-form" [disabled]="locked()">
            <label class="wide">Cím<input name="title" [(ngModel)]="f.title" autofocus autocomplete="off" /></label>
            <label class="wide">Naptár
              @if (locked()) { <input name="source" [ngModel]="ev?.source" /> }
              @else { <select name="cal" [(ngModel)]="f.cal">@for (c of calendars(); track c.id) { @if (c.writable) { <option [ngValue]="c.id">{{ c.name }}</option> } }</select> }
            </label>
            <label class="car-chk wide"><input name="allDay" type="checkbox" [(ngModel)]="f.allDay" />Egész napos</label>
            <label>Kezdés<input name="day1" type="date" required [(ngModel)]="f.day1" (ngModelChange)="fix(f)" /></label>
            @if (!f.allDay) { <label>Időpont<input name="time1" type="time" required [(ngModel)]="f.time1" (ngModelChange)="fix(f)" /></label> }
            <label>Vége<input name="day2" type="date" required [(ngModel)]="f.day2" /></label>
            @if (!f.allDay) { <label>Időpont<input name="time2" type="time" required [(ngModel)]="f.time2" /></label> }
            <label class="wide">Hely<input name="location" [(ngModel)]="f.location" autocomplete="off" /></label>
            <label class="wide">Leírás<textarea name="description" rows="3" [(ngModel)]="f.description"></textarea></label>
          </fieldset>
          <div class="car-save cb-save">
            @if (locked()) { <small class="muted">{{ ev?.dav?.recurring ? 'Ismétlődő esemény, itt csak megnézhető.' : 'Ez a naptár csak olvasható.' }}</small> }
            @else {
              <button class="on" type="submit" [disabled]="busy() || !f.title.trim()">{{ busy() ? 'Mentés…' : 'Mentés' }}</button>
              @if (ev) { <button type="button" class="vk-del" [disabled]="busy()" (click)="remove()">{{ sure() ? 'Biztosan törlöd?' : 'Törlés' }}</button> }
            }
            @if (error()) { <span class="err" role="alert">{{ error() }}</span> }
          </div>
        </form>
      }
    </dialog>`,
})
export class CalendarEdit {
  readonly calendars = input.required<DavCalendar[]>();
  readonly send = input.required<Send>();
  readonly form = signal<Form | null>(null);
  readonly locked = signal(false);
  readonly sure = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  ev?: Ev;
  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');

  // an existing event, or just the times of a new one
  open(e: Ev | { allDay: boolean; start: number; end: number }) {
    this.ev = 'key' in e ? e : undefined;
    this.locked.set(!!this.ev && !(this.ev.dav && this.ev.move));
    this.sure.set(false);
    this.error.set('');
    const lastDay = e.allDay ? addDays(e.end, -1) : e.end;
    this.form.set({
      title: this.ev?.title ?? '', cal: this.ev?.dav?.cal ?? this.calendars().find(c => c.writable)?.id ?? '', allDay: e.allDay,
      day1: dayKey(new Date(e.start)), time1: e.allDay ? '09:00' : hhmm(e.start), day2: dayKey(new Date(lastDay)), time2: e.allDay ? '10:00' : hhmm(e.end),
      location: this.ev?.location ?? '', description: this.ev?.description ?? '',
    });
    this.dlg().nativeElement.showModal();
  }

  // a start after the end pulls the end along: same day, an hour later
  fix(f: Form) {
    if (!f.day1 || !f.time1) return;
    if (f.day2 < f.day1) f.day2 = f.day1;
    if (!f.allDay && at(f.day2, minutes(f.time2)) <= at(f.day1, minutes(f.time1))) {
      const end = at(f.day1, minutes(f.time1) + 60);
      f.day2 = dayKey(new Date(end));
      f.time2 = hhmm(end);
    }
  }

  // returns nothing on purpose: a handler returning false makes Angular preventDefault, which would block the submit button
  backdrop(e: Event) { if (e.target === this.dlg().nativeElement) this.dlg().nativeElement.close(); }

  save(f: Form) {
    if (this.locked() || !f.title.trim()) return;
    if (!f.day1 || !f.day2 || (!f.allDay && !(f.time1 && f.time2))) return this.error.set('Add meg a kezdést és a végét');
    const start = f.allDay ? midnight(f.day1) : at(f.day1, minutes(f.time1)), end = f.allDay ? addDays(midnight(f.day2), 1) : at(f.day2, minutes(f.time2));
    if (end <= start) return this.error.set('A vége nem lehet a kezdés előtt');
    const d = this.ev?.dav, body = { title: f.title.trim(), location: f.location, description: f.description, ...davTimes({ allDay: f.allDay, start, end }) };
    this.run(() => (d ? this.send()('PUT', { cal: d.cal, name: d.name, etag: d.etag, to: f.cal, ...body }) : this.send()('POST', { cal: f.cal, ...body })));
  }

  remove() {
    if (!this.sure()) return this.sure.set(true);
    const d = this.ev!.dav!;
    this.run(() => this.send()('DELETE', { cal: d.cal, name: d.name, etag: d.etag }));
  }

  // a failure keeps the pop-up open with everything typed so far
  private async run(fn: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await fn();
      this.dlg().nativeElement.close();
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : String(e));
    } finally {
      this.busy.set(false);
    }
  }
}
