import { Component, input, output, signal } from '@angular/core';

// icons a tab can have; the config stores the key (pages[].icon)
export const TAB_ICONS = {
  home: 'Ház', services: 'Fogaskerék', grid: 'Rács', car: 'Autó', news: 'Hírek', server: 'Szerver', media: 'Lejátszás', chart: 'Grafikon',
  calendar: 'Naptár', tasks: 'Feladatok', bulb: 'Lámpa', bolt: 'Energia', camera: 'Kamera', heart: 'Egészség', cart: 'Bevásárlás', tools: 'Szerszám', star: 'Csillag',
} as const;
export type TabIconName = keyof typeof TAB_ICONS;

// the chosen icon, else (none or a typo in the config) a guess from the name
export function tabIcon(p: { name: string; icon?: string }): TabIconName {
  if (p.icon && Object.hasOwn(TAB_ICONS, p.icon)) return p.icon as TabIconName;
  return /home|főoldal/i.test(p.name) ? 'home' : /servic|szolg/i.test(p.name) ? 'services' : /autó|prius|^car$/i.test(p.name) ? 'car' : /feladat|teendő|tasks?\b|to-?do/i.test(p.name) ? 'tasks' : /calend|naptár/i.test(p.name) ? 'calendar' : /news|hírek/i.test(p.name) ? 'news' : 'grid';
}

@Component({
  selector: 'app-tab-icon',
  host: { style: 'display: contents' },
  template: `
    <svg [class]="'nav-ico ' + name()" viewBox="0 0 24 24" aria-hidden="true">
      @switch (name()) {
        @case ('home') {
          <path class="smoke" d="M17 3q1.5 1.5 0 3t0 3" />
          <path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /><rect class="door" x="10" y="14" width="4" height="6" rx=".5" />
        }
        @case ('services') {
          <g class="gear"><circle cx="12" cy="12" r="3.2" />
            @for (k of [0, 1, 2, 3, 4, 5]; track k) { <line x1="12" y1="3" x2="12" y2="6" [attr.transform]="'rotate(' + k * 60 + ' 12 12)'" /> }
            <circle cx="12" cy="12" r="6.5" /></g>
        }
        @case ('car') { <path d="M3 16v-3l3-1 3-5h7l4 5 1 1v3h-2M9.5 16h5M3 16h1.5" /><path d="M7 12h12" /><circle cx="7" cy="16.5" r="2" /><circle cx="17" cy="16.5" r="2" /> }
        @case ('news') { <path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2h-1" /><path d="M7 9h7M7 12.5h7M7 16h4" /> }
        @case ('server') { <rect x="4" y="4" width="16" height="7" rx="1.5" /><rect x="4" y="13" width="16" height="7" rx="1.5" /><path d="M8 7.5h.01M8 16.5h.01M12 7.5h4M12 16.5h4" /> }
        @case ('media') { <rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M10 9v6l5-3z" /> }
        @case ('chart') { <path d="M4 4v16h16" /><path d="M7 15l4-5 3 3 5-7" /> }
        @case ('calendar') { <rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M8 3v4M16 3v4" /> }
        @case ('tasks') { <path d="M4 6.5l1.5 1.5L8.5 5M4 12.5l1.5 1.5 3-3M4 18.5l1.5 1.5 3-3M12 6.5h8M12 12.5h8M12 18.5h8" /> }
        @case ('bulb') { <path d="M9 17c0-2-3-3.5-3-7a6 6 0 0 1 12 0c0 3.5-3 5-3 7zM10 20.5h4" /> }
        @case ('bolt') { <path d="M13 3L5 14h6l-1 7 8-11h-6z" /> }
        @case ('camera') { <path d="M4 8h4l1.5-2.5h5L16 8h4v11H4z" /><circle cx="12" cy="13" r="3.2" /> }
        @case ('heart') { <path d="M12 20C5 15 3.5 12 3.5 9A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 2c0 3-1.5 6-8.5 11z" /> }
        @case ('cart') { <path d="M3 4h2.5l2.5 11h10l2-8H6.5" /><circle cx="9.5" cy="19" r="1.5" /><circle cx="17" cy="19" r="1.5" /> }
        @case ('tools') { <path d="M20 7a4.5 4.5 0 0 1-6 5l-7 7.5a1.8 1.8 0 0 1-2.5-2.5L12 10a4.5 4.5 0 0 1 5-6l-2.5 2.5 3 3z" /> }
        @case ('star') { <path d="M12 3.5l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-3-5.3 3 1.1-6L3.4 9.8l6-.8z" /> }
        @default { <rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /> }
      }
    </svg>`,
})
export class TabIcon {
  readonly name = input.required<TabIconName>();
}

// button with the current icon; opens the choices above it
@Component({
  selector: 'app-tab-icon-picker',
  imports: [TabIcon],
  host: { class: 'ico-pick', '(keydown.escape)': 'open.set(false)' },
  template: `
    <button (click)="open.set(!open())" [attr.aria-expanded]="open()" [attr.aria-label]="'Tab ikonja: ' + ICONS[current()]" title="Tab ikonja"><app-tab-icon [name]="current()" /></button>
    @if (open()) {
      <div class="ico-pop">
        @for (k of keys; track k) {
          <button [class.on]="k === current()" [attr.aria-pressed]="k === current()" (click)="choose(k)" [attr.aria-label]="ICONS[k]" [title]="ICONS[k]"><app-tab-icon [name]="k" /></button>
        }
        <button class="ico-auto" (click)="choose(undefined)">Név alapján</button>
      </div>
    }`,
})
export class TabIconPicker {
  readonly current = input.required<TabIconName>();
  readonly pick = output<TabIconName | undefined>(); // undefined: back to the guess from the name
  readonly open = signal(false);
  readonly ICONS = TAB_ICONS;
  readonly keys = Object.keys(TAB_ICONS) as TabIconName[];

  choose(k?: TabIconName) {
    this.open.set(false);
    this.pick.emit(k);
  }
}
