import { dryText, duration, programName, spinText, steps, tempText } from './washer';

describe('washer texts', () => {
  it('names codes, keeps unknown ones readable', () => {
    expect([programName('42'), programName('99'), programName('cotton'), programName('unavailable'), programName(undefined)]).toEqual(['Auto', '99. program', 'cotton', '', '']);
    expect([tempText('40'), tempText('cold'), tempText('unknown')]).toEqual(['40 °C', 'hideg', '']);
    expect([spinText('1400'), spinText('0'), spinText()]).toEqual(['1400 /perc', 'nincs', '']);
    expect([dryText('0'), dryText('2'), dryText('30')]).toEqual(['', 'szekrényszáraz', '30 perc']);
    expect([duration(58), duration(60), duration(192)]).toEqual(['58 perc', '1 ó 0 p', '3 ó 12 p']);
  });
  it('marks the current step; drying only when the cycle has it', () => {
    const now = (phase: number, dry = false) => steps(phase, dry).filter(s => s.now).map(s => s.name);
    expect([now(2), now(7), now(8), now(10), now(11)]).toEqual([['Mosás'], ['Centrifuga'], ['Szárítás'], [], []]);
    expect(steps(4, false).map(s => s.done)).toEqual([true, true, false, false]);
    expect(steps(4, true)).toHaveLength(5);
    expect(steps(10, true).every(s => s.done)).toBe(true);
    expect(steps(11, true).some(s => s.done)).toBe(false);
  });
});
