import { describe, expect, it } from 'vitest';
import { isWidget } from './config';
import { needsSetup, STARTERS } from './starters';

describe('starters', () => {
  it('are valid widgets under their own type', () => {
    for (const [type, w] of Object.entries(STARTERS)) expect([w.type, isWidget(w)]).toEqual([type, true]);
  });
  it('tell apart ready ones and those with blanks', () => {
    expect(needsSetup(STARTERS['vikunja-kanban'])).toBe(false);
    expect(needsSetup(STARTERS['ha-entities'])).toBe(false);
    expect(needsSetup(STARTERS.waqi)).toBe(true);
    expect(needsSetup(STARTERS.camera)).toBe(true);
  });
});
