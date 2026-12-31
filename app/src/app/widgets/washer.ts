import { Component, computed, inject, input } from '@angular/core';
import { W } from '../config';
import { HaService } from '../ha.service';

// error_f01 → "F01 hiba"; the rest are named faults
const ERR: Record<string, string> = { detergent_drawer_open: 'Mosószerfiók nyitva', unbalance_alarm: 'Kiegyensúlyozatlan dob' };
const errText = (s?: string) => !s || ['none', 'unavailable', 'unknown'].includes(s) ? '' : ERR[s] ?? (s.startsWith('fan_fault') ? 'Ventilátorhiba' : s.replace(/^error_(f\d+)$/, (_, f) => f.toUpperCase() + ' hiba'));

const LABEL: Record<string, string> = { unavailable: 'Nem elérhető', unknown: 'Ismeretlen', running: 'Mos', paused: 'Szünet', alarm: 'Hiba', standby: 'Készenlét', off: 'Ki' };

// ConnectLife front-loaders (type 025) report bare codes; names from the mappings of github.com/oyvindwe/connectlife-ha
const PROGRAM: Record<string, string> = {
  1: 'Pamut szárítás', 2: 'Műszál szárítás', 4: 'Frissítés', 5: 'Allergia', 6: 'Dobtisztítás', 7: 'Pamut', 8: 'Műszál', 9: 'Eco 40-60', 10: 'Gyapjú', 11: "Gyors 15'", 12: 'Vegyes', 14: 'Centrifuga',
  15: 'Allergia', 16: 'Babaruha', 18: 'Sportruha', 19: 'Pehely', 20: 'Öblítés + centrifuga', 21: 'Kímélő', 22: 'Mosás + szárítás', 24: 'Ing', 41: "Power 49'", 42: 'Auto', 44: 'Ágynemű', 45: 'Farmer', 52: "Power 30'", 56: 'Állatszőr', 57: "Teli dob 49'",
};
const DRY: Record<string, string> = { 1: 'vasalószáraz', 2: 'szekrényszáraz', 3: 'extra száraz' }; // larger numbers are minutes
const PHASE: Record<number, string> = { 1: 'Mérés', 2: 'Előmosás', 3: 'Mosás', 4: 'Öblítés', 7: 'Centrifuga', 8: 'Szárítás', 10: 'Kész', 11: 'Késleltetve' };
const known = (s?: string) => s && !['unavailable', 'unknown'].includes(s) ? s : '';
export const programName = (s?: string) => known(s) && (PROGRAM[s!] ?? (/^\d+$/.test(s!) ? s + '. program' : s!));
export const tempText = (s?: string) => known(s) && (s === 'cold' ? 'hideg' : /^\d+$/.test(s!) ? s + ' °C' : s!);
export const spinText = (s?: string) => known(s) && (/^\d+$/.test(s!) ? (s === '0' ? 'nincs' : s + ' /perc') : s!);
export const dryText = (s?: string) => known(s) && s !== '0' ? DRY[s!] ?? s + ' perc' : '';
export const duration = (min: number) => min < 60 ? `${min} perc` : `${Math.floor(min / 60)} ó ${min % 60} p`;
// the steps of this cycle, drying only when it is part of it
export const steps = (phase: number, dry: boolean) => [1, 3, 4, 7, ...(dry || phase === 8 ? [8] : [])].map(id => ({ name: PHASE[id], done: phase !== 11 && phase > id && !(id === 1 && phase === 2), now: phase === id || (id === 3 && phase === 2) }));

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
        <span class="muted">{{ v().door === 'open' ? 'Ajtó nyitva' : v().door === 'closed' ? 'Ajtó zárva' : '' }}</span>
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
        <button (click)="press(w().start)" [disabled]="v().running || !v().online">Start</button>
        <button (click)="press(w().pause)" [disabled]="!v().running">Szünet</button>
        <button (click)="press(w().stop)" [disabled]="!v().running && v().status !== 'paused'">Stop</button>
      </div>
      @if (v().active && v().phase) {
        <ol class="wa-steps">@for (p of v().steps; track p.name) { <li [class.done]="p.done" [class.now]="p.now" [attr.aria-current]="p.now ? 'step' : null">{{ p.name }}</li> }</ol>
      }
      @if (v().active) { <div class="wa-bar"><i [style.width.%]="v().pct"></i></div> }
      @if (v().program) {
        <div class="ph-stats">
          <div><b class="val">{{ v().program }}</b><small class="muted">program</small></div>
          @if (v().left) { <div><b class="val">{{ v().leftText }}</b><small class="muted">{{ v().ends ? 'hátra · kész ' + v().ends : v().active ? 'hátra' : 'időtartam' }}</small></div> }
        </div>
        <div class="ph-stats wa-use">
          @if (v().temp) { <div><b class="val">{{ v().temp }}</b><small class="muted">hőfok</small></div> }
          @if (v().spin) { <div><b class="val">{{ v().spin }}</b><small class="muted">centrifuga</small></div> }
          @if (v().dry) { <div><b class="val">{{ v().dry }}</b><small class="muted">szárítás</small></div> }
        </div>
      }
      @if (v().cycle || v().today) {
        <div class="ph-stats wa-use">
          @if (v().cycle) { <div [attr.title]="v().estimate"><b class="val">{{ v().cycle }}</b><small class="muted">ciklus</small></div> }
          <div><b class="val">{{ v().today }}</b><small class="muted">ma</small></div>
        </div>
      }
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
    const phase = num(w.phase) ?? 0, running = status === 'running', active = running || status === 'paused';
    // the integration names them alike, so they need no config
    const base = w.status.replace(/^sensor\./, '').replace(/_machine_status$/, ''), dry = dryText(e[w.dry ?? `sensor.${base}_dry_time`]?.state);
    const est = num(w.estimate);
    return {
      error: errText(e[w.error ?? '']?.state),
      warns: [e[w.detergent ?? '']?.state === 'on' && 'Mosószer kevés', e[w.softener ?? '']?.state === 'on' && 'Öblítő kevés'].filter(Boolean) as string[],
      phase, active, online: !!known(status), steps: steps(phase, !!dry), temp: tempText(e[w.temperature ?? `select.${base}_temperature`]?.state), spin: spinText(e[w.spin ?? `select.${base}_spin_speed`]?.state), dry,
      leftText: duration(left), ends: running && left ? new Date(Date.now() + left * 60000).toLocaleTimeString('hu', { hour: '2-digit', minute: '2-digit' }) : '',
      cycle: use(w.energy, w.water), today: use(w.dailyEnergy, w.dailyWater), estimate: est != null ? `becsült energiaigény: ${est}%` : null,
      status, label: active && PHASE[phase] ? (running ? PHASE[phase] : `Szünet · ${PHASE[phase]}`) : LABEL[status] ?? status, running, door: e[w.door]?.state,
      program: programName(e[w.program]?.state), left, pct: total ? Math.min(100, Math.max(0, (1 - left / total) * 100)) : 0,
    };
  });
  press(entity_id: string) { this.ha.call('button', 'press', { entity_id }); }
}
