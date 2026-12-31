import { Component, computed, ElementRef, inject, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EditService, LAYOUTS } from './edit.service';
import { TAB_ICONS, TabIcon, tabIcon, TabIconName } from './tab-icon';

// ＋ button of the edit bar: asks for the new tab's name, icon and columns in a pop-up
@Component({
  selector: 'app-new-tab',
  imports: [FormsModule, TabIcon],
  template: `
    <button type="button" (click)="open()" aria-haspopup="dialog" title="Új tab">＋ Új tab</button>
    <dialog #dlg class="sparky-dlg nt-dlg" (click)="backdrop($event)" aria-labelledby="nt-title">
      <header><h3 id="nt-title">Új tab</h3><button type="button" (click)="dlg.close()" aria-label="Bezár">✕</button></header>
      <form (ngSubmit)="add()">
        <label class="nt-name">Név<input name="name" [ngModel]="name()" (ngModelChange)="name.set($event); error.set('')" autofocus autocomplete="off" placeholder="pl. Feladatok" /></label>
        <fieldset>
          <legend>Oszlopok</legend>
          <div class="nt-lays">
            @for (l of LAYOUTS; track l.label) {
              <label class="nt-opt"><input type="radio" name="layout" [value]="$index" [ngModel]="layout()" (ngModelChange)="layout.set($event)" />
                <span class="nt-cols" aria-hidden="true">@for (s of l.sizes; track $index) { <i [class.full]="s === 'full'"></i> }</span>{{ l.label }}</label>
            }
          </div>
        </fieldset>
        <fieldset>
          <legend>Ikon</legend>
          <div class="nt-icons">
            <label class="nt-opt nt-auto"><input type="radio" name="icon" value="" [ngModel]="icon()" (ngModelChange)="icon.set($event)" /><app-tab-icon [name]="guess()" />Név alapján</label>
            @for (k of icons; track k) {
              <label class="nt-opt" [title]="ICONS[k]"><input type="radio" name="icon" [value]="k" [ngModel]="icon()" (ngModelChange)="icon.set($event)" [attr.aria-label]="ICONS[k]" /><app-tab-icon [name]="k" /></label>
            }
          </div>
        </fieldset>
        <div class="nt-end">
          @if (error()) { <span class="err" role="alert">{{ error() }}</span> }
          <button type="button" (click)="dlg.close()">Mégse</button>
          <button class="on" type="submit" [disabled]="!name().trim()">Létrehozás</button>
        </div>
      </form>
    </dialog>`,
})
export class NewTab {
  private readonly ed = inject(EditService);
  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');
  readonly added = output<number>(); // index of the new tab
  readonly LAYOUTS = LAYOUTS;
  readonly ICONS = TAB_ICONS;
  readonly icons = Object.keys(TAB_ICONS) as TabIconName[];
  readonly name = signal('');
  readonly layout = signal(0);
  readonly icon = signal<TabIconName | ''>('');
  readonly error = signal('');
  readonly guess = computed(() => tabIcon({ name: this.name() }));

  open() {
    this.name.set('');
    this.layout.set(0);
    this.icon.set('');
    this.error.set('');
    this.dlg().nativeElement.showModal();
  }

  // returns nothing on purpose: a handler returning false makes Angular preventDefault, which would block the submit button
  backdrop(e: Event) { if (e.target === this.dlg().nativeElement) this.dlg().nativeElement.close(); }

  add() {
    if (!this.name().trim()) return;
    try {
      const i = this.ed.addPage(this.name(), LAYOUTS[this.layout()].sizes, this.icon() || undefined);
      this.dlg().nativeElement.close();
      this.added.emit(i);
    } catch (e) { this.error.set((e as Error).message); }
  }
}
