import { describe, expect, it } from 'vitest';
import { carTodos } from './car-todos';

describe('carTodos', () => {
  it('lists dated items soonest first, then undated ones, without completed', () => {
    const item = (uid: string, due?: string, status = 'needs_action') => ({ uid, summary: uid, due, status });
    const r = carTodos([item('b'), item('far', '2027-01-15'), item('late', '2026-12-20'), item('done', undefined, 'completed'), item('a')], new Date('2026-12-26T10:00:00'));
    expect(r.map(t => [t.uid, t.days])).toEqual([['late', -6], ['far', 20], ['b', null], ['a', null]]);
    expect(r[0].due).toBe('6 napja lejárt');
    expect(r[1].due).toContain('jan'); // a weekday name would be ambiguous this far out
  });
});
