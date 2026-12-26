import { Component, input, signal } from '@angular/core';

// white Prius plug-in in 3/4 view, traced from a photo of the 2012 facelift; tilts towards the pointer
@Component({
  selector: 'app-prius-art',
  host: { class: 'prius', '(pointermove)': 'tilt($event)', '(pointerleave)': "t.set('')", '(pointercancel)': "t.set('')" },
  template: `
    <svg viewBox="12 188 412 206" role="img" [attr.aria-label]="'Fehér Toyota Prius plug-in, ' + plate()" [style.transform]="t()">
      <defs>
        <linearGradient id="pr-side" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" /><stop offset=".45" stop-color="#eceff3" /><stop offset="1" stop-color="#a9b0bb" /></linearGradient>
        <linearGradient id="pr-hood" x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stop-color="#cfd6e0" /><stop offset="1" stop-color="#fff" /></linearGradient>
        <linearGradient id="pr-front" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0" /><stop offset=".3" stop-color="#fff" stop-opacity=".55" /><stop offset="1" stop-color="#fff" stop-opacity=".3" /></linearGradient>
        <linearGradient id="pr-screen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b2530" /><stop offset=".55" stop-color="#4a6275" /><stop offset="1" stop-color="#7f98aa" /></linearGradient>
        <linearGradient id="pr-glass" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#3d4f5e" /><stop offset=".6" stop-color="#141b23" /><stop offset="1" stop-color="#0b0f14" /></linearGradient>
        <linearGradient id="pr-lamp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8fa9c8" /><stop offset=".5" stop-color="#e6eef8" /><stop offset="1" stop-color="#7d8fa5" /></linearGradient>
        <linearGradient id="pr-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fafbfc" /><stop offset="1" stop-color="#9aa1ac" /></linearGradient>
        <radialGradient id="pr-shadow"><stop offset="0" stop-color="#000d" /><stop offset=".6" stop-color="#0008" /><stop offset="1" stop-color="#0000" /></radialGradient>
      </defs>
      <ellipse cx="222" cy="362" rx="200" ry="26" fill="url(#pr-shadow)" />
      <!-- wheel wells and underbody -->
      <path d="M42 296Q45 274 55 274Q68 276 72 324L190 350Q188 294 217 294Q248 296 252 366L320 363L300 352L60 300z" fill="#0b0d10" />
      <!-- body shell -->
      <path d="M42 311Q36 304 35 290Q34 274 39 264L50 239Q54 231 62 227L74 221Q92 210 107 205Q125 201 145 202L235 208Q262 211 283 224L329 249L352 262Q366 270 378 273Q388 276 390 285Q400 300 401 312L402 340L320 362L309 367Q280 370 251 366Q250 330 240 314Q230 295 217 295Q200 296 194 312Q190 322 190 350L188 352L71 325Q70 300 66 290Q61 275 54 275Q46 276 43 292Q41 300 42 311z" fill="url(#pr-side)" />
      <!-- shoulder highlight, lower body shade -->
      <path d="M52 243Q130 252 190 270Q230 282 262 300Q225 284 190 278Q120 260 50 256z" fill="#fff" opacity=".45" />
      <path d="M71 304Q130 326 189 334L189 351L71 325z" fill="#8d95a2" opacity=".35" />
      <!-- bonnet -->
      <path d="M228 251L329 250L352 262Q366 270 378 273Q386 275 389 280Q365 281 340 285L308 285Q292 276 271 274Q250 264 228 251z" fill="url(#pr-hood)" />
      <path d="M229 251Q250 265 271 274M308 285L340 285Q365 281 389 280" fill="none" stroke="#8e97a5" stroke-width=".9" />
      <path d="M262 254Q320 262 352 281M330 252Q362 266 378 280" fill="none" stroke="#fff" stroke-width="1.6" opacity=".7" />
      <!-- windscreen -->
      <path d="M182 212Q215 209 243 211Q264 214 282 226L327 250H229Q221 248 213 240Q199 226 182 212z" fill="url(#pr-screen)" />
      <path d="M214 210L243 211L292 249H262z" fill="#fff" opacity=".1" />
      <path d="M229 249Q250 245 262 249M276 249Q298 246 316 250" fill="none" stroke="#0c1116" stroke-width="1.4" stroke-linecap="round" />
      <path d="M100 207Q125 201 145 202L235 208Q205 208 182 212Q165 204 140 204Q118 204 100 207z" fill="#fff" />
      <!-- side windows -->
      <path d="M76 237V228Q77 223 84 220Q104 210 118 207Q132 205 150 207Q166 209 178 219Q190 229 218 261Q219 265 213 265L190 260L128 246z" fill="url(#pr-glass)" />
      <path d="M98 230Q116 217 133 212L128 233Q114 238 98 230zM146 221Q160 209 172 219L182 229Q162 230 146 221z" fill="#8aa6b5" opacity=".35" />
      <path d="M140 206L131 246" stroke="#2c3743" stroke-width="5" /><path d="M105 211Q93 224 87 239M191 233V260" fill="none" stroke="#3a4552" stroke-width="2" />
      <path d="M76 238L128 247L190 261L213 266" fill="none" stroke="#1a2028" stroke-width="1.2" />
      <!-- door gaps, sill line, handles, badge -->
      <path d="M190 262Q188 285 186 300L182 341Q130 334 78 316M129 248Q120 285 114 328M85 240Q82 262 72 284" fill="none" stroke="#8a93a0" stroke-width=".8" />
      <path d="M75 254.5L82 256.5M121 267L132 269.5" stroke="#59626e" stroke-width="2.6" stroke-linecap="round" /><path d="M75 253.5L82 255.5M121 266L132 268.5" stroke="#fff" stroke-width=".8" stroke-linecap="round" />
      <path d="M189.5 281L200 282V285.5L189.5 284.5z" fill="#aab2be" stroke="#6d7683" stroke-width=".5" />
      <!-- mirror -->
      <path d="M178 257L190 259L186 268H182z" fill="#1a2028" />
      <path d="M156 253Q155 243 166 242L178 241.5Q188 243 187 254Q187 259 178 258L160 256z" fill="#fff" stroke="#a5adb9" stroke-width=".6" /><path d="M156 253L160 256L178 258L176 259.5L159 257z" fill="#59626e" />
      <!-- tail lamp -->
      <path d="M50 240L54 241Q53 253 44 263Q39 266 41 259z" fill="#d9434b" /><path d="M50 244Q48 252 43 260" fill="none" stroke="#ffc9cb" stroke-width="1" />
      <!-- front bumper -->
      <path d="M262 299Q290 301 324 304Q352 312 398 302L401 312L402 340L320 362L309 367Q280 370 251 366Q250 340 243 320Q246 304 262 299z" fill="url(#pr-front)" />
      <path d="M240 304Q252 299 267 296" fill="none" stroke="#a5adb9" stroke-width=".7" />
      <path d="M280 321Q300 327 326 326L330 330Q319 342 316 354L309 364Q296 362 288 353L297 327z" fill="#fff" opacity=".75" />
      <path d="M279 366Q278 340 279 321" fill="none" stroke="#c3cad4" stroke-width="1" />
      <path d="M328 330L354 326V318L393 311L400 318L399.5 337L320 362L309 367Q315 358 318 349Q321 338 328 330z" fill="#0d1014" />
      <path d="M328 330L354 326V333L324 338z" fill="#3a424d" />
      <path d="M326 343L399 325M325 349L399 330" stroke="#39414c" stroke-width="1" />
      <path d="M320 360Q362 351 399 336L402 340Q396 346 370 353Q340 362 320 364z" fill="#eef1f5" />
      <ellipse cx="323.5" cy="347" rx="4" ry="5" fill="#dfe6ef" stroke="#6d7683" stroke-width="1.2" /><circle cx="323" cy="346" r="1.8" fill="#fff" />
      <path d="M282 324L295 325L290 349Q288 353 285 351L283 345z" fill="#3b434e" />
      @for (y of [328, 333, 338, 343, 347]; track y) { <circle cx="287" [attr.cy]="y" r="1.5" fill="#f4f9ff" /> }
      <!-- upper grille, emblem, plate -->
      <path d="M334 301H361L364 307L341 306Q337 305 334 301zM377 301L388 294.5L386 300L378 305z" fill="#0d1014" />
      <ellipse cx="371" cy="299" rx="5.5" ry="7" fill="#27476e" stroke="#dfe6ef" stroke-width="1.2" /><ellipse cx="371" cy="297" rx="4.4" ry="2.3" fill="none" stroke="#dfe6ef" stroke-width=".9" /><ellipse cx="371" cy="299" rx="1.8" ry="5.6" fill="none" stroke="#dfe6ef" stroke-width=".9" />
      <g transform="matrix(.7 -.14 0 .7 358 319)"><rect width="50" height="19" rx="1.5" fill="#fff" stroke="#444" stroke-width=".8" /><rect width="5.5" height="19" rx="1" fill="#1f4fa8" /><text x="28" y="13" text-anchor="middle" textLength="40" lengthAdjust="spacingAndGlyphs" font-size="10" font-weight="700" fill="#111">{{ plate() }}</text></g>
      <!-- headlamp -->
      <path d="M249 275Q264 276 278 280L271 274Q290 275 301 282Q315 292 324 303L318 304Q290 302 275 299Q268 296 262 289Q254 282 249 275z" fill="url(#pr-lamp)" stroke="#55606d" stroke-width="1" />
      <path d="M273 288Q290 284 304 291L314 301Q292 301 276 297z" fill="#4c5866" opacity=".6" />
      <circle cx="284" cy="293" r="4.5" fill="#f8fbff" stroke="#6d7b8b" stroke-width="1" /><circle cx="299" cy="296" r="3.5" fill="#f8fbff" stroke="#6d7b8b" stroke-width=".8" /><path d="M256 279Q280 281 300 286" fill="none" stroke="#fff" stroke-width="1" />
      <!-- wheels, near side -->
      @for (h of wheels; track h.x) {
        <g [attr.transform]="'translate(' + h.x + ' ' + h.y + ') scale(' + h.s + ' 1)'">
          <circle [attr.cx]="h.d" [attr.r]="h.r * 1.4" fill="#0c0f13" /><circle [attr.cx]="h.d" [attr.r]="h.r * 1.33" fill="none" stroke="#2a3038" stroke-width="1" />
          <circle [attr.r]="h.r" fill="#1d2229" stroke="url(#pr-rim)" [attr.stroke-width]="h.r * .1" />
          @for (a of [-8, 64, 136, 208, 280]; track a) { <path [attr.d]="spoke(h.r)" [attr.transform]="'rotate(' + a + ')'" fill="url(#pr-rim)" stroke="#7b838f" stroke-width=".4" /> }
          <circle [attr.r]="h.r * .2" fill="#dfe3e9" stroke="#7b838f" stroke-width=".6" /><circle [attr.r]="h.r * .09" fill="#5d6672" />
        </g>
      }
    </svg>`,
})
export class PriusArt {
  readonly plate = input('');
  readonly t = signal('');
  // d: tyre offset behind the rim (the tyre's depth), before the horizontal squash
  readonly wheels = [{ x: 219, y: 342, r: 27.5, s: .65, d: 3 }, { x: 55.5, y: 311, r: 20, s: .48, d: 3 }];
  spoke(r: number) { return `M${-r * .12} 0L${-r * .2} ${-r * .93}Q0 ${-r} ${r * .2} ${-r * .93}L${r * .12} 0z`; }
  private readonly still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  tilt(e: PointerEvent) {
    if (this.still) return;
    const b = (e.currentTarget as Element).getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5;
    this.t.set(`rotateY(${(x * 28).toFixed(1)}deg) rotateX(${(-y * 14).toFixed(1)}deg)`);
  }
}
