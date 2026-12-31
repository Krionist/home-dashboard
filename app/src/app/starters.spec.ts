import { describe, expect, it } from 'vitest';
import { isWidget } from './config';
import { finds, needsSetup, STARTERS } from './starters';

describe('starters', () => {
  it('are valid widgets under their own type', () => {
    for (const [type, w] of Object.entries(STARTERS)) expect([w.type, isWidget(w)]).toEqual([type, true]);
  });
  it('are found by title, type and description, without accents', () => {
    const hits = (q: string) => Object.values(STARTERS).filter(w => finds(w, q)).map(w => w.type);
    expect(hits('vikunja húzható')).toEqual(['vikunja-kanban']);
    expect(hits('LEVEGO')).toEqual(['waqi']);
    expect(hits(' ')).toHaveLength(Object.keys(STARTERS).length);
    expect(hits('nincsilyen')).toEqual([]);
  });
  it('tell apart ready ones and those with blanks', () => {
    expect(needsSetup(STARTERS['vikunja-kanban'])).toBe(false);
    expect(needsSetup(STARTERS['ha-entities'])).toBe(false);
    expect(needsSetup(STARTERS.waqi)).toBe(true);
    expect(needsSetup(STARTERS.camera)).toBe(true);
  });
});
