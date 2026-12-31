import { easter, hms, holidayOf, offsetOf, partyOf, staysUp } from './holiday';

describe('holiday', () => {
  it('computes Easter', () => {
    expect([2024, 2025, 2026, 2027, 2038].map(y => [easter(y).getMonth() + 1, easter(y).getDate()])).toEqual([[3, 31], [4, 20], [4, 5], [3, 28], [4, 25]]);
  });
  it('maps dates to holidays', () => {
    const at = (m: number, d: number) => holidayOf(new Date(2027, m - 1, d, 13));
    expect([at(1, 1), at(1, 2), at(2, 14), at(3, 15), at(5, 1), at(8, 20), at(10, 23), at(10, 31), at(11, 1), at(12, 19), at(12, 24), at(12, 31)])
      .toEqual(['newyear', null, 'valentine', 'national', 'mayday', 'august20', 'national', 'halloween', 'allsaints', null, 'christmas', 'newyear']);
    expect([at(3, 25), at(3, 26), at(3, 28), at(3, 29), at(3, 30)]).toEqual([null, 'easter', 'easter', 'easter', null]); // across the DST change
  });
  it('counts down to midnight, then greets', () => {
    expect(partyOf(new Date(2026, 11, 30, 23, 59))).toBeNull();
    expect(partyOf(new Date(2026, 11, 31, 21, 59, 59))).toEqual({ phase: 'wait', left: 7201 });
    expect(partyOf(new Date(2026, 11, 31, 22, 0, 0))).toEqual({ phase: 'near', left: 7200, year: 2027 });
    expect(partyOf(new Date(2026, 11, 31, 23, 58, 59))).toEqual({ phase: 'near', left: 61, year: 2027 });
    expect(partyOf(new Date(2026, 11, 31, 23, 59, 0))).toEqual({ phase: 'final', left: 60 });
    expect(partyOf(new Date(2026, 11, 31, 23, 59, 59, 5))).toEqual({ phase: 'final', left: 1 });
    expect(partyOf(new Date(2027, 0, 1))).toEqual({ phase: 'happy', year: 2027 });
    expect(partyOf(new Date(2027, 0, 1, 0, 5))).toBeNull();
    expect(hms(7265)).toBe('02:01:05');
  });
  it('holds back the night clock', () => {
    expect([[2026, 11, 30, 23, 30], [2026, 11, 31, 23, 30], [2027, 0, 1, 0, 29], [2027, 0, 1, 0, 30]].map(([y, m, d, h, n]) => staysUp(new Date(y, m, d, h, n)))).toEqual([false, true, true, false]);
  });
  it('shifts the clock with ?now=', () => {
    expect(offsetOf('?now=2026-12-31T23:59:30', new Date(2026, 11, 31, 23, 59, 0).getTime())).toBe(30_000);
    expect([offsetOf(''), offsetOf('?now=x')]).toEqual([0, 0]);
  });
});
