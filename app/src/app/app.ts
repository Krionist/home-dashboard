import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { ConfigService } from './config.service';
import { HaService } from './ha.service';
import { Background } from './background';
import { PageComponent } from './page.component';
import { Notifications } from './overdue';
import { kiosk } from './kiosk';
import { WeatherAlert } from './weather-alert';
import { EditService, LAYOUTS } from './edit.service';
import { TabletSettings } from './tablet-settings';

@Component({
  selector: 'app-root',
  imports: [DatePipe, Background, Notifications, PageComponent, WeatherAlert, TabletSettings],
  template: `
    @if (k?.ringing()) {
      <!-- live MJPEG straight from HA: the nginx /camera cache is minutes stale -->
      <div class="doorbell" (click)="k!.ring(false)">
        @if (doorbellSrc(); as src) { <img [src]="src" alt="Csengő kamera" /> }
        <span>🔔 Csengetnek</span>
      </div>
    } @else if (k?.night()) {
      <!-- AMOLED: drift a few px every minute against burn-in -->
      <div class="night-clock" (click)="k!.test.set(false)" [style.translate]="drift(k!.now())">{{ k!.now() | date: 'HH:mm' }}</div>
    } @else {
    @if (!eco()) { <app-bg /> }
    @if (cfg.error() || ha.error()) { <p class="err">{{ cfg.error() }} {{ ha.error() }}</p> }
    @if (ed.on()) {
      <div class="edit-bar">
        <span>Szerkesztés</span>
        @if (!tablet && cfg.config(); as c) {
          <div class="tab-edit">
            <input #name [value]="c.pages[tab()].name" (change)="ed.renamePage(tab(), name.value); name.value = cfg.config()!.pages[tab()].name" (keydown.enter)="name.blur()" aria-label="Tab neve" title="Tab neve" />
            <button [disabled]="tab() === 0" (click)="sel.set(ed.movePage(tab(), -1))" aria-label="Tab balra" title="Tab balra">←</button>
            <button [disabled]="tab() === c.pages.length - 1" (click)="sel.set(ed.movePage(tab(), 1))" aria-label="Tab jobbra" title="Tab jobbra">→</button>
            <button class="del" [disabled]="c.pages.length < 2" (click)="ed.removePage(tab())" aria-label="Tab törlése" title="Tab törlése">✕</button>
            <select #lay (change)="sel.set(ed.addPage(LAYOUTS[+lay.value].sizes)); lay.value = ''" aria-label="Új tab" title="Új tab, oszlopkiosztással">
              <option value="">＋ Új tab</option>
              @for (l of LAYOUTS; track l.label) { <option [value]="$index">{{ l.label }}</option> }
            </select>
          </div>
        }
        @if (ed.error()) { <span class="err">{{ ed.error() }}</span> }
        <button class="on" [disabled]="ed.busy()" (click)="ed.save()">Mentés</button>
        <button [disabled]="ed.busy()" (click)="ed.cancel()">Mégse</button>
      </div>
    }
    @if (cfg.config()?.weatherAlert; as wa) { <app-weather-alert [entity]="wa.entity" [hours]="wa.hours ?? 6" /> }
    @if (tablet && cfg.config()?.tablet; as t) {
      <app-page class="tablet" [page]="t" key="tablet" />
      <nav [class.min]="!navOpen()">
        <button (click)="navOpen.set(!navOpen())" [attr.aria-label]="navOpen() ? 'Menü bezár' : 'Menü'">{{ navOpen() ? '✕' : '☰' }}</button>
        <button (click)="ed.start()" aria-label="Szerkesztés" title="Szerkesztés">✏️</button>
        <button (click)="settings.set(true)" aria-label="Beállítások" title="Beállítások">⚙️</button>
        <button (click)="k!.test.set(true)" aria-label="Éjszakai óra teszt" title="Éjszakai óra teszt">🌙</button>
        @if (t.doorbell) { <button (click)="k!.ring()" aria-label="Csengő teszt" title="Csengő teszt">📣</button> }
        @if (cfg.config(); as c) { <app-notify [config]="c" /> }
      </nav>
      @if (settings()) { <app-tablet-settings (close)="settings.set(false)" /> }
    } @else if (cfg.config(); as c) {
      <nav>
        <div class="seg" [style.--n]="c.pages.length" [style.--i]="tab()">
          <span class="seg-pill"></span>
          @for (p of c.pages; track p.name; let i = $index) {
            <button [class.on]="i === tab()" (click)="sel.set(i)">
              <svg [class]="'nav-ico ' + navIcon(p.name)" viewBox="0 0 24 24" aria-hidden="true">
                @switch (navIcon(p.name)) {
                  @case ('home') {
                    <path class="smoke" d="M17 3q1.5 1.5 0 3t0 3" />
                    <path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /><rect class="door" x="10" y="14" width="4" height="6" rx=".5" />
                  }
                  @case ('services') {
                    <g class="gear"><circle cx="12" cy="12" r="3.2" />
                      @for (k of [0, 1, 2, 3, 4, 5]; track k) { <line x1="12" y1="3" x2="12" y2="6" [attr.transform]="'rotate(' + k * 60 + ' 12 12)'" /> }
                      <circle cx="12" cy="12" r="6.5" /></g>
                  }
                  @case ('car') {
                    <path d="M3 16v-3l3-1 3-5h7l4 5 1 1v3h-2M9.5 16h5M3 16h1.5" /><path d="M7 12h12" /><circle cx="7" cy="16.5" r="2" /><circle cx="17" cy="16.5" r="2" />
                  }
                  @default { <rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /> }
                }
              </svg>
              {{ p.name }}
            </button>
          }
        </div>
        @if (!ha.connected()) { <span class="err">HA offline</span> }
        @if (!ed.on()) { <button class="edit-btn" (click)="ed.start()" aria-label="Szerkesztés" title="Szerkesztés">✏️</button> }
        <app-notify [config]="c" />
      </nav>
      <!-- recreated per tab so the cards replay their entrance animation -->
      @for (p of [c.pages[tab()]]; track p.name) { <app-page [page]="p" [key]="tab()" /> }
    } @else if (!cfg.error()) {
      <div class="boot" aria-label="Betöltés"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" pathLength="100" /></svg></div>
    }
    }`,
})
export class App {
  readonly cfg = inject(ConfigService);
  readonly ha = inject(HaService);
  readonly ed = inject(EditService);
  readonly sel = signal(0);
  readonly tab = computed(() => Math.max(0, Math.min(this.sel(), (this.cfg.config()?.pages.length ?? 1) - 1))); // deleting or cancelling can shorten the list
  readonly LAYOUTS = LAYOUTS;
  readonly settings = signal(false);
  readonly navOpen = signal(false); // tablet pill starts collapsed: just ☰ and, if any, the bell with its red count
  readonly tablet = location.pathname.startsWith('/tablet');
  readonly k = this.tablet ? kiosk(() => this.cfg.config()?.tablet?.brightness, () => this.cfg.config()?.tablet?.doorbell) : undefined;
  readonly doorbellSrc = computed(() => {
    const c = this.cfg.config(), cam = c?.tablet?.doorbell?.camera;
    const pic = cam ? (this.ha.entities()[cam]?.attributes['entity_picture'] as string | undefined) : undefined;
    return pic ? c!.haUrl + pic.replace('/api/camera_proxy/', '/api/camera_proxy_stream/') : '';
  });
  readonly eco = computed(() => this.tablet && !!this.cfg.config()?.tablet?.brightness?.eco);
  drift(d: Date) { const m = d.getHours() * 60 + d.getMinutes(); return `${(m * 37) % 61 - 30}px ${(m * 53) % 41 - 20}px`; }
  readonly navIcon = (name: string) => (/home|főoldal/i.test(name) ? 'home' : /servic|szolg/i.test(name) ? 'services' : /autó|prius/i.test(name) ? 'car' : 'grid');

  constructor() {
    if (this.tablet) {
      document.body.classList.add('tablet');
      // double-tap on empty space reloads the page (taps on controls are ignored)
      document.addEventListener('dblclick', e => { if (!(e.target as Element).closest('button, a, input, .tset-bg, .notif')) location.reload(); });
      effect(() => document.body.classList.toggle('eco', this.eco()));
    }
    this.cfg.load().then(() => {
      const c = this.cfg.config();
      if (c) this.ha.connect(c.haUrl);
    });
  }
}
