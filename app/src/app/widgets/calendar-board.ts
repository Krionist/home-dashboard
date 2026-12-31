import { Component, computed, DestroyRef, effect, ElementRef, inject, Injector, input, OnInit, runInInjectionContext, signal, untracked, viewChild } from '@angular/core';
import { dayKey, monthGrid, Start } from '../calendar';
import { addDays, at, bars, blocks, DavCalendar, davTimes, DavEvent, daysBetween, Ev, fromDav, fromTask, isBar, midnight, minuteOf, MIN_LEN, moveEv, readable, resizeEv, taskDue } from '../calendar-board';
import { W } from '../config';
import { HaService } from '../ha.service';
import { Task } from '../vikunja';
import { message, VikunjaService } from '../vikunja.service';
import { CalendarEdit, Send } from './calendar-edit';
import { VikunjaEdit } from './vikunja-edit';

const PALETTE = ['#5b9cf5', '#e8795a', '#4cc38a', '#d873c8', '#3fc1c9', '#b180f0'];
const TASK = '#f0c040';
const LANES = 3; // events per day in the month view before "+N"
const HOUR = 44; // px
const VIEW = 'calendar-board-view';
interface HaEvent { summary: string; start: Start; end: Start; description?: string; location?: string }
interface Press { ev: Ev; mode: 'move' | 'resize'; id: number; x: number; y: number; day: string; grab: number; touch: boolean; el: Element; timer?: ReturnType<typeof setTimeout> }

