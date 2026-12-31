import { dayKey } from './calendar';
import { dueOf, fromInput, Task } from './vikunja';

// one event of the CalDAV sidecar (/caldav/events); all-day ends are exclusive
export interface DavEvent {
  cal: string; name: string; etag: string; title: string; allDay: boolean; start: string; end: string;
  recurring: boolean; location: string; description: string;
}
export interface DavCalendar { id: string; name: string; color: string; writable: boolean }

// anything on the board; start/end are local ms, all-day ones run from midnight to midnight (exclusive)
export interface Ev {
  key: string; title: string; allDay: boolean; start: number; end: number; color: string; source: string;
  move: boolean; resize: boolean; dav?: DavEvent; task?: Task; location?: string; description?: string;
}

// a calendar's own colour, lightened when it would vanish on the dark cards
export function readable(hex: string): string {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  return c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 < 90 ? '#' + c.map(v => Math.round(v + (255 - v) * 0.45).toString(16).padStart(2, '0')).join('') : hex;
}

export const midnight = (day: string) => new Date(`${day}T00:00`).getTime();
export function addDays(ms: number, n: number): number { // calendar days, so a clock change does not shift the time
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes()).getTime();
}
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
export const at = (day: string, min: number) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d, 0, min).getTime(); };
export const minuteOf = (ms: number) => { const d = new Date(ms); return d.getHours() * 60 + d.getMinutes(); };

export function fromDav(e: DavEvent, c: { name: string; writable: boolean }, color: string): Ev {
  const start = e.allDay ? midnight(e.start) : Date.parse(e.start), free = c.writable && !e.recurring;
  return {
    key: `${e.cal}${e.name}@${e.start}`, title: e.title || '(névtelen)', allDay: e.allDay, start, end: e.allDay ? midnight(e.end) : Date.parse(e.end),
    color, source: c.name, move: free, resize: free, dav: e, location: e.location, description: e.description,
  };
}

export function fromTask(t: Task, color: string): Ev | null {
  const due = dueOf(t.due_date);
  if (!due) return null;
  const allDay = due.length === 10, start = allDay ? midnight(due) : Date.parse(due);
  return { key: `task-${t.id}`, title: t.title, allDay, start, end: allDay ? addDays(start, 1) : start + 30 * 60_000, color, source: 'Vikunja', move: true, resize: false, task: t };
}

// what the sidecar gets for new times; ISO for timed events, plain dates for all-day ones
export const davTimes = (e: Pick<Ev, 'allDay' | 'start' | 'end'>) => e.allDay
  ? { allDay: true, start: dayKey(new Date(e.start)), end: dayKey(new Date(e.end)) }
  : { allDay: false, start: new Date(e.start).toISOString(), end: new Date(e.end).toISOString() };
export const taskDue = (e: Ev) => (e.allDay ? fromInput(dayKey(new Date(e.start))) : new Date(e.start).toISOString());

// moved by whole days, and in the week view to another minute of the day; the length stays
export function moveEv(e: Ev, days: number, minute?: number): Ev {
  let start = addDays(e.start, days);
  if (minute !== undefined && !e.allDay) start = at(dayKey(new Date(start)), minute);
  return { ...e, start, end: e.allDay ? addDays(e.end, days) : start + (e.end - e.start) };
}

export const MIN_LEN = 15;
export const resizeEv = (e: Ev, end: number): Ev => ({ ...e, end: Math.max(end, e.start + MIN_LEN * 60_000) });

// last day an event touches; one ending at midnight does not reach into the next day
const lastDay = (e: Ev) => dayKey(new Date(Math.max(e.start, e.end - 1)));
export const isBar = (e: Ev) => e.allDay || dayKey(new Date(e.start)) !== lastDay(e);

export interface Bar { ev: Ev; col: number; span: number; lane: number; before: boolean; after: boolean }

// events of consecutive days as horizontal bars; each takes the first free lane
export function bars(days: string[], evs: Ev[]): Bar[] {
  const busy: boolean[][] = [], last = days.length - 1;
  return evs.map(ev => ({ ev, a: dayKey(new Date(ev.start)), b: lastDay(ev) }))
    .filter(x => x.b >= days[0] && x.a <= days[last])
    .sort((x, y) => Number(isBar(y.ev)) - Number(isBar(x.ev)) || x.a.localeCompare(y.a) || y.b.localeCompare(x.b) || x.ev.start - y.ev.start || x.ev.key.localeCompare(y.ev.key))
    .map(({ ev, a, b }) => {
      const col = Math.max(0, days.indexOf(a)), to = b > days[last] ? last : days.indexOf(b), cols = Array.from({ length: to - col + 1 }, (_, i) => col + i);
      let lane = 0;
      while (cols.some(c => busy[lane]?.[c])) lane++;
      busy[lane] ??= [];
      for (const c of cols) busy[lane][c] = true;
      return { ev, col, span: cols.length, lane, before: a < days[0], after: b > days[last] };
    });
}

export interface Block { ev: Ev; top: number; height: number; col: number; cols: number } // minutes; col of cols side by side

// timed events of one day; overlapping ones share the width
export function blocks(day: string, evs: Ev[]): Block[] {
  const out: Block[] = [];
  let group: Block[] = [], until = -1;
  const close = () => { const cols = Math.max(0, ...group.map(b => b.col)) + 1; for (const b of group) b.cols = cols; out.push(...group); group = []; };
  for (const ev of evs.filter(e => !isBar(e) && dayKey(new Date(e.start)) === day).sort((a, b) => a.start - b.start || b.end - a.end || a.key.localeCompare(b.key))) {
    const top = minuteOf(ev.start), height = Math.max(25, (ev.end - ev.start) / 60_000); // short ones stay tappable
    if (top >= until) { close(); until = -1; }
    const taken = new Set(group.filter(b => b.top + b.height > top).map(b => b.col));
    let col = 0;
    while (taken.has(col)) col++;
    group.push({ ev, top, height: Math.min(height, 1440 - top), col, cols: 1 });
    until = Math.max(until, top + height);
  }
  close();
  return out;
}
