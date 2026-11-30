import { Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { TodoItem, overdue } from './calendar';
import { Config } from './config';
import { HaService } from './ha.service';
import { lowBattery } from './widgets/devices';

interface TodoResp { response: Record<string, { items: TodoItem[] }> }
interface Hit { summary: string; url?: string }

// bell in the floating nav: todo items (Vikunja) due today or late + phones/watches under 25%, in a drop-down.
// Opens by itself the first time something shows up; tapping a task opens its todo source's url.
@Component({
  selector: 'app-notify',
  host: { '(document:click)': 'outside($event)' },
  template: `
    <button class="bell" [class.has]="count()" [class.on]="open()" (click)="open.set(!open())" aria-label="Értesítések">
      <svg class="nav-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></svg>
      @if (count()) { <b>{{ count() }}</b> }
    </button>
    @if (open()) {
      <div class="notif" role="dialog">
        @if (!count()) { <p class="muted">Nincs értesítés</p> }
        @for (h of hits(); track $index) {
          <a class="notif-row late" [href]="h.url || null" target="_blank" rel="noopener" (click)="open.set(false)">
            <i>⏰</i><span>{{ h.summary }}<small>Lejárt feladat</small></span>
          </a>
        }
        @for (b of bat(); track b.name) {
          <div class="notif-row bat"><i>🪫</i><span>{{ b.name }}<small>Akku {{ b.pct }}%</small></span></div>
        }
      </div>
    }`,
})
export class Notifications {
  private readonly ha = inject(HaService);
  readonly config = input.required<Config>();
  readonly hits = signal<Hit[]>([]);
  readonly open = signal(false);
  readonly bat = computed(() => {
    const devices = this.config().pages.flatMap(p => p.columns.flatMap(c => c.widgets.flatMap(w => (w.type === 'devices' ? w.devices : []))));
    return lowBattery(devices, this.ha.entities());
  });
  readonly count = computed(() => this.hits().length + this.bat().length);
  private shown = false;

  constructor() {
    effect(() => {
      if (this.ha.connected()) untracked(() => this.load());
    });
    effect(() => {
      if (this.count() && !this.shown) { this.shown = true; untracked(() => this.open.set(true)); }
    });
    const id = setInterval(() => this.ha.connected() && this.load(), 30 * 60_000);
    inject(DestroyRef).onDestroy(() => clearInterval(id));
  }

  outside(e: MouseEvent) {
    if (this.open() && !(e.target as Element).closest('app-notify')) this.open.set(false);
  }

  private async load() {
    const sources = this.config().pages.flatMap(p => p.columns.flatMap(c => c.widgets.flatMap(w =>
      w.type === 'calendar' ? w.entities.flatMap(e => ('ids' in e ? [e] : [])) : [])));
    const res = await Promise.allSettled(sources.map(async s => {
      const t = await this.ha.ws<TodoResp>({
        type: 'call_service', domain: 'todo', service: 'get_items',
        target: { entity_id: s.ids }, service_data: { status: 'needs_action' }, return_response: true,
      });
      return overdue(Object.values(t.response).flatMap(l => l.items)).map(i => ({ summary: i.summary, url: s.url }));
    }));
    this.hits.set(res.flatMap(r => (r.status === 'fulfilled' ? r.value : [])));
  }
}
