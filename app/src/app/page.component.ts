import { Component, computed, inject, input, signal } from '@angular/core';
import { EditService, PageKey } from './edit.service';
import { Page, Widget } from './config';
import { needsSetup, STARTERS } from './starters';
import { BookmarksWidget } from './widgets/bookmarks';
import { CalendarWidget } from './widgets/calendar';
import { CalendarBoardWidget } from './widgets/calendar-board';
import { CameraWidget } from './widgets/camera';
import { CarWidget } from './widgets/car';
import { CarKmWidget } from './widgets/car-km';
import { CarLogWidget } from './widgets/car-log';
import { CarStatsWidget } from './widgets/car-stats';
import { CarTodoWidget } from './widgets/car-todos';
import { ClimateWidget } from './widgets/climate';
import { ClockWeatherWidget } from './widgets/clock-weather';
import { ForecastWidget } from './widgets/forecast';
import { TempChartWidget } from './widgets/temp-chart';
import { TodoDueWidget } from './widgets/todo-due';
import { DevicesWidget } from './widgets/devices';
import { HaButtonWidget } from './widgets/ha-button';
import { HaEntitiesWidget } from './widgets/ha-entities';
import { IframeWidget } from './widgets/iframe';
import { JellyfinWidget } from './widgets/jellyfin';
import { K8sWidget } from './widgets/k8s';
import { ListEditor } from './widgets/list-editor';
import { LinkwardenWidget } from './widgets/linkwarden';
import { LonghornWidget } from './widgets/longhorn';
import { LubeloggerWidget } from './widgets/lubelogger';
import { MonitorWidget } from './widgets/monitor';
import { NetworkWidget } from './widgets/network';
import { PiholeWidget } from './widgets/pihole';
import { PowerWidget } from './widgets/power';
import { PurifierWidget } from './widgets/purifier';
import { WasherWidget } from './widgets/washer';
import { RssWidget } from './widgets/rss';
import { SearchWidget } from './widgets/search';
import { TorrentWidget } from './widgets/torrent';
import { ServersWidget } from './widgets/servers';
import { SparkyWidget } from './widgets/sparky';
import { RadarWidget } from './widgets/radar';
import { UpsWidget } from './widgets/ups';
import { VikunjaKanbanWidget } from './widgets/vikunja-kanban';
import { VikunjaListWidget } from './widgets/vikunja-list';
import { WaqiWidget } from './widgets/waqi';
import { HAS_ART, WidgetIcon } from './widgets/widget-icon';

const isType = (s: string): s is Widget['type'] => Object.hasOwn(STARTERS, s);

