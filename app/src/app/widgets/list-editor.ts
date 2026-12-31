import { Component, computed, inject, input } from '@angular/core';
import type { HassEntities } from 'home-assistant-js-websocket';
import { W } from '../config';
import { EditService, PageKey } from '../edit.service';
import { HaService } from '../ha.service';

export type ListWidget = W<'ha-entities'> | W<'climate'> | W<'devices'>;
type Device = W<'devices'>['devices'][number];

// companion app naming: sensor.X_battery_level → sensor.X_battery_state, sensor.X_charger_type (Android only)
export function toDevice(level: string, e: HassEntities): Device {
  const name = String(e[level]?.attributes['friendly_name'] ?? level).replace(/\s*(battery level|battery|akkumulátor.*)$/i, '');
  const state = level.replace(/_battery_level$/, '_battery_state');
  const charger = level.replace(/_battery_level$/, '_charger_type');
  return {
    name, level,
    state: state !== level && e[state] ? state : '',
    ...(charger !== level && e[charger] ? { charger } : {}),
    ...(/watch|óra/i.test(name) ? { kind: 'watch' as const } : /\btab|ipad/i.test(name) ? { kind: 'tablet' as const } : {}),
  };
}

export function options(type: ListWidget['type'], e: HassEntities, used: string[]): { id: string; name: string }[] {
  return Object.keys(e)
    .filter(id => !used.includes(id) && (type === 'ha-entities'
      || (type === 'climate' ? id.startsWith('climate.') : id.startsWith('sensor.') && e[id].attributes['device_class'] === 'battery')))
    .sort()
    .map(id => ({ id, name: e[id].attributes['friendly_name'] ?? id }));
}

// add/remove/reorder the items of a list widget, part of the widget editor
@Component({
  selector: 'app-list-editor',
  template: `
    <div class="wadd">
      @for (it of items(); track it.id; let n = $index) {
        <div class="wlist-row">
          <span>{{ it.name }}<small class="muted">{{ it.id }}</small></span>
          @if (it.device; as d) {
            <select #kind (change)="setKind(n, kind.value)" aria-label="Típus">
              <option value="phone" [selected]="!d.kind || d.kind === 'phone'">telefon</option>
              <option value="watch" [selected]="d.kind === 'watch'">óra</option>
              <option value="tablet" [selected]="d.kind === 'tablet'">tablet</option>
            </select>
          }
          <button (click)="move(n, -1)" [disabled]="n === 0" aria-label="Fel">↑</button>
          <button (click)="move(n, 1)" [disabled]="n === items().length - 1" aria-label="Le">↓</button>
          <button class="del" (click)="remove(n)" aria-label="Kiszedés">✕</button>
        </div>
      }
      <input #add [attr.list]="listId" (change)="pick(add)" placeholder="＋ hozzáadás: név vagy entity_id" aria-label="Hozzáadás" />
      <datalist [id]="listId">
        @for (o of choices(); track o.id) { <option [value]="o.id">{{ o.name }}</option> }
      </datalist>
    </div>`,
})
export class ListEditor {
  private readonly ha = inject(HaService);
  private readonly ed = inject(EditService);
  readonly w = input.required<ListWidget>();
  readonly key = input.required<PageKey>();
  readonly col = input.required<number>();
  readonly i = input.required<number>();
  readonly listId = `wlist-${Math.random().toString(36).slice(2)}`;

  readonly items = computed(() => {
    const w = this.w(), e = this.ha.entities();
    return w.type === 'devices'
      ? w.devices.map(d => ({ id: d.level, name: d.name, device: d }))
      : w.entities.map(id => ({ id, name: String(e[id]?.attributes['friendly_name'] ?? id), device: null }));
  });
  readonly choices = computed(() => options(this.w().type, this.ha.entities(), this.items().map(it => it.id)));

  pick(el: HTMLInputElement) {
    const id = el.value.trim();
    if (!this.choices().some(o => o.id === id)) return;
    el.value = '';
    this.change(l => l.push(this.w().type === 'devices' ? toDevice(id, this.ha.entities()) : id));
  }

  remove(n: number) {
    this.change(l => l.splice(n, 1));
  }

  move(n: number, dy: number) {
    this.change(l => ([l[n], l[n + dy]] = [l[n + dy], l[n]]));
  }

  setKind(n: number, kind: string) {
    this.change(l => ((l[n] as Device).kind = kind as Device['kind']));
  }

  private change(fn: (list: unknown[]) => void) {
    this.ed.editWidget(this.key(), this.col(), this.i(), w => { fn(w.type === 'devices' ? w.devices : (w as W<'climate'>).entities); });
  }
}
