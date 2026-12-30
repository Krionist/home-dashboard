import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { W } from '../config';
import { Task, toItem } from '../vikunja';
import { message, VikunjaService } from '../vikunja.service';
import { carTodos } from './car-todos';
import { VikunjaEdit } from './vikunja-edit';

const KEY = 'vikunja-project';

// every open Vikunja task in one list, whatever its project
@Component({
  selector: 'app-vikunja-list',
  imports: [FormsModule, VikunjaEdit],
  template: `
    <section class="card">
      <h2>{{ w().title }}</h2>
      @for (e of [loadError() || vk.error(), actionError()]; track $index) { @if (e) { <div class="err" role="alert">{{ e }}</div> } }
      <form class="vk-add" (ngSubmit)="add()">
        <input name="title" [(ngModel)]="title" placeholder="＋ Új feladat" aria-label="Új feladat" autocomplete="off" />
        <select name="project" [ngModel]="project()" (ngModelChange)="pick($event)" aria-label="Projekt">@for (p of vk.projects(); track p.id) { <option [ngValue]="p.id">{{ p.title }}</option> }</select>
        <input name="due" type="date" [(ngModel)]="due" aria-label="Határidő" />
        <button type="submit" [disabled]="busy() || !title.trim() || !project()">Felvesz</button>
      </form>
      @for (r of rows().slice(0, all() ? undefined : (w().limit ?? 12)); track r.uid) {
        <div class="car-todo" [class.late]="r.days !== null && r.days < 0" [class.today]="r.days === 0">
          <button class="chk" (click)="done(r.task)" [attr.aria-label]="'Kész: ' + r.summary" title="Kész"></button>
          <button class="vk-open" (click)="edit.open(r.task)">{{ r.summary }}<small>{{ r.project }}@if (r.due) { · <b>{{ r.due }}</b> }</small></button>
        </div>
      } @empty { @if (!loadError()) { <p class="muted">{{ loaded() ? 'Nincs nyitott feladat 🎉' : 'Betöltés…' }}</p> } }
      @if (!all() && rows().length > (w().limit ?? 12)) { <button class="more" (click)="all.set(true)">+{{ rows().length - (w().limit ?? 12) }} további</button> }
      <app-vikunja-edit #edit [web]="w().web" />
    </section>`,
})
export class VikunjaListWidget {
  readonly vk = inject(VikunjaService);
  readonly w = input.required<W<'vikunja-list'>>();
  readonly tasks = signal<Task[]>([]);
  readonly loaded = signal(false);
  readonly all = signal(false);
  readonly busy = signal(false);
  readonly loadError = signal('');
  readonly actionError = signal('');
  private readonly picked = signal(Number(localStorage.getItem(KEY)));
  readonly project = computed(() => { const ps = this.vk.projects(); return (ps.find(p => p.id === this.picked()) ?? ps[0])?.id ?? 0; });
  title = '';
  due = '';
  private seq = 0; // only the latest answer counts

  readonly rows = computed(() => {
    const byId = new Map(this.tasks().map(t => [String(t.id), t]));
    const names = new Map(this.vk.projects().map(p => [p.id, p.title]));
    return carTodos(this.tasks().map(toItem)).map(r => ({ ...r, task: byId.get(r.uid)!, project: names.get(byId.get(r.uid)!.project_id) ?? '' }));
  });

  constructor() {
    this.vk.attach();
    effect(() => { if (this.vk.tick()) untracked(() => this.load()); });
  }

  pick(id: number) {
    this.picked.set(id);
    localStorage.setItem(KEY, String(id));
  }

  async add() {
    if (this.busy() || !this.title.trim() || !this.project()) return;
    this.busy.set(true);
    await this.act(async () => {
      await this.vk.add(this.project(), this.title.trim(), this.due);
      this.title = this.due = '';
    });
    this.busy.set(false);
  }

  done(t: Task) {
    this.seq++;
    this.tasks.update(ts => ts.filter(x => x !== t));
    return this.act(() => this.vk.update(t.id, { done: true }));
  }

  private async act(fn: () => Promise<unknown>) {
    this.actionError.set('');
    try { await fn(); } catch (e) { this.actionError.set(message(e)); }
  }

  private async load() {
    const n = ++this.seq;
    try {
      const ts = await this.vk.openTasks();
      if (n !== this.seq) return;
      this.tasks.set(ts);
      this.loaded.set(true);
      this.loadError.set('');
    } catch (e) { if (n === this.seq) this.loadError.set(message(e)); } // keeps the last list
  }
}
