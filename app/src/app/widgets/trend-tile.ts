import { Component, computed, ElementRef, inject, input, signal } from '@angular/core';
import { niceTicks, Trend } from '../lubelogger';

const hu = (n: number) => n.toLocaleString('hu-HU');
const day = (s: string) => s.replaceAll('-', '.');

// metric with a sparkline; hovering (or tapping) opens the same line large, with axes and a crosshair that snaps to the data points
@Component({
  selector: 'app-trend-tile',
  host: {
    '[class.ft]': "t().unit === 'Ft'", '[class.open]': 'open()',
    '(pointerenter)': "$event.pointerType === 'mouse' && show()", '(pointerleave)': "$event.pointerType === 'mouse' && open.set(false)",
    '(focusout)': 'open.set(false)', '(keydown.escape)': 'open.set(false)',
  },
  template: `
    <button type="button" class="tt-tile" [attr.aria-expanded]="open()" (click)="tap($event)">
      <small>{{ t().label }}</small>
      <b class="val">{{ hu(t().value) }}<small> {{ t().unit }}</small></b>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="tt-area" [attr.d]="spark().area" /><path class="tt-line" [attr.d]="spark().line" /></svg>
    </button>
    @if (open()) {
      <!-- mousedown: a tap on the chart must not blur the button, that would close it -->
      <div class="tt-pop" [class.below]="box().below" (mousedown)="$event.preventDefault()" [style.width.px]="box().w" [style.left.px]="box().x" [style.transform-origin]="box().origin">
        <div class="tt-box">
          <div class="tt-head"><span>{{ t().label }} · {{ day(cur().date) }}</span><b class="val">{{ hu(cur().v) }} {{ t().unit }}</b></div>
          <div class="tt-note">{{ cur().note ?? t().hint }}</div>
          <div class="tt-plot" [style.--yw]="yw() + 'ch'">
            <div class="tt-y">@for (k of ticks(); track k) { <span [style.top.%]="y(k)">{{ hu(k) }}</span> }</div>
            <div class="tt-area-box" (pointermove)="move($event)" (pointerdown)="move($event)" (pointerleave)="at.set(null)">
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                @for (k of ticks(); track k) { <path class="tt-grid" [attr.d]="'M0 ' + y(k) + 'H100'" /> }
                <path class="tt-area" [attr.d]="big().area" /><path class="tt-line" [attr.d]="big().line" />
              </svg>
              @if (at() !== null) { <i class="tt-cross" [style.left.%]="x(cur().date)"></i> }
              <i class="tt-dot" [style.left.%]="x(cur().date)" [style.top.%]="y(cur().v)"></i>
            </div>
            <div class="tt-x"><span>{{ day(t().points[0].date) }}</span><span>ma</span></div>
          </div>
        </div>
      </div>
    }`,
})
export class TrendTile {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  readonly t = input.required<Trend>();
  readonly open = signal(false);
  readonly at = signal<number | null>(null); // hovered point, null = the latest
  readonly box = signal({ w: 0, x: 0, origin: '', below: false });
  readonly hu = hu;
  readonly day = day;

  readonly cur = computed(() => this.t().points[this.at() ?? -1] ?? this.t().points.at(-1)!);
  readonly ticks = computed(() => { const v = this.t().points.map(p => p.v); return niceTicks(Math.min(...v), Math.max(...v)); });
  readonly yw = computed(() => Math.max(...this.ticks().map(k => hu(k).length)));
  readonly big = computed(() => this.path(d => this.x(d), v => this.y(v)));
  readonly spark = computed(() => {
    const v = this.t().points.map(p => p.v), lo = Math.min(...v), span = Math.max(...v) - lo;
    return this.path(d => this.x(d), n => (span ? 95 - ((n - lo) / span) * 90 : 95));
  });

  x(date: string) {
    const p = this.t().points, a = Date.parse(p[0].date), span = Date.parse(p.at(-1)!.date) - a;
    return span ? ((Date.parse(date) - a) / span) * 100 : 100;
  }

  y(v: number) {
    const k = this.ticks(), lo = k[0];
    return 100 - ((v - lo) / (k.at(-1)! - lo)) * 100;
  }

  private path(x: (d: string) => number, y: (v: number) => number) {
    const { points, step } = this.t();
    const line = points.map((p, i) => (i ? (step ? `H${x(p.date)}V${y(p.v)}` : `L${x(p.date)} ${y(p.v)}`) : `M${x(p.date)} ${y(p.v)}`)).join('');
    return { line, area: `${line}V100H${x(points[0].date)}z` };
  }

  // as wide as fits, centred on the tile but kept inside the row of tiles
  show() {
    const row = this.el.parentElement!, w = Math.min(480, row.clientWidth), tile = this.el.offsetWidth;
    const left = this.el.getBoundingClientRect().left - row.getBoundingClientRect().left;
    const x = Math.max(0, Math.min(left + tile / 2 - w / 2, row.clientWidth - w)) - left;
    const below = this.el.getBoundingClientRect().top < 380; // no room above for the chart (~290px) and the nav
    this.box.set({ w, x, below, origin: `${tile / 2 - x}px ${below ? 0 : 100}%` });
    this.at.set(null);
    this.open.set(true);
  }

  // a mouse already opened it by hovering; touch and keyboard toggle
  tap(e: MouseEvent) {
    if ((e as PointerEvent).pointerType === 'mouse' || !this.open()) this.show(); else this.open.set(false);
  }

  move(e: PointerEvent) {
    const b = (e.currentTarget as Element).getBoundingClientRect(), px = ((e.clientX - b.left) / b.width) * 100;
    const d = this.t().points.map(p => Math.abs(this.x(p.date) - px));
    this.at.set(d.indexOf(Math.min(...d)));
  }
}
