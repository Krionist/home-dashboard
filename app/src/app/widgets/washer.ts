import { Component, computed, inject, input } from '@angular/core';
import { W } from '../config';
import { HaService } from '../ha.service';

const LABEL: Record<string, string> = { running: 'Mos', paused: 'Szünet', alarm: 'Hiba', standby: 'Készenlét', off: 'Ki' };

// front-loader: the drum spins and the water sloshes while running; start/pause/stop are HA buttons
@Component({
  selector: 'app-washer',
  template: `
    <section class="card">
      <h2>{{ w().title }}</h2>
      <div class="ph-head">
        <span><i class="flag" [class.on]="v().running" [class.warn]="v().status === 'paused'" [class.bad-flag]="v().status === 'alarm'"></i> {{ v().label }}</span>
        <span class="muted">{{ v().door === 'open' ? 'Ajtó nyitva' : v().door === 'closed' ? 'Ajtó zárva' : '' }}</span>
      </div>
      <svg class="wa-scene" [class.run]="v().running" [class.off]="v().status === 'off'" viewBox="0 0 260 110">
        <rect class="body" x="85" y="4" width="90" height="102" rx="10" />
        <circle class="panel" cx="102" cy="17" r="3" /><circle class="panel" cx="114" cy="17" r="3" /><path class="panel" d="M140 17h24" />
        <circle class="ring" cx="130" cy="64" r="32" />
        <clipPath id="wa-glass"><circle cx="130" cy="64" r="28" /></clipPath>
        <g clip-path="url(#wa-glass)">
          <g class="drum"><path class="water" d="M96 66q8 -7 17 0t17 0t17 0t17 0v40H96z" /></g>
        </g>
      </svg>
      <div class="pu-modes">
        <button (click)="press(w().start)" [disabled]="v().running">Start</button>
        <button (click)="press(w().pause)" [disabled]="!v().running">Szünet</button>
        <button (click)="press(w().stop)" [disabled]="!v().running && v().status !== 'paused'">Stop</button>
      </div>
      <div class="ph-stats">
        <div><b class="val">{{ v().program }}</b><small class="muted">program</small></div>
        <div><b class="val">{{ v().left }}'</b><small class="muted">hátra</small></div>
      </div>
      @if (v().running) { <div class="wa-bar"><i [style.width.%]="v().pct"></i></div> }
    </section>`,
})
export class WasherWidget {
  readonly ha = inject(HaService);
  readonly w = input.required<W<'washer'>>();
  readonly v = computed(() => {
    const e = this.ha.entities(), w = this.w(), status = e[w.status]?.state ?? 'off';
    const left = Number(e[w.remaining]?.state) || 0, total = Number(e[w.total]?.state) || 0;
    return {
      status, label: LABEL[status] ?? status, running: status === 'running', door: e[w.door]?.state,
      program: e[w.program]?.state ?? '–', left, pct: total ? Math.min(100, Math.max(0, (1 - left / total) * 100)) : 0,
    };
  });
  press(entity_id: string) { this.ha.call('button', 'press', { entity_id }); }
}
