import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Widget } from '../config';
import { EditService, PageKey } from '../edit.service';
import { Field, Rows, formOf, parseField } from '../forms';
import { ListEditor } from './list-editor';

type Row = Record<string, unknown>;
type Change<T> = (target: T) => void; // mutates the clone the edit service hands out

@Component({
  selector: 'app-form-fields',
  host: { class: 'wform' },
  template: `
    @for (f of fields(); track f.key) {
      <label>{{ f.label }}
        @if (f.options; as opts) {
          <select #s (change)="set(f, s)">
            @if (f.optional) { <option value="" [selected]="!row()[f.key]">–</option> }
            @for (o of entries(opts); track o[0]) { <option [value]="o[0]" [selected]="row()[f.key] === o[0]">{{ o[1] }}</option> }
          </select>
        } @else {
          <input #t [attr.inputmode]="f.kind === 'number' ? 'numeric' : f.kind ?? null" [value]="row()[f.key] ?? ''" (change)="set(f, t)" />
        }
      </label>
    }`,
})
export class FormFields {
  readonly fields = input.required<Field[]>();
  readonly row = input.required<Row>();
  readonly edit = output<Change<Row>>();
  readonly entries = Object.entries;

  set(f: Field, el: HTMLInputElement | HTMLSelectElement) {
    const v = parseField(f, el.value);
    el.value = String(v ?? (f.optional ? '' : this.row()[f.key] ?? ''));
    if (v !== undefined) this.edit.emit(r => (r[f.key] = v));
    else if (f.optional) this.edit.emit(r => delete r[f.key]);
  }
}

// add/remove/reorder/open the objects of a list; a row may hold a list of its own (bookmark group → links)
@Component({
  selector: 'app-form-rows',
  imports: [FormFields],
  host: { class: 'wform' },
  template: `
    <b>{{ spec().label }}</b>
    @for (r of rows(); track $index; let n = $index) {
      <div class="wlist-row">
        <button class="wrow-open" (click)="open.set(open() === n ? -1 : n)" [attr.aria-expanded]="open() === n">{{ open() === n ? '▾' : '▸' }} {{ r[spec().name] || '(névtelen)' }}</button>
        <button (click)="move(n, -1)" [disabled]="n === 0" aria-label="Fel">↑</button>
        <button (click)="move(n, 1)" [disabled]="n === rows().length - 1" aria-label="Le">↓</button>
        <button class="del" (click)="remove(n)" aria-label="Törlés">✕</button>
      </div>
      @if (open() === n) {
        <div class="wrow-body">
          <app-form-fields [fields]="spec().fields" [row]="r" (edit)="editRow(n, $event)" />
          @if (spec().rows; as sub) { <app-form-rows [spec]="sub" [rows]="$any(r[sub.key]) ?? []" (edit)="editSub(n, sub.key, $event)" /> }
        </div>
      }
    }
    <input #add (change)="append(add)" [placeholder]="spec().add" [attr.aria-label]="spec().add" />
    @if (spec().hint; as h) { <small class="muted">{{ h }}</small> }`,
})
export class FormRows {
  readonly spec = input.required<Rows>();
  readonly rows = input.required<Row[]>();
  readonly edit = output<Change<Row[]>>();
  readonly open = signal(-1);

  append(el: HTMLInputElement) {
    const text = el.value.trim();
    el.value = '';
    if (!text) return;
    this.open.set(this.rows().length); // the new one, to name it
    this.edit.emit(l => l.push(this.spec().make(text)));
  }

  remove(n: number) {
    this.open.update(o => (o === n ? -1 : o > n ? o - 1 : o));
    this.edit.emit(l => l.splice(n, 1));
  }

  move(n: number, dy: number) {
    this.open.update(o => (o === n ? n + dy : o === n + dy ? n : o));
    this.edit.emit(l => ([l[n], l[n + dy]] = [l[n + dy], l[n]]));
  }

  editRow(n: number, fn: Change<Row>) { this.edit.emit(l => fn(l[n])); }
  editSub(n: number, key: string, fn: Change<Row[]>) { this.edit.emit(l => fn((l[n][key] ??= []) as Row[])); }
}

// ✎ under the edit buttons: title and the type's own form (forms.ts), entity lists, and the raw JSON for everything else
@Component({
  selector: 'app-widget-editor',
  imports: [FormFields, FormRows, ListEditor],
  template: `
    <div class="card wadd">
      <app-form-fields [fields]="form().fields ?? []" [row]="row()" (edit)="change($event)" />
      @if (form().rows; as r) { <app-form-rows [spec]="r" [rows]="$any(row()[r.key]) ?? []" (edit)="changeRows(r.key, $event)" /> }
      @if (LISTS.includes(w().type)) { <app-list-editor [w]="$any(w())" [key]="key()" [col]="col()" [i]="i()" /> }
      <details>
        <summary>Minden beállítás (JSON)</summary>
        <textarea #j rows="9" spellcheck="false" [value]="json()" aria-label="Widget JSON"></textarea>
        <button (click)="apply(j.value)">Alkalmaz</button>
        @if (error()) { <div class="err" role="alert">{{ error() }}</div> }
      </details>
    </div>`,
})
export class WidgetEditor {
  private readonly ed = inject(EditService);
  readonly w = input.required<Widget>();
  readonly key = input.required<PageKey>();
  readonly col = input.required<number>();
  readonly i = input.required<number>();
  readonly LISTS = ['ha-entities', 'climate', 'devices'];
  readonly error = signal('');
  readonly form = computed(() => formOf(this.w().type));
  readonly row = computed(() => this.w() as unknown as Row);
  readonly json = computed(() => JSON.stringify(this.w(), null, 2));

  change(fn: Change<Row>) {
    this.ed.editWidget(this.key(), this.col(), this.i(), w => { fn(w as unknown as Row); });
  }

  changeRows(key: string, fn: Change<Row[]>) { this.change(w => fn((w[key] ??= []) as Row[])); }

  apply(json: string) {
    this.error.set('');
    try {
      const w = this.ed.parse(json);
      this.ed.editWidget(this.key(), this.col(), this.i(), () => w);
    } catch (e) { this.error.set(e instanceof Error ? e.message : String(e)); }
  }
}