@Component({
  selector: 'app-page',
  imports: [BookmarksWidget, CalendarBoardWidget, CalendarWidget, CameraWidget, CarWidget, CarKmWidget, CarLogWidget, CarStatsWidget, CarTodoWidget, ClimateWidget, ClockWeatherWidget, DevicesWidget, ForecastWidget, HaButtonWidget, HaEntitiesWidget, IframeWidget, RadarWidget, JellyfinWidget, K8sWidget, LinkwardenWidget, ListEditor,
    LonghornWidget, LubeloggerWidget, MonitorWidget, NetworkWidget, PiholeWidget, PowerWidget, PurifierWidget, RssWidget, SearchWidget, ServersWidget, SparkyWidget, TempChartWidget, TodoDueWidget, TorrentWidget, UpsWidget, VikunjaKanbanWidget, VikunjaListWidget, WaqiWidget, WasherWidget, WidgetIcon],
  template: `
    <div class="grid" [style.--cols]="cols()">
      @for (col of page().columns; track $index; let ci = $index) {
        <div class="col" [class.main]="col.size === 'full'">
          @for (w of col.widgets; track $index) {
            <!-- wrapper so the corner icon can sit over the widget's first card -->
            <div class="wbox" [class.has-ico]="!HAS_ART.includes(w.type)" [class.linked]="w.url && !ed.on()" (click)="open(w, $event)">
            @if (ed.on()) {
              <div class="wedit">
                <button (click)="ed.move(key(), ci, $index, -1, 0)" aria-label="Fel">↑</button>
                <button (click)="ed.move(key(), ci, $index, 1, 0)" aria-label="Le">↓</button>
                <button (click)="ed.move(key(), ci, $index, 0, -1)" aria-label="Balra">←</button>
                <button (click)="ed.move(key(), ci, $index, 0, 1)" aria-label="Jobbra">→</button>
                @if (LISTS.includes(w.type)) {
                  <button [class.on]="ed.listOpen() === ci + '-' + $index" (click)="openList(ci + '-' + $index)" aria-label="Elemek szerkesztése" title="Elemek szerkesztése">✎</button>
                }
                @if (COMPACT.includes(w.type)) {
                  <button [class.on]="w.compact" (click)="ed.toggle(key(), ci, $index, 'compact')" aria-label="Kompakt" title="Kompakt nézet">◱</button>
                }
                @if (w.type === 'clock-weather') {
                  <button [class.on]="$any(w).big" (click)="ed.toggle(key(), ci, $index, 'big')" aria-label="Nagy óra" title="Nagy óra">⛶</button>
                }
                <button class="del" (click)="ed.remove(key(), ci, $index)" aria-label="Törlés">✕</button>
              </div>
              @if (ed.listOpen() === ci + '-' + $index) {
                <app-list-editor [w]="$any(w)" [key]="key()" [col]="ci" [i]="$index" />
              }
            }
            <!-- keyed by content: a swapped or edited widget is recreated, because widgets load their data on creation -->
            @for (x of [w]; track id(x)) {
            @switch (w.type) {
              @case ('clock-weather') { <app-clock-weather [w]="$any(w)" /> }
              @case ('search') { <app-search [w]="$any(w)" /> }
              @case ('bookmarks') { <app-bookmarks [w]="$any(w)" /> }
              @case ('monitor') { <app-monitor [w]="$any(w)" /> }
              @case ('iframe') { <app-iframe [w]="$any(w)" /> }
              @case ('radar') { <app-radar [w]="$any(w)" /> }
              @case ('rss') { <app-rss [w]="$any(w)" /> }
              @case ('ha-entities') { <app-ha-entities [w]="$any(w)" /> }
              @case ('calendar') { <app-calendar [w]="$any(w)" /> }
              @case ('calendar-board') { <app-calendar-board [w]="$any(w)" /> }
              @case ('longhorn') { <app-longhorn [w]="$any(w)" /> }
              @case ('linkwarden') { <app-linkwarden [w]="$any(w)" /> }
              @case ('waqi') { <app-waqi [w]="$any(w)" /> }
              @case ('camera') { <app-camera [w]="$any(w)" /> }
              @case ('climate') { <app-climate [w]="$any(w)" /> }
              @case ('servers') { <app-servers [w]="$any(w)" /> }
              @case ('pihole') { <app-pihole [w]="$any(w)" /> }
              @case ('torrent') { <app-torrent [w]="$any(w)" /> }
              @case ('purifier') { <app-purifier [w]="$any(w)" /> }
              @case ('washer') { <app-washer [w]="$any(w)" /> }
              @case ('ups') { <app-ups [w]="$any(w)" /> }
              @case ('power') { <app-power [w]="$any(w)" /> }
              @case ('ha-button') { <app-ha-button [w]="$any(w)" /> }
              @case ('devices') { <app-devices [w]="$any(w)" /> }
              @case ('forecast') { <app-forecast [w]="$any(w)" /> }
              @case ('temp-chart') { <app-temp-chart [w]="$any(w)" /> }
              @case ('todo-due') { <app-todo-due [w]="$any(w)" /> }
              @case ('sparky') { <app-sparky [w]="$any(w)" /> }
              @case ('k8s') { <app-k8s [w]="$any(w)" /> }
              @case ('jellyfin') { <app-jellyfin [w]="$any(w)" /> }
              @case ('lubelogger') { <app-lubelogger [w]="$any(w)" /> }
              @case ('car') { <app-car [w]="$any(w)" /> }
              @case ('car-stats') { <app-car-stats [w]="$any(w)" /> }
              @case ('car-km') { <app-car-km [w]="$any(w)" /> }
              @case ('car-log') { <app-car-log [w]="$any(w)" /> }
              @case ('car-todo') { <app-car-todo [w]="$any(w)" /> }
              @case ('vikunja-list') { <app-vikunja-list [w]="$any(w)" /> }
              @case ('vikunja-kanban') { <app-vikunja-kanban [w]="$any(w)" /> }
              @case ('network') { <app-network [w]="$any(w)" /> }
            }
            }
            @if (!HAS_ART.includes(w.type)) { <app-widget-icon [type]="w.type" /> }
            </div>
          }
          @if (ed.on()) {
            @if (adding() === ci) {
              <div class="card wadd">
                <select #pick (change)="json.value = blank(pick.value)" aria-label="Widget">
                  <option value="">– válassz widgetet –</option>
                  <optgroup label="Új widget">
                    @for (s of starters; track s.type) { <option [value]="s.type">{{ s.title }} · {{ s.type }}{{ s.setup ? ' (kitöltendő)' : '' }}</option> }
                  </optgroup>
                  <optgroup label="Már használt, beállításokkal együtt">
                    @for (o of ed.catalog(); track $index) { <option [value]="$index">{{ o.label }}</option> }
                  </optgroup>
                </select>
                <textarea #json rows="5" placeholder="vagy a widget JSON-ja" aria-label="Widget JSON"></textarea>
                @if (addErr()) { <div class="err">{{ addErr() }}</div> }
                <div class="wadd-btns">
                  <button (click)="add(ci, pick.value, json.value)">Hozzáad</button>
                  <button (click)="adding.set(null)">Mégse</button>
                </div>
              </div>
            } @else {
              <button class="wadd-open" (click)="adding.set(ci); addErr.set('')">＋ Widget</button>
            }
          }
        </div>
      }
    </div>`,
})
export class PageComponent {
  readonly page = input.required<Page>();
  readonly key = input.required<PageKey>(); // which page of the config this is, for edits
  readonly ed = inject(EditService);
  readonly adding = signal<number | null>(null);
  // the widget's own buttons/links keep working; only clicks elsewhere on it open w.url
  open(w: Widget, e: MouseEvent) {
    if (w.url && !this.ed.on() && !(e.target as Element).closest('a, button, input, select, textarea, label, svg.dev'))
      window.open(w.url, '_blank', 'noopener');
  }
  readonly addErr = signal('');

