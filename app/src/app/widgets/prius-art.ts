import { Component, input, signal } from '@angular/core';

// white Prius plug-in in 3/4 view; tilts towards the pointer
@Component({
  selector: 'app-prius-art',
  host: { class: 'prius', '(pointermove)': 'tilt($event)', '(pointerleave)': "t.set('')", '(pointercancel)': "t.set('')" },
  template: `
    <svg viewBox="0 0 520 230" role="img" [attr.aria-label]="'Fehér Toyota Prius plug-in, ' + plate()" [style.transform]="t()">
      <defs>
        <linearGradient id="pr-side" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" /><stop offset=".5" stop-color="#e6e9ee" /><stop offset="1" stop-color="#9ba3ae" /></linearGradient>
        <linearGradient id="pr-top" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#dfe3e9" /><stop offset="1" stop-color="#fff" /></linearGradient>
        <linearGradient id="pr-front" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3f5f8" /><stop offset="1" stop-color="#aab1bc" /></linearGradient>
        <linearGradient id="pr-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#55657a" /><stop offset=".5" stop-color="#1c2530" /><stop offset="1" stop-color="#0d1218" /></linearGradient>
        <linearGradient id="pr-lamp" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#cfe6ff" /><stop offset="1" stop-color="#6d8096" /></linearGradient>
        <radialGradient id="pr-shadow"><stop offset="0" stop-color="#000c" /><stop offset="1" stop-color="#0000" /></radialGradient>
      </defs>
      <ellipse cx="265" cy="200" rx="240" ry="20" fill="url(#pr-shadow)" />
      <!-- far front wheel, underbody -->
      <ellipse cx="66" cy="181" rx="11" ry="18" fill="#0c0e11" />
      <path d="M60 170L150 188L440 178L462 150L200 140z" fill="#14171b" />
      <!-- side -->
      <path d="M142 124Q180 100 236 92L308 39Q372 34 424 56L464 78Q474 100 472 142Q470 160 454 166L444 167Q442 134 415 134Q388 135 387 173L226 186Q226 143 194 143Q162 143 161 189L146 188Q134 160 142 124z" fill="url(#pr-side)" />
      <!-- roof + bonnet -->
      <path d="M252 36Q330 20 398 42Q440 56 464 78L424 58Q372 38 306 43z" fill="url(#pr-top)" />
      <path d="M50 120Q92 88 170 82L236 93Q176 102 142 128Q92 132 50 120z" fill="url(#pr-top)" />
      <path d="M78 116Q118 94 184 87M126 124Q158 103 214 93" fill="none" stroke="#b5bcc7" stroke-width="1.2" />
      <!-- glass -->
      <path d="M172 82Q206 54 252 36L306 42Q264 66 236 92Q204 84 172 82z" fill="url(#pr-glass)" />
      <path d="M188 80Q216 56 252 41L270 43Q230 60 206 82z" fill="#fff" opacity=".13" />
      <path d="M248 92Q276 64 312 47Q368 42 416 60L446 79Q350 84 248 92z" fill="url(#pr-glass)" />
      <path d="M340 45L334 87M404 55L412 81M272 72L276 90" stroke="#dfe3e9" stroke-width="3.5" fill="none" />
      <!-- doors, sill, handles -->
      <path d="M262 93Q252 130 262 181M334 88Q342 130 336 176M412 82Q410 106 396 134" fill="none" stroke="#9aa2ae" stroke-width="1.2" />
      <path d="M238 122Q340 108 466 104" fill="none" stroke="#fff" stroke-width="2" /><path d="M238 125Q340 111 466 107" fill="none" stroke="#b3bac5" stroke-width="1.5" />
      <path d="M230 178L386 166L387 173L228 186z" fill="#6d7580" />
      <path d="M312 105l16 -1.5M386 99l15 -1.5" stroke="#8d95a1" stroke-width="3.5" stroke-linecap="round" />
      <!-- charge port on the rear wing, tail lamp -->
      <circle cx="437" cy="95" r="6.5" fill="none" stroke="#9aa2ae" stroke-width="1.2" />
      <path d="M452 80L465 84Q472 102 470 122L461 118Q463 98 452 80z" fill="#d8303a" />
      <!-- mirror -->
      <path d="M236 90Q238 78 252 79Q262 81 260 92Q248 98 236 90z" fill="#f7f8fa" stroke="#b5bcc7" />
      <!-- front -->
      <path d="M50 120Q92 132 142 126Q136 160 146 188Q98 188 58 176Q40 168 41 146Q42 130 50 120z" fill="url(#pr-front)" />
      <path d="M66 126Q92 133 118 131L114 137Q90 138 69 132z" fill="#20252c" />
      <path d="M56 154Q90 164 128 162L122 180Q90 180 62 171z" fill="#171b20" />
      <path d="M59 160Q92 169 126 167M61 166Q92 174 124 172" fill="none" stroke="#3b424c" stroke-width="1.2" />
      <ellipse cx="91" cy="129" rx="8" ry="5" fill="#dfe8f5" stroke="#4a86d8" stroke-width="1.5" /><path d="M85 128h12M91 128v5" stroke="#4a86d8" stroke-width="1.2" />
      <path d="M50 121Q58 114 74 111Q70 124 60 129Q50 131 46 134Q46 126 50 121z" fill="url(#pr-lamp)" stroke="#8d95a1" />
      <path d="M124 134Q136 117 178 103Q184 112 166 124Q150 136 128 142z" fill="url(#pr-lamp)" stroke="#8d95a1" />
      <circle cx="144" cy="126" r="5.5" fill="#f7fbff" /><circle cx="56" cy="122" r="3.5" fill="#f7fbff" />
      <circle cx="138" cy="168" r="4" fill="#dfe8f5" stroke="#6d7580" />
      <g transform="translate(66 142) skewY(8)"><rect width="50" height="12" rx="1.5" fill="#fff" stroke="#555" stroke-width=".8" /><rect width="5" height="12" rx="1" fill="#1f4fa8" /><text x="28" y="9" text-anchor="middle" textLength="40" lengthAdjust="spacingAndGlyphs" font-size="8" font-weight="700" fill="#111">{{ plate() }}</text></g>
      <!-- near wheels -->
      @for (h of wheels; track h.x) {
        <g [attr.transform]="'translate(' + h.x + ' ' + h.y + ') scale(' + h.s + ' 1)'">
          <circle [attr.r]="h.r" fill="#0c0e11" /><circle [attr.r]="h.r * .72" fill="#c9ced6" /><circle [attr.r]="h.r * .62" fill="#4b525c" />
          @for (a of [0, 72, 144, 216, 288]; track a) { <path [attr.d]="'M-3 0L-5 ' + -h.r * .66 + 'H5L3 0z'" [attr.transform]="'rotate(' + a + ')'" fill="#dfe3e9" /> }
          <circle r="5" fill="#aab1bc" />
        </g>
      }
    </svg>`,
})
export class PriusArt {
  readonly plate = input('');
  readonly t = signal('');
  readonly wheels = [{ x: 194, y: 178, r: 30, s: .86 }, { x: 415, y: 165, r: 27, s: .8 }];
  private readonly still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  tilt(e: PointerEvent) {
    if (this.still) return;
    const b = (e.currentTarget as Element).getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5;
    this.t.set(`rotateY(${(x * 28).toFixed(1)}deg) rotateX(${(-y * 14).toFixed(1)}deg)`);
  }
}
