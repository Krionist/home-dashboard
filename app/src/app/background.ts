import { Component, computed, inject } from '@angular/core';
import { W } from './config';
import { ConfigService } from './config.service';
import { HaService } from './ha.service';
import { HolidayClock } from './holiday';
import { HolidayDecor } from './holiday-decor';
import { falling, grass, litter, palette, stars, terrain, tile, tree, TRUNK, tuft } from './landscape';
import { sceneOf, sceneOverride } from './scene';

// a tree on a hillside that follows the real weather: season colours, day/dusk/night sky, clouds, rain, snow, fog, lightning, wind.
// Every moving part is its own <svg> layer animated only by transform/opacity, so noise filters and thousands of leaves are painted once.
@Component({
  selector: 'app-bg',
  imports: [HolidayDecor],
  template: `
    @let s = scene(); @let p = pal();
    <div class="bg" aria-hidden="true" [style.--wind]="s.wind" [style.--sway.deg]="0.25 + s.wind * 1.2" [style.--sway-dur.s]="8 - s.wind * 5">
      <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" [attr.stop-color]="p.sky[0]" /><stop offset=".38" [attr.stop-color]="p.sky[1]" /><stop offset=".68" [attr.stop-color]="p.sky[2]" />
          </linearGradient>
          <radialGradient id="sun"><stop offset="0" stop-color="#fffbea" /><stop offset=".05" stop-color="#fff6da" stop-opacity=".95" /><stop offset=".1" stop-color="#ffedc0" stop-opacity=".45" /><stop offset=".25" stop-color="#ffe6b4" stop-opacity=".2" /><stop offset=".55" stop-color="#ffdf9f" stop-opacity=".06" /><stop offset="1" stop-color="#ffd48a" stop-opacity="0" /></radialGradient>
          <radialGradient id="low-sun"><stop offset="0" stop-color="#fff0c2" /><stop offset=".08" stop-color="#ffc270" stop-opacity=".9" /><stop offset=".35" stop-color="#ff8a4a" stop-opacity=".35" /><stop offset="1" stop-color="#ff6a3d" stop-opacity="0" /></radialGradient>
          <radialGradient id="moonlight"><stop offset="0" stop-color="#cfdcff" stop-opacity=".35" /><stop offset="1" stop-color="#9db4ff" stop-opacity="0" /></radialGradient>
          <filter id="moon-face" color-interpolation-filters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="4" seed="5" /><feColorMatrix values="0 0 0 0 .3  0 0 0 0 .34  0 0 0 0 .42  2.6 0 0 0 -1.05" />
            <feComposite in2="SourceAlpha" operator="in" result="maria" /><feMerge><feMergeNode in="SourceGraphic" /><feMergeNode in="maria" /></feMerge>
          </filter>
        </defs>
        <rect width="1600" height="1000" fill="url(#sky)" />
        @switch (s.time) {
          @case ('night') {
            <g [attr.opacity]="1 - s.clouds">
              @for (q of STARS; track $index) { <circle [class.star]="q.twinkle" [attr.cx]="q.x" [attr.cy]="q.y" [attr.r]="q.s" [attr.opacity]="q.o" fill="#eef3ff" [style.animation-delay.s]="q.delay" /> }
            </g>
            <g [attr.opacity]="1 - s.clouds * .8"><circle cx="1330" cy="170" r="260" fill="url(#moonlight)" /><circle cx="1330" cy="170" r="36" fill="#eceff6" filter="url(#moon-face)" /></g>
          }
          @case ('dusk') { <circle cx="1150" cy="330" r="620" fill="url(#low-sun)" [attr.opacity]="1 - s.clouds * .85" /> }
          @default { <circle cx="1290" cy="150" r="460" fill="url(#sun)" [attr.opacity]="1 - s.clouds * .9" /> }
        }
      </svg>

      @if (s.clouds > .05) {
        <svg class="clouds" viewBox="0 0 2000 1000" preserveAspectRatio="xMidYMin slice">
          <defs>
            <linearGradient id="cloud-fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" /><stop offset=".4" stop-color="#fff" stop-opacity=".9" /><stop offset=".68" stop-color="#fff" stop-opacity="0" /></linearGradient>
            <!-- noise → cover threshold → lit as a height map, so the puffs get bright tops and shaded bellies -->
            <filter id="cloud" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
              <feTurbulence type="fractalNoise" baseFrequency=".0032 .0075" numOctaves="6" seed="12" />
              <feColorMatrix [attr.values]="'0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  4.2 0 0 0 ' + (1.6 * s.clouds - 2.5)" result="shape" />
              <feTurbulence type="fractalNoise" baseFrequency=".0032 .0075" numOctaves="6" seed="12" /><feGaussianBlur stdDeviation="8" />
              <feDiffuseLighting surfaceScale="75" diffuseConstant="1.25" [attr.lighting-color]="p.cloud"><feDistantLight azimuth="290" elevation="58" /></feDiffuseLighting><feGaussianBlur stdDeviation="5" />
              <feComponentTransfer><feFuncR type="linear" slope=".62" [attr.intercept]="p.lift[0]" /><feFuncG type="linear" slope=".62" [attr.intercept]="p.lift[1]" /><feFuncB type="linear" slope=".62" [attr.intercept]="p.lift[2]" /></feComponentTransfer>
              <feComposite in2="shape" operator="in" /><feComposite in2="SourceAlpha" operator="in" />
            </filter>
            <mask id="cloud-mask"><rect width="2000" height="1000" fill="url(#cloud-fade)" /></mask>
          </defs>
          <g mask="url(#cloud-mask)"><rect y="-60" width="2000" height="760" filter="url(#cloud)" /></g>
        </svg>
      }
      @if (s.storm) { <div class="flash"></div> }

      <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
        <defs>
          <filter id="rock" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency=".011 .016" numOctaves="6" seed="3" /><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" />
            <feDiffuseLighting surfaceScale="48" diffuseConstant="1.25" lighting-color="#fff"><feDistantLight azimuth="325" elevation="50" /></feDiffuseLighting>
            <feComponentTransfer><feFuncR type="linear" slope=".5" intercept=".5" /><feFuncG type="linear" slope=".48" intercept=".52" /><feFuncB type="linear" slope=".42" intercept=".58" /></feComponentTransfer>
            <feComposite in2="SourceGraphic" operator="arithmetic" k1="1" />
          </filter>
          <filter id="turf" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency=".008 .03" numOctaves="5" seed="9" /><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3 0 0 0 -1.2" />
            <feComposite in2="SourceAlpha" operator="in" result="patch" /><feComponentTransfer in="patch" result="soft"><feFuncA type="linear" [attr.slope]="s.season === 'winter' ? .1 : .3" /></feComponentTransfer>
            <feMerge><feMergeNode in="SourceGraphic" /><feMergeNode in="soft" /></feMerge>
          </filter>
          <linearGradient id="haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" [attr.stop-color]="p.haze" stop-opacity="0" /><stop offset=".6" [attr.stop-color]="p.haze" stop-opacity=".55" /><stop offset="1" [attr.stop-color]="p.haze" stop-opacity="0" /></linearGradient>
          <linearGradient id="meadow" gradientUnits="userSpaceOnUse" x1="0" y1="720" x2="0" y2="1000"><stop offset="0" [attr.stop-color]="p.ground[2]" /><stop offset=".25" [attr.stop-color]="p.ground[1]" /><stop offset="1" [attr.stop-color]="p.ground[0]" /></linearGradient>
          <radialGradient id="shade"><stop offset="0" stop-color="#000" stop-opacity=".5" /><stop offset="1" stop-color="#000" stop-opacity="0" /></radialGradient>
        </defs>
        @for (d of LAND.mountains; track $index) { <path [attr.d]="d" [attr.fill]="p.mountains[$index]" filter="url(#rock)" /> }
        <rect y="430" width="1600" height="300" fill="url(#haze)" />
        @for (d of LAND.forest; track $index; let hill = $index) {
          @for (row of d; track $index) { <path [attr.d]="row" [attr.fill]="p.forest[$index % 2 ? hill : hill + 3]" /> }
          <rect [attr.y]="640 + $index * 50" width="1600" height="170" fill="url(#haze)" [attr.opacity]="s.fog ? .9 : .4 - $index * .12" />
        }
        <path [attr.d]="LAND.meadow" fill="url(#meadow)" filter="url(#turf)" />
        @for (d of GRASS; track $index) { <path [attr.d]="d" fill="none" [attr.stroke]="p.ground[$index]" stroke-width="1.5" stroke-linecap="round" [attr.opacity]="s.season === 'winter' ? .35 : .8" /> }
        @if (s.season === 'spring' || s.season === 'autumn') {
          @for (q of LITTER; track $index) { <ellipse [attr.cx]="q.x" [attr.cy]="q.y" [attr.rx]="q.s * 1.4" [attr.ry]="q.s * .7" [attr.fill]="p.fall[q.k % p.fall.length]" opacity=".85" /> }
        }
        <ellipse [attr.cx]="TRUNK.x - 50" [attr.cy]="TRUNK.y + 14" rx="300" ry="36" fill="url(#shade)" />
      </svg>

      <svg class="tree" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
        <defs>
          <!-- furrowed noise on a rounded limb, lit from the upper right -->
          <filter id="bark" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency=".16 .022" numOctaves="4" seed="4" result="n" /><feGaussianBlur in="SourceAlpha" stdDeviation="5" />
            <feComposite in2="n" operator="arithmetic" k2=".6" k3=".4" /><feDiffuseLighting surfaceScale="16" diffuseConstant="1.45" lighting-color="#fff"><feDistantLight azimuth="325" elevation="42" /></feDiffuseLighting>
            <feComponentTransfer><feFuncR type="linear" slope=".68" intercept=".32" /><feFuncG type="linear" slope=".68" intercept=".32" /><feFuncB type="linear" slope=".64" intercept=".36" /></feComponentTransfer>
            <feComposite in2="SourceGraphic" operator="arithmetic" k1="1" />
          </filter>
        </defs>
        @if (p.leaves.length) { <path [attr.d]="TREE.leaves[0]" [attr.fill]="p.leaves[0]" /> }
        <path [attr.d]="TREE.limbs" [attr.fill]="p.bark" filter="url(#bark)" />
        @if (s.season === 'winter') { <path [attr.d]="TREE.snow" fill="none" [attr.stroke]="p.snow" stroke-width="2.2" stroke-linecap="round" opacity=".9" /> }
        @for (c of p.leaves.slice(1); track $index) { <path [attr.d]="TREE.leaves[$index + 1]" [attr.fill]="c" /> }
        <path [attr.d]="TUFT" fill="none" [attr.stroke]="p.ground[1]" stroke-width="1.6" stroke-linecap="round" [attr.opacity]="s.season === 'winter' ? .4 : 1" />
      </svg>

      @if (clock.holiday(); as h) { <app-holiday-decor [kind]="h" [day]="s.time === 'day'" [ends]="TREE.ends" /> }

      <svg class="mist" viewBox="0 0 2000 1000" preserveAspectRatio="xMidYMid slice" [style.opacity]="s.fog ? 1 : .22">
        <defs>
          <linearGradient id="mist-fade" x1="0" y1="0" x2="0" y2="1"><stop offset=".3" stop-color="#fff" stop-opacity="0" /><stop offset=".65" stop-color="#fff" /><stop offset="1" stop-color="#fff" stop-opacity=".4" /></linearGradient>
          <filter id="vapour" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency=".002 .007" numOctaves="4" seed="21" /><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  2.6 0 0 0 -.75" result="n" />
            <feComposite in="SourceGraphic" in2="n" operator="in" />
          </filter>
          <mask id="mist-mask"><rect width="2000" height="1000" fill="url(#mist-fade)" /></mask>
        </defs>
        <g mask="url(#mist-mask)"><rect width="2000" height="1000" [attr.fill]="p.haze" filter="url(#vapour)" /></g>
      </svg>

      @if (p.falling) {
        <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
          @for (l of FALLING.slice(0, p.falling + (s.wind > .5 ? 6 : 0)); track $index) {
            <path class="leaf" d="M0-7C5-5 7 1 0 8-7 1-5-5 0-7Z" [attr.fill]="p.fall[l.k % p.fall.length]" [style.--x.px]="l.x" [style.--dx.px]="l.dx" [style.--rot.deg]="l.rot" [style.--s]="l.s"
              [style.animation-duration.s]="l.dur" [style.animation-delay.s]="l.delay" />
          }
        </svg>
      }

      <!-- rain and snow: a far and a near sheet of one repeating tile, sliding by exactly one tile -->
      @if (s.rain) {
        <div class="slant">
          @for (n of [0, 1]; track n) {
            <svg class="sheet" [style.--t.px]="400" [style.animation-duration.s]="n ? .42 : .7" [style.opacity]="(n ? .5 : .32) * (.5 + s.rain / 120)">
              <defs>
                <linearGradient id="streak" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dbe8f5" stop-opacity="0" /><stop offset="1" stop-color="#dbe8f5" /></linearGradient>
                <pattern [attr.id]="'rain' + n" width="400" height="400" patternUnits="userSpaceOnUse">
                  @for (q of RAIN[n].slice(0, n ? s.rain / 3 : s.rain); track $index) { <rect [attr.x]="q.x" [attr.y]="q.y" [attr.width]="n ? 1.6 : 1" [attr.height]="(n ? 34 : 18) * q.s" fill="url(#streak)" /> }
                </pattern>
              </defs>
              <rect width="100%" height="100%" [attr.fill]="'url(#rain' + n + ')'" />
            </svg>
          }
        </div>
      }
      @if (s.snow) {
        <div class="slant">
          @for (n of [0, 1, 2]; track n) {
            <svg class="sheet flakes" [style.--t.px]="500" [style.animation-duration]="[22, 13, 8][n] + 's, ' + [9, 7, 5][n] + 's'" [style.opacity]="[.55, .75, .8][n]">
              <defs>
                <radialGradient id="flake"><stop offset=".25" stop-color="#fff" /><stop offset="1" stop-color="#fff" stop-opacity="0" /></radialGradient>
                <pattern [attr.id]="'snow' + n" width="500" height="500" patternUnits="userSpaceOnUse">
                  @for (q of SNOW[n].slice(0, s.snow / [1, 2, 6][n]); track $index) { <circle [attr.cx]="q.x" [attr.cy]="q.y" [attr.r]="q.s * [1.5, 2.8, 5.5][n]" fill="url(#flake)" /> }
                </pattern>
              </defs>
              <rect width="100%" height="100%" [attr.fill]="'url(#snow' + n + ')'" />
            </svg>
          }
        </div>
      }

      <!-- keep the dashboard readable on top -->
      <div class="dim" [style.background]="'linear-gradient(rgb(11 12 14 / ' + p.dim[0] + '), rgb(11 12 14 / ' + p.dim[1] + '))'"></div>
    </div>`,
})
export class Background {
  private readonly ha = inject(HaService);
  private readonly cfg = inject(ConfigService);
  readonly clock = inject(HolidayClock);
  readonly LAND = terrain();
  readonly GRASS = grass();
  readonly TUFT = tuft();
  readonly LITTER = litter();
  readonly TREE = tree();
  readonly TRUNK = TRUNK;
  readonly FALLING = falling();
  readonly STARS = stars();
  readonly RAIN = [tile(41, 60, 400), tile(43, 20, 400)];
  readonly SNOW = [tile(53, 50, 500), tile(57, 25, 500), tile(61, 9, 500)];
  // the weather entity the clock widget already uses
  private readonly weatherId = computed(() =>
    this.cfg.config()?.pages.flatMap(p => p.columns.flatMap(c => c.widgets)).find((w): w is W<'clock-weather'> => w.type === 'clock-weather')?.entity);
  // compared by value: HA pushes entities constantly, the landscape repaints only when the weather changes
  readonly scene = computed(() => {
    const e = this.ha.entities(), w = e[this.weatherId() ?? ''], sun = e['sun.sun'];
    return sceneOverride(location.search, sceneOf(w?.state, sun?.state, sun?.attributes['elevation'], w?.attributes['wind_speed'], this.clock.now()));
  }, { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) });
  readonly pal = computed(() => palette(this.scene()));
}
