import { afterRenderEffect, Component, DestroyRef, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { Page } from './config';
import { TabIcon, tabIcon } from './tab-icon';

// the tabs in the floating nav: each as wide as its name; when they do not fit, arrows, wheel or finger scroll them
@Component({
  selector: 'app-tab-bar',
  imports: [TabIcon],
  template: `
    @if (left() || right()) { <button class="seg-arrow" [disabled]="!left()" (click)="scroll(-1)" aria-label="Fülek balra">‹</button> }
    <div class="seg" #seg [class.cut-l]="left()" [class.cut-r]="right()" (scroll)="measure()" (wheel)="wheel($event)">
      <span class="seg-pill" [style.width.px]="pill().w" [style.transform]="'translateX(' + pill().x + 'px)'"></span>
      @for (p of pages(); track p.name; let i = $index) {
        <button [class.on]="i === tab()" [attr.aria-current]="i === tab() ? 'page' : null" (click)="pick.emit(i)"><app-tab-icon [name]="tabIcon(p)" />{{ p.name }}</button>
      }
    </div>
    @if (left() || right()) { <button class="seg-arrow" [disabled]="!right()" (click)="scroll(1)" aria-label="Fülek jobbra">›</button> }`,
})
export class TabBar {
  readonly pages = input.required<Page[]>();
  readonly tab = input.required<number>();
  readonly pick = output<number>();
  readonly tabIcon = tabIcon;
  readonly left = signal(false); // more tabs hidden on that side
  readonly right = signal(false);
  readonly pill = signal({ x: 0, w: 0 });
  private readonly seg = viewChild.required<ElementRef<HTMLElement>>('seg');

  constructor() {
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => { this.measure(); this.reveal('instant'); }); // window, or the web font arriving
    inject(DestroyRef).onDestroy(() => ro?.disconnect());
    afterRenderEffect(() => {
      this.pages(); this.tab();
      const el = this.seg().nativeElement;
      ro?.disconnect();
      for (const x of [el, ...el.querySelectorAll('button')]) ro?.observe(x);
      this.measure();
      this.reveal('smooth');
    });
  }

  measure() {
    const el = this.seg().nativeElement, on = el.querySelector<HTMLElement>('.on');
    this.left.set(el.scrollLeft > 1);
    this.right.set(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    if (on && (on.offsetLeft !== this.pill().x || on.offsetWidth !== this.pill().w)) this.pill.set({ x: on.offsetLeft, w: on.offsetWidth });
  }

  // brings the current tab into view, with a bit of its neighbour
  private reveal(behavior: ScrollBehavior) {
    const el = this.seg().nativeElement, on = el.querySelector<HTMLElement>('.on');
    if (!on) return;
    const gap = Math.max(0, Math.min(40, (el.clientWidth - on.offsetWidth) / 2)), a = on.offsetLeft - gap, b = on.offsetLeft + on.offsetWidth + gap;
    if (a < el.scrollLeft) el.scrollTo?.({ left: a, behavior });
    else if (b > el.scrollLeft + el.clientWidth) el.scrollTo?.({ left: b - el.clientWidth, behavior });
  }

  scroll(dir: number) { const el = this.seg().nativeElement; el.scrollBy({ left: dir * el.clientWidth * 0.7, behavior: 'smooth' }); }

  wheel(e: WheelEvent) {
    if (!(this.left() || this.right()) || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // a touchpad scrolls sideways by itself
    e.preventDefault();
    this.seg().nativeElement.scrollLeft += e.deltaY;
  }
}