  readonly starters = Object.values(STARTERS).map(w => ({ type: w.type, title: ('title' in w && w.title) || (w.type === 'search' ? 'Kereső' : 'Óra és időjárás'), setup: needsSetup(w) }))
    .sort((a, b) => a.title.localeCompare(b.title, 'hu'));

  // JSON to complete for a new widget that cannot work without its settings
  blank(pick: string) {
    return isType(pick) && needsSetup(STARTERS[pick]) ? JSON.stringify(STARTERS[pick], null, 2) : '';
  }

  add(col: number, pick: string, json: string) {
    try {
      const w = json.trim() ? this.ed.parse(json) : (isType(pick) ? structuredClone(STARTERS[pick]) : this.ed.catalog()[Number(pick)]?.w);
      if (!pick && !json.trim()) throw new Error('válassz widgetet vagy írj JSON-t');
      this.ed.add(this.key(), col, w!);
      this.adding.set(null);
    } catch (e) {
      this.addErr.set(e instanceof Error ? e.message : String(e));
    }
  }
  openList(id: string) {
    this.ed.listOpen.update(v => (v === id ? '' : id));
  }
  // every edit clones the config, so the content is the only identity a widget has; cached because this runs on each change detection
  private readonly ids = new WeakMap<Widget, string>();
  id(w: Widget) {
    let s = this.ids.get(w);
    if (!s) this.ids.set(w, (s = JSON.stringify(w)));
    return s;
  }
  readonly HAS_ART = HAS_ART;
  readonly LISTS = ['ha-entities', 'climate', 'devices'];
  readonly COMPACT = ['clock-weather', 'waqi', 'forecast', 'temp-chart', 'calendar']; // widgets with a compact variant
  readonly cols = computed(() => this.page().columns.map(c => (c.size === 'small' ? '300px' : 'minmax(0,1fr)')).join(' '));
}
