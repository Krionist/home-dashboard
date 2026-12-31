import { describe, expect, it } from 'vitest';
import { addDays, at, bars, blocks, davTimes, Ev, fromDav, fromTask, isBar, midnight, moveEv, readable, resizeEv, taskDue } from './calendar-board';
import { fromInput, Task } from './vikunja';

const ev = (key: string, start: number, end: number, allDay = false): Ev => ({ key, title: key, allDay, start, end, color: '', source: '', move: true, resize: true });
const timed = (key: string, day: string, from: number, to: number) => ev(key, at(day, from), at(day, to));
const whole = (key: string, a: string, b: string) => ev(key, midnight(a), midnight(b), true);
const week = ['2026-03-23', '2026-03-24', '2026-03-25', '2026-03-26', '2026-03-27', '2026-03-28', '2026-03-29'];

describe('calendar board', () => {
  it('packs bars into lanes and marks the cut ends', () => {
    const r = bars(week, [timed('t', week[1], 540, 600), whole('long', '2026-03-20', '2026-03-26'), whole('tail', '2026-03-28', '2026-04-02'), whole('gone', '2026-03-20', '2026-03-23')]);
    expect(r.map(b => [b.ev.key, b.col, b.span, b.lane, b.before, b.after])).toEqual([['long', 0, 3, 0, true, false], ['tail', 5, 2, 0, false, true], ['t', 1, 1, 1, false, false]]);
  });

  it('puts overlapping events side by side, separate ones at full width', () => {
    const d = week[0], r = blocks(d, [timed('a', d, 540, 660), timed('b', d, 600, 720), timed('c', d, 660, 700), timed('z', d, 800, 860), whole('x', d, week[1])]);
    expect(r.map(b => [b.ev.key, b.top, b.col, b.cols])).toEqual([['a', 540, 0, 2], ['b', 600, 1, 2], ['c', 660, 0, 2], ['z', 800, 0, 1]]);
  });

  it('an event ending at midnight stays on its day', () => {
    expect(isBar(ev('m', at(week[0], 1380), midnight(week[1])))).toBe(false);
    expect(isBar(ev('n', at(week[0], 1380), at(week[1], 60)))).toBe(true);
  });

  it('keeps the time of day and the length when moved, also over a clock change', () => {
    const m = moveEv(timed('a', '2026-03-27', 540, 600), 3);
    expect([m.start, m.end]).toEqual([at('2026-03-30', 540), at('2026-03-30', 600)]);
    expect(moveEv(timed('a', '2026-03-27', 540, 600), -1, 615).end).toBe(at('2026-03-26', 675));
    const w = moveEv(whole('w', '2026-03-27', '2026-03-29'), 2, 300);
    expect(davTimes(w)).toEqual({ allDay: true, start: '2026-03-29', end: '2026-03-31' });
    expect(addDays(midnight('2026-03-29'), 1)).toBe(midnight('2026-03-30'));
  });

  it('never gets shorter than a quarter of an hour', () => {
    const e = timed('a', week[0], 540, 600);
    expect(resizeEv(e, at(week[0], 500)).end).toBe(at(week[0], 555));
    expect(resizeEv(e, at(week[0], 700)).end).toBe(at(week[0], 700));
  });

  it('lightens only dark colours', () => {
    expect([readable('#000000'), readable('#5b9cf5')]).toEqual(['#737373', '#5b9cf5']);
  });

  it('converts sidecar events and tasks', () => {
    const dav = { cal: '/c/', name: 'x.ics', etag: 'e', title: '', allDay: true, start: '2026-03-10', end: '2026-03-12', recurring: true, location: '', description: '' };
    const e = fromDav(dav, { name: 'C', writable: true }, '#fff');
    expect([e.title, e.start, e.end, e.move]).toEqual(['(névtelen)', midnight('2026-03-10'), midnight('2026-03-12'), false]);
    expect(fromDav({ ...dav, recurring: false }, { name: 'C', writable: false }, '').move).toBe(false);
    const task = (due_date: string) => ({ id: 1, title: 't', description: '', done: false, due_date, project_id: 1 }) as Task;
    expect(fromTask(task('0001-01-01T00:00:00Z'), '')).toBeNull();
    const t = fromTask(task(fromInput('2026-03-10')), '')!;
    expect([t.allDay, taskDue(moveEv(t, 1))]).toEqual([true, fromInput('2026-03-11')]);
    const h = fromTask(task(fromInput('2026-03-10T08:30')), '')!;
    expect([h.allDay, taskDue(moveEv(h, 0, 600))]).toEqual([false, fromInput('2026-03-10T10:00')]);
  });
});
