import { describe, expect, it } from 'vitest';
import { carStats, carTrends, matches, niceTicks, dueText, isoDate, kmAt, RecordForm, toCar, toPayload, toRec } from './lubelogger';

const rem = (description: string, urgency: string, metric: string, dueDays: string, dueDistance = '0') => ({ description, urgency, metric, dueDays, dueDistance });

describe('lubelogger', () => {
  it('words the due by metric', () => {
    expect(dueText(rem('x', 'PastDue', 'Date', '-3'))).toBe('3 napja lejárt');
    expect(dueText(rem('x', 'Urgent', 'Date', '0'))).toBe('ma');
    expect(dueText(rem('x', 'NotUrgent', 'Odometer', '0', '15000'))).toBe('15 000 km múlva');
    expect(dueText(rem('x', 'PastDue', 'Both', '5', '-200'))).toBe('5 nap múlva · 200 km-rel túl');
  });

  it('sorts reminders most urgent first', () => {
    const car = toCar({ id: 2, year: 2012, make: 'Toyota', model: 'Prius', soldDate: '' }, 345272,
      [rem('olaj', 'NotUrgent', 'Date', '90'), rem('akku', 'PastDue', 'Date', '-10'), rem('fék', 'PastDue', 'Date', '-40'), rem('gumi', 'Urgent', 'Date', '5')]);
    expect(car.name).toBe('Toyota Prius');
    expect(car.reminders.map(r => [r.text, r.lvl])).toEqual([['fék', 'bad'], ['akku', 'bad'], ['gumi', 'warn'], ['olaj', 'ok']]);
  });

  it('searches records without caring about case, accents or word order', () => {
    const r = toRec('repair', { id: '1', date: '08/04/2026', odometer: '343659', cost: '75000', description: 'Alvázvédőzés', notes: 'Debrecen' });
    for (const q of ['', '  ', 'alvazvedozes', 'JAVÍTÁS alváz', '2026.08', '75000', '343659', 'debrecen javitas ']) expect([q, matches(r, q)]).toEqual([q, true]);
    for (const q of ['olaj', 'alváz olaj', '2025']) expect([q, matches(r, q)]).toEqual([q, false]);
  });

  it('reads US and ISO dates, rejects others', () => {
    expect(isoDate('09/21/2025')).toBe('2025-09-21');
    expect(isoDate('2025-09-21')).toBe('2025-09-21');
    expect(() => isoDate('21.09.2025')).toThrow();
  });

  it('interpolates the odometer and clamps outside the readings', () => {
    const r = [{ date: '2026-01-01', km: 1000 }, { date: '2026-01-11', km: 2000 }];
    expect([kmAt(r, '2025-12-01'), kmAt(r, '2026-01-06'), kmAt(r, '2026-01-11'), kmAt(r, '2026-03-01'), kmAt([], '2026-01-01')]).toEqual([1000, 1500, 2000, 2000, 0]);
  });

  it('sums cost and km by period, future records left out', () => {
    const rec = (date: string, odometer: string, cost: string) => toRec('repair', { id: date, date, odometer, cost, description: 'x' });
    const records = [rec('01/10/2027', '0', '999'), rec('12/20/2026', '3000', '100'), rec('01/01/2026', '1000', '20'), rec('12/31/2025', '900', '3')];
    const readings = records.filter(r => r.km).map(({ date, km }) => ({ date, km })).reverse();
    const s = carStats({ records, readings }, new Date(2026, 11, 26));
    expect(s).toMatchObject({ km: 3000, kmYear: 2000, cost30: 100, costYear: 120, costAll: 123 });
    expect(s.km30).toBeGreaterThan(0);
  });

  it('trend lines end today at the metric value and name the costs', () => {
    const rec = (date: string, odometer: string, cost: string, description: string) => toRec('repair', { id: date + description, date, odometer, cost, description });
    const records = [rec('01/10/2027', '0', '999', 'jövő'), rec('12/20/2026', '3000', '100', 'fék'), rec('12/20/2026', '3000', '50', 'izzó'), rec('01/01/2026', '1000', '20', 'olaj'), rec('12/31/2025', '900', '3', 'x')];
    const readings = records.filter(r => r.km).map(({ date, km }) => ({ date, km })).reverse();
    const now = new Date(2026, 11, 26), t = carTrends({ records, readings }, now);
    for (const x of t) expect([x.label, x.points.at(-1)!.date, x.points.at(-1)!.v]).toEqual([x.label, '2026-12-26', x.value]);
    expect(t[3].points).toEqual([{ date: '2026-11-26', v: 0 }, { date: '2026-12-20', v: 150, note: 'fék, izzó: 150 Ft' }, { date: '2026-12-26', v: 150 }]);
    expect(t[1].points[0]).toEqual({ date: '2026-11-26', v: 0 });
    expect(carTrends({ records: [], readings: [] }, now).every(x => x.points.length >= 1 && x.points.at(-1)!.v === 0)).toBe(true);
  });

  it('picks round axis ticks around the data', () => {
    expect(niceTicks(0, 1145142)).toEqual([0, 500000, 1000000, 1500000]);
    expect(niceTicks(0, 0)).toEqual([0, 1]);
    const t = niceTicks(338900, 345564);
    expect(t[0] <= 338900 && t.at(-1)! >= 345564).toBe(true);
  });

  it('builds the add payload per type', () => {
    const f: RecordForm = { kind: 'gas', date: '2026-12-26', km: '345 600', cost: '13000', text: '', liters: '20,5', full: true, missed: false, notes: '' };
    expect(toPayload(f)).toMatchObject({ odometer: '345600', fuelConsumed: '20.5', isFillToFull: 'true', missedFuelUp: 'false' });
    expect(toPayload({ ...f, kind: 'tax', km: '', text: 'Kötelező' })).toEqual({ date: '2026-12-26', cost: '13000', notes: '', description: 'Kötelező' });
    expect(() => toPayload({ ...f, kind: 'repair' })).toThrow('leírás');
    expect(() => toPayload({ ...f, km: '' })).toThrow('km-állás');
    expect(() => toPayload({ ...f, cost: '-1' })).toThrow('összeg');
  });
});
