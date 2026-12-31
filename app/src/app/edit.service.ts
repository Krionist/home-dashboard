import { Injectable, inject, signal } from '@angular/core';
import { Column, Config, Page, Widget, isWidget } from './config';
import { ConfigService } from './config.service';
import { HaService } from './ha.service';
import { Brightness } from './kiosk';
import { STARTERS } from './starters';

export type PageKey = number | 'tablet';
// column layouts offered for a new tab
export const LAYOUTS: { label: string; sizes: Column['size'][] }[] = [
  { label: 'keskeny · széles · keskeny', sizes: ['small', 'full', 'small'] },
  { label: 'széles · keskeny', sizes: ['full', 'small'] },
  { label: 'egy széles', sizes: ['full'] },
  { label: 'három egyforma', sizes: ['full', 'full', 'full'] },
];

// index in LAYOUTS, -1 for a hand-written one
export const layoutOf = (p: Page) => LAYOUTS.findIndex(l => l.sizes.join() === p.columns.map(c => c.size).join());

// edit mode works on cfg.config() in place (a fresh clone per change, so signals fire); cancel restores the snapshot
@Injectable({ providedIn: 'root' })
export class EditService {
  private readonly cfg = inject(ConfigService);
  private readonly ha = inject(HaService);
  readonly on = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly trash = signal<Widget[]>([]); // removed this session, offered again in the catalog
  readonly listOpen = signal(''); // "col-index" of the widget whose editor is open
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

  // fn mutates the widget or returns the one to put in its place
  editWidget(key: PageKey, col: number, i: number, fn: (w: Widget) => Widget | void) {
    this.change(key, p => {
      const ws = p.columns[col].widgets;
      ws[i] = fn(ws[i]) ?? ws[i];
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
    // a missing list would break the whole page when drawn
    for (const [k, v] of Object.entries(STARTERS[w.type]))
      if (Array.isArray(v) && !Array.isArray((w as unknown as Record<string, unknown>)[k])) throw new Error(`hiányzó lista: ${k}`);
    return w;
  }

  // tablet settings pop-up: live preview straight into the config, save() persists it
  setBrightness(b: Brightness | undefined) {
    const c = structuredClone(this.cfg.config()!);
    if (!c.tablet) return;
    if (b) c.tablet.brightness = b; else delete c.tablet.brightness;
    this.cfg.config.set(c);
  }

  // tabs are tracked by name, so names stay unique; returns the index to show
  addPage(raw: string, sizes: Column['size'][], icon?: string): number {
    const name = raw.trim(), c = structuredClone(this.cfg.config()!);
    if (!name) throw new Error('Adj nevet a tabnak');
    if (c.pages.some(p => p.name === name)) throw new Error(`Már van „${name}” nevű tab`);
    this.setPages(c, [...c.pages, { name, ...(icon ? { icon } : {}), columns: sizes.map(size => ({ size, widgets: [] })) }]);
    return c.pages.length - 1;
  }

  renamePage(i: number, raw: string) {
    const name = raw.trim(), c = structuredClone(this.cfg.config()!);
    this.error.set('');
    if (!name || name === c.pages[i].name) return;
    if (c.pages.some(p => p.name === name)) return this.error.set(`Már van „${name}” nevű tab`);
    c.pages[i].name = name;
    this.cfg.config.set(c);
  }

  setPageIcon(i: number, icon?: string) {
    this.change(i, p => { if (icon) p.icon = icon; else delete p.icon; });
  }

  // widgets of columns that no longer exist go to the bottom of the last one kept
  setLayout(i: number, sizes: Column['size'][]) {
    this.listOpen.set('');
    this.change(i, p => {
      const old = p.columns;
      p.columns = sizes.map((size, n) => ({ ...old[n], size, widgets: old[n]?.widgets ?? [] }));
      p.columns[sizes.length - 1].widgets.push(...old.slice(sizes.length).flatMap(c => c.widgets));
    });
  }

  movePage(i: number, dx: number): number {
    const c = structuredClone(this.cfg.config()!), to = i + dx;
    if (!c.pages[to]) return i;
    [c.pages[i], c.pages[to]] = [c.pages[to], c.pages[i]];
    this.setPages(c, c.pages);
    return to;
  }

  // its widgets stay available in the catalog until the edit ends; the last tab cannot go
  removePage(i: number) {
    const c = structuredClone(this.cfg.config()!);
    if (c.pages.length < 2) return;
    const [gone] = c.pages.splice(i, 1);
    this.trash.update(t => [...t, ...gone.columns.flatMap(col => col.widgets)]);
    this.setPages(c, c.pages);
  }

  private setPages(c: Config, pages: Page[]) {
    c.pages = pages;
    this.listOpen.set('');
    this.error.set('');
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
