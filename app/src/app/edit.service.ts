import { Injectable, inject, signal } from '@angular/core';
import { Config, Page, Widget, isWidget } from './config';
import { ConfigService } from './config.service';
import { HaService } from './ha.service';
import { Brightness } from './kiosk';

export type PageKey = number | 'tablet';

// edit mode works on cfg.config() in place (a fresh clone per change, so signals fire); cancel restores the snapshot
@Injectable({ providedIn: 'root' })
export class EditService {
  private readonly cfg = inject(ConfigService);
  private readonly ha = inject(HaService);
  readonly on = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly trash = signal<Widget[]>([]); // removed this session, offered again in the catalog
  readonly listOpen = signal(''); // "col-index" of the widget whose item list is open
  private snapshot: Config | null = null;

  start() {
    this.snapshot = structuredClone(this.cfg.config());
    this.trash.set([]);
    this.listOpen.set('');
    this.error.set('');
    this.on.set(true);
  }

  cancel() {
    if (this.snapshot) this.cfg.config.set(this.snapshot);
    this.on.set(false);
  }

  async save() {
    this.busy.set(true);
    this.error.set('');
    try {
      const r = await fetch('config.json', {
        method: 'PUT', body: JSON.stringify(this.cfg.config()),
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await this.ha.token()}` },
      });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? `HTTP ${r.status}`);
      this.on.set(false);
    } catch (e) {
      this.error.set(`Mentés sikertelen: ${e instanceof Error ? e.message : e}`);
    } finally {
      this.busy.set(false);
    }
  }

  remove(key: PageKey, col: number, i: number) {
    this.listOpen.set('');
    this.change(key, p => this.trash.update(t => [...t, ...p.columns[col].widgets.splice(i, 1)]));
  }

  // dy: up/down within the column, dx: to the neighbouring column (appended at the end)
  move(key: PageKey, col: number, i: number, dy: number, dx: number) {
    this.listOpen.set('');
    this.change(key, p => {
      const from = p.columns[col].widgets;
      if (dx) {
        const to = p.columns[col + dx]?.widgets;
        if (to) to.push(...from.splice(i, 1));
      } else if (from[i + dy]) {
        [from[i], from[i + dy]] = [from[i + dy], from[i]];
      }
    });
  }

  toggle(key: PageKey, col: number, i: number, flag: 'compact' | 'big') {
    this.change(key, p => {
      const w = p.columns[col].widgets[i] as Widget & { big?: boolean };
      if (w[flag]) delete w[flag]; else w[flag] = true;
    });
  }

  add(key: PageKey, col: number, w: Widget) {
    this.change(key, p => p.columns[col].widgets.push(structuredClone(w)));
  }

  // fn mutates the entity list (ha-entities, climate) or device list (devices) of the widget
  editList(key: PageKey, col: number, i: number, fn: (list: unknown[]) => void) {
    this.change(key, p => {
      const w = p.columns[col].widgets[i] as { entities?: unknown[]; devices?: unknown[] };
      fn((w.devices ?? w.entities)!);
    });
  }

  // every distinct widget in the config plus the trash: the add list
  catalog(): { label: string; w: Widget }[] {
    const c = this.cfg.config();
    if (!c) return [];
    const all = [...c.pages, ...(c.tablet ? [c.tablet] : [])].flatMap(p => p.columns.flatMap(col => col.widgets));
    const seen = new Map<string, Widget>();
    for (const w of [...this.trash(), ...all]) seen.set(JSON.stringify(w), w);
    return [...seen.values()].map(w => ({ w, label: `${w.type} · ${'title' in w && w.title ? w.title : 'entity' in w ? w.entity : ''}` }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }

  parse(json: string): Widget {
    const w = JSON.parse(json);
    if (!isWidget(w)) throw new Error('ismeretlen widget type');
    return w;
  }

  // tablet settings pop-up: live preview straight into the config, save() persists it
  setBrightness(b: Brightness | undefined) {
    const c = structuredClone(this.cfg.config()!);
    if (!c.tablet) return;
    if (b) c.tablet.brightness = b; else delete c.tablet.brightness;
    this.cfg.config.set(c);
  }

  private change(key: PageKey, fn: (p: Page) => void) {
    const c = structuredClone(this.cfg.config()!);
    const p = key === 'tablet' ? c.tablet : c.pages[key];
    if (!p) return;
    fn(p);
    this.cfg.config.set(c);
  }
}
