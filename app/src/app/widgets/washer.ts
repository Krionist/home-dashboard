import { Component, computed, inject, input } from '@angular/core';
import { W } from '../config';
import { HaService } from '../ha.service';

// error_f01 → "F01 hiba"; the rest are named faults
const ERR: Record<string, string> = { detergent_drawer_open: 'Mosószerfiók nyitva', unbalance_alarm: 'Kiegyensúlyozatlan dob' };
const errText = (s?: string) => !s || ['none', 'unavailable', 'unknown'].includes(s) ? '' : ERR[s] ?? (s.startsWith('fan_fault') ? 'Ventilátorhiba' : s.replace(/^error_(f\d+)$/, (_, f) => f.toUpperCase() + ' hiba'));

const LABEL: Record<string, string> = { unavailable: 'Nem elérhető', unknown: 'Ismeretlen', running: 'Mos', paused: 'Szünet', alarm: 'Hiba', standby: 'Készenlét', off: 'Ki' };

// front-loader: the drum spins and the water sloshes while running; start/pause/stop are HA buttons
@Component({
  selector: 'app-washer',
  template: `
    <section class="card">
      <h2>{{ w().title }}</h2>
      @if (v().error) { <div class="wa-alert bad">{{ v().error }}</div> }
      @for (m of v().warns; track m) { <div class="wa-alert warn">{{ m }}</div> }
      <div class="ph-head">
        <span><i class="flag" [class.on]="v().running" [class.warn]="v().status === 'paused'" [class.bad-flag]="v().status === 'alarm'"></i> {{ v().label }}</span>
        <span class="muted">{{ v().running && v().phase ? 'fázis ' + v().phase + ' · ' : '' }}{{ v().door === 'open' ? 'Ajtó nyitva' : v().door === 'closed' ? 'Ajtó zárva' : '' }}</span>
      </div>
      <svg class="wa-scene" [class.run]="v().running" [class.off]="v().status === 'off' || v().status === 'unavailable'" viewBox="0 0 260 110">
        <rect class="foot" x="92" y="104" width="14" height="4" rx="1.5" /><rect class="foot" x="154" y="104" width="14" height="4" rx="1.5" />
        <rect class="body" x="80" y="3" width="100" height="102" rx="9" />
        <path class="sep" d="M80 27h100" />
        <circle class="knob" cx="98" cy="15" r="7" /><path class="tick" d="M98 15l3.5 -3.5" />
        <rect class="disp" x="114" y="9" width="30" height="12" rx="3" /><path class="seg7" d="M119 15h5M128 15h2M134 15h5" />
        <circle class="led" cx="158" cy="12" r="2" /><circle class="led l2" cx="166" cy="12" r="2" />
        <path class="hinge" d="M84 58v6M84 70v6" />
        <circle class="door" cx="130" cy="67" r="31" />
        <clipPath id="wa-glass"><circle cx="130" cy="67" r="25" /></clipPath>
        <circle class="glass" cx="130" cy="67" r="25" />
        <g clip-path="url(#wa-glass)">
          <g class="wave"><path class="water" d="M60 72q10 -6 20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0v40H60z" /></g>
          <g class="spin">
            <path class="vane" d="M130 67v-24M130 67l20.8 12M130 67l-20.8 12" />
            <circle class="cloth" cx="130" cy="47" r="3.5" /><circle class="cloth" cx="147.3" cy="77" r="3.5" /><circle class="cloth" cx="112.7" cy="77" r="3.5" />
          </g>
        </g>
        <path class="shine" d="M112 55q5 -9 15 -11" />
        <path class="handle" d="M163 56v22" />
      </svg>
      <div class="pu-modes">
        <button (click)="press(w().start)" [disabled]="v().running">Start</button>
        <button (click)="press(w().pause)" [disabled]="!v().running">Szünet</button>
        <button (click)="press(w().stop)" [disabled]="!v().running && v().status !== 'paused'">Stop</button>
      </div>
      <div class="ph-stats">
        <div><b class="val">{{ v().program }}</b><small class="muted">program</small></div>
        <div><b class="val">{{ v().left ? v().left + "'" : '–' }}</b><small class="muted">hátra</small></div>
      </div>
      @if (v().cycle || v().today) {
        <div class="ph-stats wa-use">
          <div [attr.title]="v().estimate"><b class="val">{{ v().cycle }}</b><small class="muted">ciklus</small></div>
          <div><b class="val">{{ v().today }}</b><small class="muted">ma</small></div>
        </div>
      }
      @if (v().running) { <div class="wa-bar"><i [style.width.%]="v().pct"></i></div> }
    </section>`,
})
export class WasherWidget {
  readonly ha = inject(HaService);
  readonly w = input.required<W<'washer'>>();
  readonly v = computed(() => {
    const e = this.ha.entities(), w = this.w(), status = e[w.status]?.state ?? 'off';
    const left = Number(e[w.remaining]?.state) || 0, total = Number(e[w.total]?.state) || 0;
    const num = (id?: string) => { const n = id ? parseFloat(e[id]?.state ?? '') : NaN; return isNaN(n) ? null : n; };
    const use = (kwh?: string, l?: string) => [num(kwh) != null ? num(kwh)!.toFixed(2) + ' kWh' : '', num(l) != null ? num(l)!.toFixed(0) + ' L' : ''].filter(Boolean).join(' · ');
    const phase = num(w.phase);
    const est = num(w.estimate);
    return {
      error: errText(e[w.error ?? '']?.state),
      warns: [e[w.detergent ?? '']?.state === 'on' && 'Mosószer kevés', e[w.softener ?? '']?.state === 'on' && 'Öblítő kevés'].filter(Boolean) as string[],
      phase: phase || 0, cycle: use(w.energy, w.water), today: use(w.dailyEnergy, w.dailyWater), estimate: est != null ? `becsült energiaigény: ${est}%` : null,
      status, label: LABEL[status] ?? status, running: status === 'running', door: e[w.door]?.state,
      program: ['unavailable', 'unknown'].includes(e[w.program]?.state ?? 'unavailable') ? '–' : e[w.program].state, left, pct: total ? Math.min(100, Math.max(0, (1 - left / total) * 100)) : 0,
    };
  });
  press(entity_id: string) { this.ha.call('button', 'press', { entity_id }); }
}