// big calendar: CalDAV events (through the sidecar) and Vikunja due dates can be dragged, HA calendars are shown only
@Component({
  selector: 'app-calendar-board',
  imports: [CalendarEdit, VikunjaEdit],
  template: `
    <section class="card">
      <h2>{{ w().title }}</h2>
      <div class="car-bar cb-bar">
        <button (click)="step(-1)" aria-label="Előző">‹</button>
        <button (click)="cursor.set(today())">Ma</button>
        <button (click)="step(1)" aria-label="Következő">›</button>
        <b>{{ label() }}</b>
        <span class="cb-views">
          <button [class.on]="view() === 'month'" [attr.aria-pressed]="view() === 'month'" (click)="show('month')">Hónap</button>
          <button [class.on]="view() === 'week'" [attr.aria-pressed]="view() === 'week'" (click)="show('week')">{{ narrow() ? '3 nap' : 'Hét' }}</button>
          @if (canAdd()) { <button class="car-new" (click)="add(cursor(), 540)">＋ Új</button> }
        </span>
      </div>
      @for (e of [davError(), taskError(), saveError()]; track $index) { @if (e) { <div class="err" role="alert">{{ e }}</div> } }
      @if (failed().length) { <div class="err">Nem tölthető be: {{ failed().join(', ') }}</div> }

      @if (view() === 'month') {
        <div class="cb-wd" aria-hidden="true">@for (d of WEEKDAYS; track d) { <span>{{ d }}</span> }</div>
        @for (wk of weeks(); track wk.days[0]) {
          <div class="cb-week" [style.grid-template-rows]="'26px repeat(' + wk.lanes + ', 22px) minmax(20px, auto)'">
            @for (d of wk.days; track d; let i = $index) {
              <div class="cb-cell" [attr.data-day]="d" [class.out]="d.slice(0, 7) !== cursor().slice(0, 7)" [class.today]="d === today()" [style.grid-column]="i + 1" (click)="canAdd() && add(d, 540)">
                <button class="cb-num" (click)="canAdd() && add(d, 540); $event.stopPropagation()" [attr.aria-label]="dayLabel(d) + ', új esemény'">{{ +d.slice(8) }}</button>
              </div>
            }
            @for (b of wk.bars; track b.ev.key) {
              <button class="cb-ev" [class.bar]="isBar(b.ev)" [class.before]="b.before" [class.after]="b.after" [class.fixed]="!b.ev.move" [class.drag]="over()?.key === b.ev.key"
                [style.--c]="b.ev.color" [style.grid-row]="b.lane + 2" [style.grid-column]="b.col + 1 + ' / span ' + b.span" [title]="b.ev.title + ' · ' + b.ev.source"
                (pointerdown)="press($event, b.ev, 'move')" (click)="open(b.ev)">@if (!isBar(b.ev)) { <small>{{ time(b.ev.start) }}</small> }{{ b.ev.title }}</button>
            }
            @for (n of wk.more; track $index) {
              @if (n) { <button class="cb-more" [style.grid-column]="$index + 1" [style.grid-row]="wk.lanes + 2" (click)="opened.set(wk.days[0])">+{{ n }}</button> }
            }
          </div>
        }
      } @else {
        <div class="cb-scroll" #scroll>
          <div class="cb-top" [style.--n]="days().length">
            @for (d of days(); track d; let i = $index) { <b class="cb-day" [class.today]="d === today()" [style.grid-column]="i + 2">{{ shortDay(d) }}</b> }
            @for (d of days(); track d; let i = $index) { <div class="cb-strip" [style.grid-column]="i + 2" [style.grid-row]="'2 / span ' + (stripLanes() + 1)" (click)="canAdd() && add(d)"></div> }
            @for (b of strip(); track b.ev.key) {
              <button class="cb-ev bar" [class.before]="b.before" [class.after]="b.after" [class.fixed]="!b.ev.move" [class.drag]="over()?.key === b.ev.key" [style.--c]="b.ev.color"
                [style.grid-row]="b.lane + 2" [style.grid-column]="b.col + 2 + ' / span ' + b.span" [title]="b.ev.title + ' · ' + b.ev.source" (pointerdown)="press($event, b.ev, 'move')" (click)="open(b.ev)">{{ b.ev.title }}</button>
            }
          </div>
          <div class="cb-hours" [style.--n]="days().length" [style.height.px]="24 * HOUR">
            <div class="cb-times" aria-hidden="true">@for (h of hours; track h) { <span [style.top.px]="h * HOUR">{{ h }}:00</span> }</div>
            @for (c of columns(); track c.day) {
              <div class="cb-col" [attr.data-day]="c.day" [class.today]="c.day === today()" (click)="clickCol($event, c.day)">
                @for (b of c.blocks; track b.ev.key) {
                  <button class="cb-ev block" [class.fixed]="!b.ev.move" [class.drag]="over()?.key === b.ev.key" [style.--c]="b.ev.color" [style.top.px]="b.top * HOUR / 60" [style.height.px]="b.height * HOUR / 60 - 2"
                    [style.left.%]="b.col * 100 / b.cols" [style.width.%]="100 / b.cols" [title]="b.ev.title + ' · ' + b.ev.source" (pointerdown)="press($event, b.ev, 'move')" (click)="open(b.ev); $event.stopPropagation()">
                    <small>{{ time(b.ev.start) }}{{ b.ev.task ? '' : '–' + time(b.ev.end) }}</small>{{ b.ev.title }}
                    @if (b.ev.resize) { <i class="cb-grip" (pointerdown)="press($event, b.ev, 'resize')"></i> }
                  </button>
                }
              </div>
            }
          </div>
        </div>
      }
      <div class="cb-legend">@for (l of legend(); track l.name) { <span><i [style.background]="l.color"></i>{{ l.name }}</span> }</div>
      <app-calendar-edit #edit [calendars]="calendars()" [send]="send" />
      <app-vikunja-edit #task />
    </section>`,
})
export class CalendarBoardWidget implements OnInit {
  private readonly ha = inject(HaService);
  private readonly vk = inject(VikunjaService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly editor = viewChild.required(CalendarEdit);
  private readonly taskEditor = viewChild.required(VikunjaEdit);
  private readonly scroll = viewChild<ElementRef<HTMLElement>>('scroll');
  readonly w = input.required<W<'calendar-board'>>();
  readonly WEEKDAYS = ['H', 'K', 'Sze', 'Cs', 'P', 'Szo', 'V'];
  readonly HOUR = HOUR;
  readonly hours = Array.from({ length: 24 }, (_, i) => i);
  readonly isBar = isBar;

  readonly today = signal(dayKey(new Date()));
  readonly cursor = signal(this.today());
  private readonly chosen = signal(localStorage.getItem(VIEW));
  readonly view = computed<'month' | 'week'>(() => { const v = this.chosen() ?? this.w().view; return v === 'week' ? 'week' : 'month'; });
  readonly narrow = signal(false);
  readonly opened = signal(''); // first day of the month row showing all its events

  private readonly dav = signal<{ calendars: DavCalendar[]; events: DavEvent[] }>({ calendars: [], events: [] });
  private readonly shownOnly = signal<Ev[]>([]);
  private readonly tasks = signal<Task[]>([]);
  readonly davError = signal('');
  readonly taskError = signal('');
  readonly saveError = signal('');
  readonly failed = signal<string[]>([]);
  readonly over = signal<Ev | null>(null); // the dragged event where it is now; stays until the server's answer is loaded
  private held?: Press;
  private saving = false;
  private dropped = 0;
  private seq = 0;

  readonly calendars = computed(() => this.dav().calendars.map((c, i) => ({ ...c, color: c.color ? readable(c.color) : PALETTE[i % PALETTE.length] })));
  readonly canAdd = computed(() => this.calendars().some(c => c.writable));
  // HA calendars: the configured ones, else all that cannot be written (Sonarr, Radarr); as text so state changes do not reload
  private readonly haCals = computed(() => JSON.stringify(this.w().readonly ?? Object.values(this.ha.entities())
    .filter(e => e.entity_id.startsWith('calendar.') && !e.attributes['supported_features'])
    .map(e => ({ id: e.entity_id, label: e.attributes['friendly_name'] ?? e.entity_id }))));
  private readonly readonlyCals = computed(() => (JSON.parse(this.haCals()) as { id: string; label: string; color?: string }[])
    .map((c, i) => ({ ...c, color: c.color ?? PALETTE[PALETTE.length - 1 - (i % PALETTE.length)] })));
  readonly legend = computed(() => [...this.calendars().map(c => ({ name: c.name, color: c.color })), ...this.readonlyCals().map(c => ({ name: c.label, color: c.color })),
    ...(this.w().tasks ? [{ name: 'Vikunja', color: TASK }] : [])]);

  readonly days = computed(() => {
    const d = new Date(`${this.cursor()}T12:00`), n = this.narrow() ? 3 : 7, back = this.narrow() ? 0 : (d.getDay() + 6) % 7;
    return Array.from({ length: n }, (_, i) => dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - back + i)));
  });
  private readonly cells = computed(() => { const [y, m] = this.cursor().split('-').map(Number); return monthGrid(y, m - 1).map(c => c.key); });
  private readonly range = computed(() => { const d = this.view() === 'month' ? this.cells() : this.days(); return `${d[0]} ${dayKey(new Date(addDays(midnight(d[d.length - 1]), 1)))}`; });

  private readonly evs = computed(() => {
    const cal = new Map(this.calendars().map(c => [c.id, c])), o = this.over();
    const all = [
      ...this.dav().events.map(e => { const c = cal.get(e.cal)!; return fromDav(e, c, c.color); }), ...this.shownOnly(),
      ...this.tasks().flatMap(t => fromTask(t, TASK) ?? []),
    ];
    return o ? all.map(e => (e.key === o.key ? o : e)) : all;
  });
  readonly weeks = computed(() => {
    const cells = this.cells(), evs = this.evs(), opened = this.opened();
    return Array.from({ length: cells.length / 7 }, (_, i) => {
      const days = cells.slice(i * 7, i * 7 + 7), all = bars(days, evs), most = Math.max(0, ...all.map(b => b.lane + 1)), lanes = opened === days[0] ? Math.max(most, LANES) : LANES;
      return { days, lanes, bars: all.filter(b => b.lane < lanes), more: days.map((_, d) => all.filter(b => b.lane >= lanes && b.col <= d && d < b.col + b.span).length) };
    });
  });
  readonly strip = computed(() => bars(this.days(), this.evs().filter(isBar)));
  readonly stripLanes = computed(() => Math.max(1, ...this.strip().map(b => b.lane + 1)));
  readonly columns = computed(() => this.days().map(day => ({ day, blocks: blocks(day, this.evs()) })));
  readonly label = computed(() => new Date(`${this.view() === 'month' ? this.cursor() : this.days()[0]}T12:00`).toLocaleDateString('hu', { year: 'numeric', month: 'long' }));
  readonly dayLabel = (d: string) => new Date(`${d}T12:00`).toLocaleDateString('hu', { month: 'long', day: 'numeric', weekday: 'long' });
  readonly shortDay = (d: string) => new Date(`${d}T12:00`).toLocaleDateString('hu', { day: 'numeric', weekday: 'short' });
  readonly time = (ms: number) => new Date(ms).toLocaleTimeString('hu', { hour: '2-digit', minute: '2-digit' });

  constructor() {
    effect(() => { this.range(); this.haCals(); if (this.ha.connected()) untracked(() => this.load()); });
    effect(() => { if (this.w().tasks && this.vk.tick()) untracked(() => this.loadTasks()); });
    effect(() => { const el = this.scroll()?.nativeElement; if (el) el.scrollTop = 7 * HOUR; });
    const id = setInterval(() => { this.today.set(dayKey(new Date())); if (this.ha.connected() && !this.held && !this.saving) this.load(); }, 5 * 60_000);
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(([e]) => { if (e.contentRect.width) this.narrow.set(e.contentRect.width < 520); });
    ro?.observe(this.host);
    inject(DestroyRef).onDestroy(() => { clearInterval(id); ro?.disconnect(); this.release(); });
  }

  ngOnInit() { if (this.w().tasks) runInInjectionContext(this.injector, () => this.vk.attach()); }

  show(v: 'month' | 'week') { this.chosen.set(v); localStorage.setItem(VIEW, v); }

  step(by: number) {
    const [y, m, d] = this.cursor().split('-').map(Number);
    this.cursor.set(dayKey(this.view() === 'month' ? new Date(y, m - 1 + by, 1) : new Date(y, m - 1, d + by * this.days().length)));
  }

  // minute missing: an all-day event
  add(day: string, minute?: number) {
    if (Date.now() - this.dropped < 300) return;
    const start = at(day, minute ?? 0);
    this.editor().open({ allDay: minute === undefined, start, end: minute === undefined ? addDays(start, 1) : start + 3_600_000 });
  }
  clickCol(e: MouseEvent, day: string) {
    if (this.canAdd()) this.add(day, Math.min(1380, Math.floor(this.minuteAt(e.clientY) / 30) * 30));
  }
  open(e: Ev) {
    if (Date.now() - this.dropped < 300) return;
    if (e.task) this.taskEditor().open(e.task); else this.editor().open(e);
  }

  // ---- dragging: the mouse starts after a few px, a finger after a long press so that scrolling keeps working ----
  press(e: PointerEvent, ev: Ev, mode: 'move' | 'resize') {
    e.stopPropagation();
    if (e.button || this.held || this.saving || !(mode === 'move' ? ev.move : ev.resize)) return;
    const touch = e.pointerType !== 'mouse', day = this.dayAt(e.clientX, e.clientY);
    if (!day) return;
    const p: Press = { ev, mode, id: e.pointerId, x: e.clientX, y: e.clientY, day, touch, el: e.target as Element, grab: this.scroll() ? this.minuteAt(e.clientY) - minuteOf(ev.start) - (mode === 'resize' ? (ev.end - ev.start) / 60_000 : 0) : 0 };
    this.held = p;
    if (touch) p.timer = setTimeout(() => this.begin(), 350);
    document.addEventListener('pointermove', this.track);
    document.addEventListener('pointerup', this.drop);
    document.addEventListener('pointercancel', this.cancel);
    document.addEventListener('contextmenu', this.stop);
    document.addEventListener('keydown', this.escape);
    p.el.addEventListener('touchmove', this.stop, { passive: false }); // on the element itself: it may leave the page while dragged
  }

  private begin() {
    const p = this.held!;
    this.host.setPointerCapture(p.id);
    this.vk.hold++;
    this.over.set(p.ev);
  }

  private readonly stop = (e: Event) => { if (this.over() || e.type === 'contextmenu') e.preventDefault(); };
  private readonly escape = (e: KeyboardEvent) => { if (e.key === 'Escape') this.cancel(); };
  private readonly cancel = () => { this.release(); this.over.set(null); };

  private readonly track = (e: PointerEvent) => {
    const p = this.held;
    if (!p || e.pointerId !== p.id) return;
    if (!this.over()) {
      const far = Math.hypot(e.clientX - p.x, e.clientY - p.y);
      if (p.touch) { if (far > 8) this.release(); return; } // a scroll, not a long press
      if (far < 5) return;
      this.begin();
    }
    const box = this.scroll()?.nativeElement, timed = !!box && !isBar(p.ev);
    if (timed) {
      const r = box.getBoundingClientRect();
      if (e.clientY > r.bottom - 30) box.scrollTop += 10; else if (e.clientY < r.top + 70) box.scrollTop -= 10;
    }
    const day = this.dayAt(e.clientX, e.clientY);
    if (!day) return;
    const snap = (m: number) => Math.round(m / MIN_LEN) * MIN_LEN;
    this.over.set(p.mode === 'resize' ? resizeEv(p.ev, at(dayKey(new Date(p.ev.start)), Math.min(1440, snap(this.minuteAt(e.clientY) - p.grab))))
      : moveEv(p.ev, daysBetween(p.day, day), timed ? Math.max(0, Math.min(1440 - MIN_LEN, snap(this.minuteAt(e.clientY) - p.grab))) : undefined));
  };

  private readonly drop = async (e: PointerEvent) => {
    const p = this.held, to = this.over();
    if (!p || e.pointerId !== p.id) return;
    this.release();
    if (!to) return;
    this.dropped = Date.now();
    if (to.start === p.ev.start && to.end === p.ev.end) return this.over.set(null);
    this.saving = true;
    this.saveError.set('');
    try {
      if (to.task) {
        try { await this.vk.update(to.task.id, { due_date: taskDue(to) }); } finally { await this.loadTasks(); }
      } else await this.send('PUT', { ...to.dav!, ...davTimes(to) });
    } catch (err) { this.saveError.set(message(err)); } finally {
      this.saving = false;
      this.over.set(null);
    }
  };

  private release() {
    const p = this.held;
    if (!p) return;
    clearTimeout(p.timer);
    this.held = undefined;
    if (this.over()) this.vk.hold--;
    document.removeEventListener('pointermove', this.track);
    document.removeEventListener('pointerup', this.drop);
    document.removeEventListener('pointercancel', this.cancel);
    document.removeEventListener('contextmenu', this.stop);
    document.removeEventListener('keydown', this.escape);
    p.el.removeEventListener('touchmove', this.stop);
  }

  // the day under the pointer; in the week view the column counts, however high the pointer is
  private dayAt(x: number, y: number): string {
    const week = !!this.scroll();
    return [...this.host.querySelectorAll<HTMLElement>('[data-day]')].find(c => {
      const r = c.getBoundingClientRect();
      return x >= r.left && x < r.right && (week || (y >= r.top && y < r.bottom));
    })?.dataset['day'] ?? '';
  }
  private minuteAt(y: number): number {
    const r = this.host.querySelector('.cb-col')!.getBoundingClientRect();
    return (y - r.top) / r.height * 1440;
  }

  // ---- data ----
  readonly send: Send = async (method, body) => {
    try { await this.api(method, '', body); } finally { await this.load(); } // after a refusal too: it may be stale here
  };

  private async api(method: string, query = '', body?: object) {
    const r = await fetch('/caldav/events' + query, {
      method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await this.ha.token()}` }, ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const j = await r.json().catch(() => null);
    if (!r.ok) throw new Error(r.status === 401 ? 'Nincs érvényes HA-bejelentkezés' : (j?.error ?? `Naptár: ${r.status}`));
    return j;
  }

  private async load() {
    const n = ++this.seq, [from, to] = this.range().split(' '), cals = this.readonlyCals();
    const [dav, ...res] = await Promise.allSettled([
      this.api('GET', `?from=${from}&to=${to}`),
      ...cals.map(async c => {
        const r = await this.ha.ws<{ response: Record<string, { events: HaEvent[] }> }>({
          type: 'call_service', domain: 'calendar', service: 'get_events', target: { entity_id: c.id },
          service_data: { start_date_time: new Date(midnight(from)).toISOString(), end_date_time: new Date(midnight(to)).toISOString() }, return_response: true,
        });
        const raw = (s: Start) => (typeof s === 'string' ? s : (s.dateTime ?? s.date ?? '')), ms = (s: string) => (s.length === 10 ? midnight(s) : Date.parse(s));
        return (r.response[c.id]?.events ?? []).map((e): Ev => ({
          key: `${c.id}${raw(e.start)}${e.summary}`, title: e.summary, allDay: raw(e.start).length === 10, start: ms(raw(e.start)), end: ms(raw(e.end)),
          color: c.color, source: c.label, move: false, resize: false, location: e.location, description: e.description,
        }));
      }),
    ]);
    if (n !== this.seq) return; // a newer load is on its way
    if (dav.status === 'fulfilled') this.dav.set(dav.value);
    this.davError.set(dav.status === 'rejected' ? message(dav.reason) : '');
    this.shownOnly.set([...new Map(res.flatMap(r => (r.status === 'fulfilled' ? (r.value as Ev[]) : [])).map(e => [e.key, e])).values()]);
    this.failed.set([...(dav.status === 'fulfilled' ? dav.value.failed : []), ...cals.filter((_, i) => res[i].status === 'rejected').map(c => c.label)]);
  }

  private async loadTasks() {
    try {
      this.tasks.set(await this.vk.openTasks());
      this.taskError.set('');
    } catch (e) { this.taskError.set(message(e)); }
  }
}
