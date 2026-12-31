import { NgTemplateOutlet } from '@angular/common';
import { AfterViewInit, Component, computed, ElementRef, inject, input, output, signal, TemplateRef, viewChild } from '@angular/core';
import { Widget } from './config';
import { EditService } from './edit.service';
import { ABOUT, finds, needsSetup, STARTERS, Sketch, titleOf } from './starters';

@Component({
  selector: 'app-sketch',
  host: { style: 'display: contents' },
  template: `
    <svg class="sketch" viewBox="0 0 64 40" aria-hidden="true">
      @switch (kind()) {
        @case ('list') { <path class="hi" d="M8 10h4M8 20h4M8 30h4" /><path d="M18 10h38M18 20h30M18 30h34" /> }
        @case ('lines') { <path d="M8 5v29h50" /><path class="hi" d="M12 27l10-9 9 5 11-13 13 6" /> }
        @case ('bars') { <path d="M8 10h48M8 20h48M8 30h48" /><path class="hi" d="M8 10h34M8 20h20M8 30h41" /> }
        @case ('month') { <rect x="8" y="5" width="48" height="30" rx="3" /><path d="M8 13h48M20 13v22M32 13v22M44 13v22M8 24h48" /><path class="hi" d="M23 18.5h18M47 29.5h6" /> }
        @case ('board') { <rect x="6" y="5" width="15" height="30" rx="2" /><rect x="24.5" y="5" width="15" height="30" rx="2" /><rect x="43" y="5" width="15" height="30" rx="2" /><path class="hi" d="M10 12h7M10 19h7M28.5 12h7M47 12h7M47 19h7M47 26h7" /> }
        @case ('gauge') { <path d="M16 31a17 17 0 1 1 32 0" /><path class="hi" d="M16 31a17 17 0 0 1 23-21.5M32 25l7-8" /> }
        @case ('map') { <path d="M8 9l16-4 16 4 16-4v26l-16 4-16-4-16 4zM24 5v26M40 9v26" /><circle class="hi" cx="32" cy="19" r="5" /> }
        @case ('image') { <rect x="8" y="5" width="48" height="30" rx="3" /><path class="hi" d="M28 14v12l10-6z" /> }
        @case ('search') { <rect x="6" y="12" width="52" height="16" rx="8" /><path class="hi" d="M17 23.5l3.5 3" /><circle class="hi" cx="15" cy="19.5" r="4" /> }
        @case ('clock') { <circle cx="20" cy="20" r="13" /><path class="hi" d="M20 12v8l5 3" /><path d="M41 14h16M41 21h11M41 28h14" /> }
        @case ('nodes') { <path d="M32 13v7M32 20L15 27M32 20l17 7" /><circle class="hi" cx="32" cy="9" r="4" /><circle cx="13" cy="30" r="4" /><circle cx="32" cy="30" r="4" /><circle cx="51" cy="30" r="4" /><path d="M32 20v6" /> }
        @case ('tiles') { <rect class="hi" x="8" y="5" width="14" height="13" rx="3" /><rect x="25" y="5" width="14" height="13" rx="3" /><rect x="42" y="5" width="14" height="13" rx="3" /><rect x="8" y="22" width="14" height="13" rx="3" /><rect x="25" y="22" width="14" height="13" rx="3" /><rect x="42" y="22" width="14" height="13" rx="3" /> }
        @case ('button') { <rect class="hi" x="10" y="11" width="44" height="18" rx="9" /><path d="M22 20h20" /> }
        @case ('car') { <path d="M6 27v-6l8-2 8-9h18l9 9 9 2v6h-5M22 27h20M6 27h5" /><circle class="hi" cx="16.5" cy="28" r="5" /><circle class="hi" cx="47.5" cy="28" r="5" /> }
        @case ('form') { <rect x="8" y="5" width="48" height="9" rx="2" /><rect x="8" y="17" width="48" height="9" rx="2" /><path class="hi" d="M8 33h18" /> }
      }
    </svg>`,
})
export class SketchIcon { readonly kind = input.required<Sketch>(); }

interface Option { w: Widget; title: string; setup: boolean }

