import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';

export type Holiday = 'newyear' | 'valentine' | 'national' | 'easter' | 'mayday' | 'august20' | 'halloween' | 'allsaints' | 'christmas';

// Gregorian Easter Sunday (Meeus/Jones/Butcher)
export function easter(y: number): Date {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const h = (19 * a + b - (b >> 2) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * (c >> 2) - h - (c % 4)) % 7;
  const n = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
  return new Date(y, Math.floor(n / 31) - 1, (n % 31) + 1);
}

export function holidayOf(d: Date): Holiday | null {
  const md = (d.getMonth() + 1) * 100 + d.getDate();
  if (md === 1231 || md === 101) return 'newyear';
  if (md >= 1220) return 'christmas';
  if (md === 214) return 'valentine';
  if (md === 315 || md === 1023) return 'national';
  if (md === 501) return 'mayday';
  if (md === 820) return 'august20';
  if (md === 1030 || md === 1031) return 'halloween';
  if (md === 1101 || md === 1102) return 'allsaints';
  const e = easter(d.getFullYear()); // Good Friday .. Easter Monday
  const off = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - e.getTime()) / 86_400_000);
  return off >= -2 && off <= 1 ? 'easter' : null;
}

export const NEAR = 7200;
// New Year's Eve: a pill all day, a big banner in the last two hours, the last minute full screen, then five minutes of greeting
export type Party = { phase: 'wait'; left: number } | { phase: 'near'; left: number; year: number } | { phase: 'final'; left: number } | { phase: 'happy'; year: number };
export function partyOf(d: Date): Party | null {
  if (d.getMonth() === 11 && d.getDate() === 31) {
    const left = Math.ceil((new Date(d.getFullYear() + 1, 0, 1).getTime() - d.getTime()) / 1000);
    if (left <= NEAR && left > 60) return { phase: 'near', left, year: d.getFullYear() + 1 };
    return { phase: left > 60 ? 'wait' : 'final', left };
  }
  return d.getMonth() === 0 && d.getDate() === 1 && d.getHours() === 0 && d.getMinutes() < 5 ? { phase: 'happy', year: d.getFullYear() } : null;
}

// the tablet's black night clock waits until 0:30 on New Year's Eve
export const staysUp = (d: Date) => (d.getMonth() === 11 && d.getDate() === 31 && d.getHours() >= 18) || (d.getMonth() === 0 && d.getDate() === 1 && d.getHours() === 0 && d.getMinutes() < 30);

export const hms = (s: number) => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':');

// ?now=2026-12-31T23:59:30 starts the clock there, to preview a holiday
export function offsetOf(search: string, real = Date.now()): number {
  const t = Date.parse(new URLSearchParams(search).get('now') ?? '');
  return Number.isNaN(t) ? 0 : t - real;
}

@Injectable({ providedIn: 'root' })
export class HolidayClock {
  private readonly offset = offsetOf(location.search);
  readonly now = signal(new Date(Date.now() + this.offset));
  readonly holiday = computed(() => holidayOf(this.now()));

  constructor() {
    let id: ReturnType<typeof setTimeout>;
    // re-armed at every full second, so the countdown never skips one
    const arm = () => { id = setTimeout(() => { this.now.set(new Date(Date.now() + this.offset)); arm(); }, 1000 - ((Date.now() + this.offset) % 1000)); };
    arm();
    inject(DestroyRef).onDestroy(() => clearTimeout(id));
  }
}
