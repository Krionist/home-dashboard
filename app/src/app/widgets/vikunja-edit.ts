import { Component, ElementRef, inject, input, OnDestroy, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Board, changes, isPlain, Task, TaskForm, toForm } from '../vikunja';
import { message, VikunjaService } from '../vikunja.service';

// edit dialog of one task, shared by the list and the board
@Component({
  selector: 'app-vikunja-edit',
  imports: [FormsModule],
  template: `
    <dialog #dlg class="sparky-dlg vk-dlg" (click)="backdrop($event)" (close)="closed()" aria-label="Feladat szerkesztése">
      @if (form(); as f) {
        <header><h3>Feladat</h3><button type="button" (click)="dlg.close()" aria-label="Bezár">✕</button></header>
        <form class="car-form" (ngSubmit)="save(f)">
          <label class="wide">Cím<input name="title" [(ngModel)]="f.title" required /></label>
          <label>Projekt<select name="project" [(ngModel)]="f.project_id">@for (p of vk.projects(); track p.id) { <option [ngValue]="p.id">{{ p.title }}</option> }</select></label>
          <label>Határidő<input name="due" type="datetime-local" [(ngModel)]="f.due" /></label>
          @if (board(); as b) {
            <label>Oszlop<select name="bucket" [(ngModel)]="bucket" [disabled]="f.project_id !== b.project">@for (c of b.buckets; track c.id) { <option [ngValue]="c.id">{{ c.title }}</option> }</select></label>
          }
          <label class="wide">Leírás<textarea name="text" rows="5" [(ngModel)]="f.text" [readonly]="!plain()"></textarea></label>
          @if (!plain()) {
            <small class="wide muted">Formázott leírás, itt csak olvasható. @if (web(); as u) { <a [href]="u.replace(trail, '') + '/tasks/' + task!.id" target="_blank" rel="noopener">Megnyitás a Vikunjában</a> }</small>
          }
          <label class="car-chk"><input name="done" type="checkbox" [(ngModel)]="f.done" />Kész</label>
          <div class="wide car-save">
            <button class="on" type="submit" [disabled]="busy() || !f.title.trim()">{{ busy() ? 'Mentés…' : 'Mentés' }}</button>
            <button type="button" class="vk-del" [disabled]="busy()" (click)="remove()">{{ sure() ? 'Biztosan törlöd?' : 'Törlés' }}</button>
            @if (error()) { <span class="err" role="alert">{{ error() }}</span> }
          </div>
        </form>
      }
    </dialog>`,
})
export class VikunjaEdit implements OnDestroy {
  readonly vk = inject(VikunjaService);
  readonly board = input<Board | null>(null);
  readonly web = input<string>();
  readonly trail = /\/+$/;
  readonly form = signal<TaskForm | null>(null);
  readonly plain = signal(true);
  readonly sure = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  task?: Task;
  bucket = 0;
  private wasIn = 0;
  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');

  open(t: Task) {
    if (this.form()) return;
    this.vk.hold++;
    this.task = t;
    this.bucket = this.wasIn = this.board()?.buckets.find(b => b.tasks?.some(x => x.id === t.id))?.id ?? 0;
    this.plain.set(isPlain(t.description ?? ''));
    this.sure.set(false);
    this.error.set('');
    this.form.set(toForm(t));
    this.dlg().nativeElement.showModal();
  }

  closed() {
    if (!this.form()) return;
    this.form.set(null);
    this.vk.hold--;
  }

  // returns nothing on purpose: a handler returning false makes Angular preventDefault, which would block the submit button
  backdrop(e: Event) { if (e.target === this.dlg().nativeElement) this.dlg().nativeElement.close(); }

  ngOnDestroy() { this.closed(); }

  save(f: TaskForm) {
    const t = this.task!, b = this.board(), patch = changes(t, f);
    return this.run(async () => {
      if (Object.keys(patch).length) await this.vk.update(t.id, patch);
      if (b && f.project_id === b.project && this.bucket !== this.wasIn) await this.vk.move(b, this.bucket, t.id);
    });
  }

  remove() {
    if (!this.sure()) return this.sure.set(true);
    this.run(() => this.vk.remove(this.task!.id));
  }

  // a failure keeps the dialog open with everything typed so far
  private async run(fn: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await fn();
      this.dlg().nativeElement.close();
    } catch (e) {
      this.error.set(message(e));
    } finally {
      this.busy.set(false);
    }
  }
}