// pop-up behind "＋ Widget": search, pick, look at it with live data, add
@Component({
  selector: 'app-widget-picker',
  imports: [NgTemplateOutlet, SketchIcon],
  template: `
    <dialog #dlg class="sparky-dlg wp-dlg" (click)="backdrop($event)" (close)="done.emit(null)" aria-labelledby="wp-title">
      <header><h3 id="wp-title">Widget hozzáadása</h3><button type="button" (click)="dlg.close()" aria-label="Bezár">✕</button></header>
      <input #q class="wp-q" type="search" autofocus [value]="query()" (input)="query.set(q.value)" placeholder="Keresés: név, leírás…" aria-label="Keresés a widgetek közt" />
      <div class="wp-body">
        <div class="wp-list">
          @for (g of groups(); track g.label) {
            @if (g.options.length) {
              <h4>{{ g.label }}</h4>
              <div class="wp-grid">
                @for (o of g.options; track $index) {
                  <button type="button" class="wp-card" [class.sel]="picked() === o" [attr.aria-pressed]="picked() === o" (click)="pick(o)">
                    <app-sketch [kind]="ABOUT[o.w.type][0]" /><span><b>{{ o.title }}</b><small>{{ ABOUT[o.w.type][1] }}</small>@if (o.setup) { <small class="wp-setup">kitöltendő</small> }</span>
                  </button>
                }
              </div>
            }
          }
          @if (!found()) { <p class="muted" role="status">Nincs találat</p> }
        </div>
        <div class="wp-side" #side>
          @if (picked(); as p) {
            <h4>{{ p.title }} <small class="muted">{{ p.w.type }}</small></h4>
            @if (shown(); as w) {
              <!-- real data, but nothing in it can be clicked -->
              <div class="wp-live" inert>@for (x of [w]; track x) { <ng-container [ngTemplateOutlet]="preview()" [ngTemplateOutletContext]="{ $implicit: x }" /> }</div>
              @if (p.setup) { <small class="muted">Az előnézet egy már kitett példányod.</small> }
            } @else { <div class="wp-none"><app-sketch [kind]="ABOUT[p.w.type][0]" /><small class="muted">Kitöltés után látszik élőben.</small></div> }
          } @else { <p class="muted">Válassz egyet, és itt megjelenik élőben, a saját adataiddal.</p> }
          <details [open]="!!picked()?.setup">
            <summary>Beállítások (JSON)</summary>
            <textarea #j rows="9" spellcheck="false" [value]="json()" (input)="json.set(j.value)" aria-label="Widget JSON"></textarea>
          </details>
        </div>
      </div>
      <footer class="nt-end">
        @if (error()) { <span class="err" role="alert">{{ error() }}</span> }
        <button type="button" (click)="dlg.close()">Mégse</button>
        <button type="button" class="on" [disabled]="!json().trim()" (click)="add()">Hozzáad</button>
      </footer>
    </dialog>`,
})
export class WidgetPicker implements AfterViewInit {
  private readonly ed = inject(EditService);
  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');
  private readonly side = viewChild.required<ElementRef<HTMLElement>>('side');
  readonly preview = input.required<TemplateRef<unknown>>(); // draws the widget given as $implicit
  readonly done = output<Widget | null>(); // null: closed without adding
  readonly ABOUT = ABOUT;
  readonly query = signal('');
  readonly picked = signal<Option | null>(null);
  readonly json = signal('');
  readonly error = signal('');
  private readonly used = this.ed.catalog().map(({ w }): Option => ({ w, title: titleOf(w), setup: false }));
  private readonly fresh = Object.values(STARTERS).map((w: Widget): Option => ({ w, title: titleOf(w), setup: needsSetup(w) })).sort((a, b) => a.title.localeCompare(b.title, 'hu'));
  readonly groups = computed(() => [{ label: 'Új widget', options: this.fresh }, { label: 'Már használt, beállításokkal együtt', options: this.used }]
    .map(g => ({ ...g, options: g.options.filter(o => finds(o.w, this.query())) })));
  readonly found = computed(() => this.groups().some(g => g.options.length));
  // one that still has blanks is shown by an instance already in use, if there is one
  readonly shown = computed(() => { const p = this.picked(); return p && (p.setup ? this.used.find(u => u.w.type === p.w.type)?.w : p.w); });

  ngAfterViewInit() { this.dlg().nativeElement.showModal(); }

  pick(o: Option) {
    this.picked.set(o);
    this.json.set(JSON.stringify(o.w, null, 2));
    this.error.set('');
    if (innerWidth < 760) setTimeout(() => this.side().nativeElement.scrollIntoView({ block: 'nearest', behavior: 'smooth' })); // it is below the list there
  }

  add() {
    try {
      this.done.emit(this.ed.parse(this.json()));
    } catch (e) { this.error.set(e instanceof Error ? e.message : String(e)); }
  }

  // returns nothing on purpose, see NewTab.backdrop
  backdrop(e: Event) { if (e.target === this.dlg().nativeElement) this.dlg().nativeElement.close(); }
}
