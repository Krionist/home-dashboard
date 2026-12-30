import { Component, computed, DestroyRef, effect, ElementRef, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { W } from '../config';
import { Board, moved, Task, toItem } from '../vikunja';
import { message, VikunjaService } from '../vikunja.service';
import { carTodos } from './car-todos';
import { VikunjaEdit } from './vikunja-edit';

interface Drag { id: number; from: number; over: number; x0: number; y0: number; scroll0: number; dx: number; dy: number }

// one Vikunja project's kanban view; tasks are dragged by their handle, with mouse or finger
@Component({
  selector: 'app-vikunja-kanban',
  imports: [FormsModule, VikunjaEdit],
  template: `
    <section class="card">
      <h2>{{ w().title }}</h2>
      @for (e of [loadError() || vk.error(), actionError()]; track $index) { @if (e) { <div class="err" role="alert">{{ e }}</div> } }
      <div class="car-bar">
        @for (p of vk.projects(); track p.id) { <button [class.on]="p.id === project()" [attr.aria-pressed]="p.id === project()" (click)="pick(p.id)">{{ p.title }}</button> }
      </div>
      @if (board(); as b) {
        @if (!manual()) { <p class="muted">Az oszlopok szűrőből állnak elő, itt nem lehet köztük húzni.</p> }
        <div class="vk-board">
          @for (c of b.buckets; track c.id) {
            <div class="vk-col" [attr.data-bucket]="c.id" [class.over]="drag() && drag()!.over === c.id && drag()!.from !== c.id">
              <h3>{{ c.title }} <small class="muted">{{ c.count }}</small></h3>
              @let short = c.id === b.view.done_bucket_id && !allDone() && (c.tasks?.length ?? 0) > DONE;
              @for (t of short ? c.tasks!.slice(0, DONE) : c.tasks ?? []; track t.id) {
                @let d = drag()?.id === t.id ? drag() : null;
                @let due = label(t);
                <div class="vk-task" [class.dragged]="d" [class.done]="t.done" [class.late]="due && due.days! < 0" [class.today]="due?.days === 0"
                  [style.transform]="d ? 'translate(' + d.dx + 'px,' + d.dy + 'px)' : null">
                  <button class="vk-open" (click)="edit.open(t)">{{ t.title }}@if (due) { <small><b>{{ due.due }}</b></small> }</button>
                  @if (manual()) {
                    <span class="vk-grip" aria-hidden="true" title="Húzd másik oszlopba" (pointerdown)="grab($event, t, c.id)" (pointermove)="track($event)"
                      (pointerup)="drop()" (pointercancel)="release()">⠿</span>
                  }
                </div>
              }
              @if (short) { <button class="more" (click)="allDone.set(true)">+{{ c.tasks!.length - DONE }} további</button> }
              @if (!short && (c.tasks?.length ?? 0) < c.count) { <small class="muted">+{{ c.count - (c.tasks?.length ?? 0) }} a Vikunjában</small> }
              @if (manual()) {
                <form (ngSubmit)="add(c.id, title)"><input #title [name]="'new' + c.id" placeholder="＋ Új feladat" [attr.aria-label]="'Új feladat: ' + c.title" autocomplete="off" [disabled]="busy()" /></form>
              }
            </div>
          }
        </div>
      } @else if (!loadError()) { <p class="muted">{{ loaded() ? 'Ennek a projektnek nincs kanban nézete' : 'Betöltés…' }}</p> }
      <app-vikunja-edit #edit [board]="manual() ? board() : null" [web]="w().web" />
    </section>`,
})
export class VikunjaKanbanWidget {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly vk = inject(VikunjaService);
  readonly w = input.required<W<'vikunja-kanban'>>();
  readonly board = signal<Board | null>(null);
  readonly DONE = 5; // finished tasks shown until asked for more
  readonly allDone = signal(false);
  readonly loaded = signal(false);
  readonly busy = signal(false);
  readonly loadError = signal('');
  readonly actionError = signal('');
  readonly drag = signal<Drag | null>(null);
  readonly manual = computed(() => this.board()?.view.bucket_configuration_mode === 'manual');
  private readonly key = computed(() => `vikunja-board-${this.w().project ?? ''}`);
  private readonly picked = signal(0);
  readonly project = computed(() => {
    const ps = this.vk.projects(), has = (id?: number) => ps.find(p => p.id === id)?.id;
    return has(this.picked()) ?? has(Number(localStorage.getItem(this.key()))) ?? has(this.w().project) ?? ps[0]?.id ?? 0;
  });
  private seq = 0; // only the latest answer counts

  constructor() {
    this.vk.attach();
    inject(DestroyRef).onDestroy(() => this.release());
    effect(() => { const p = this.project(); if (this.vk.tick() && p) untracked(() => this.load(p)); });
  }

  label(t: Task) {
    const r = t.done ? undefined : carTodos([toItem(t)])[0];
    return r?.due ? r : null;
  }

  pick(id: number) {
    if (id === this.project()) return;
    this.board.set(null);
    this.loaded.set(false);
    this.allDone.set(false);
    this.actionError.set('');
    localStorage.setItem(this.key(), String(id));
    this.picked.set(id);
  }

  async add(bucket: number, el: HTMLInputElement) {
    const b = this.board(), title = el.value.trim();
    if (!b || !title || this.busy()) return;
    this.busy.set(true);
    await this.act(async () => {
      await this.vk.add(b.project, title, '', { view: b.view.id, bucket });
      el.value = '';
    });
    this.busy.set(false);
  }

  grab(e: PointerEvent, t: Task, from: number) {
    if (this.drag() || e.button) return;
    e.preventDefault();
    (e.target as Element).setPointerCapture(e.pointerId);
    this.vk.hold++;
    this.drag.set({ id: t.id, from, over: from, x0: e.clientX, y0: e.clientY, scroll0: this.scroller()?.scrollLeft ?? 0, dx: 0, dy: 0 });
  }

  track(e: PointerEvent) {
    const d = this.drag(), box = this.scroller();
    if (!d || !box) return;
    const r = box.getBoundingClientRect();
    // near an edge the board scrolls along
    if (e.clientX > r.right - 40) box.scrollLeft += 12;
    else if (e.clientX < r.left + 40) box.scrollLeft -= 12;
    const col = [...box.querySelectorAll<HTMLElement>('[data-bucket]')].find(c => { const q = c.getBoundingClientRect(); return e.clientX >= q.left && e.clientX <= q.right; });
    this.drag.set({ ...d, over: col ? Number(col.dataset['bucket']) : d.over, dx: e.clientX - d.x0 + box.scrollLeft - d.scroll0, dy: e.clientY - d.y0 });
  }

  drop() {
    const d = this.drag(), b = this.board();
    this.release();
    if (!d || !b || d.over === d.from) return;
    this.seq++;
    this.board.set(moved(b, d.id, d.over));
    this.act(() => this.vk.move(b, d.over, d.id));
  }

  release() {
    if (!this.drag()) return;
    this.drag.set(null);
    this.vk.hold--;
  }

  private scroller() { return this.host.nativeElement.querySelector<HTMLElement>('.vk-board'); }

  private async act(fn: () => Promise<unknown>) {
    this.actionError.set('');
    try { await fn(); } catch (e) { this.actionError.set(message(e)); }
  }

  private async load(project: number) {
    const n = ++this.seq;
    try {
      const b = await this.vk.board(project);
      if (n !== this.seq) return;
      this.board.set(b);
      this.loaded.set(true);
      this.loadError.set('');
    } catch (e) { if (n === this.seq) this.loadError.set(message(e)); } // keeps the last board
  }
}
