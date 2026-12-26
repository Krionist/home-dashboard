import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ConfigService } from './config.service';
import { EditService } from './edit.service';

describe('tab editing', () => {
  let ed: EditService, cfg: ConfigService;
  const names = () => cfg.config()!.pages.map(p => p.name);
  beforeEach(() => {
    cfg = TestBed.inject(ConfigService);
    ed = TestBed.inject(EditService);
    cfg.config.set({ haUrl: 'x', pages: [{ name: 'A', columns: [{ size: 'full', widgets: [{ type: 'k8s', title: 'K' }] }] }, { name: 'B', columns: [] }] });
    ed.start();
  });

  it('adds tabs with unique names and the chosen columns', () => {
    expect([ed.addPage(['full', 'small']), ed.addPage(['full'])]).toEqual([2, 3]);
    expect(names()).toEqual(['A', 'B', 'Új tab', 'Új tab 2']);
    expect(cfg.config()!.pages[2].columns).toEqual([{ size: 'full', widgets: [] }, { size: 'small', widgets: [] }]);
  });

  it('renames, refusing empty and taken names', () => {
    ed.renamePage(0, ' Autó ');
    ed.renamePage(0, '  ');
    expect(ed.error()).toBe('');
    ed.renamePage(0, 'B');
    expect(ed.error()).toContain('B');
    expect(names()).toEqual(['Autó', 'B']);
  });

  it('moves within bounds, deletes all but the last, cancel restores', () => {
    expect([ed.movePage(0, -1), ed.movePage(0, 1)]).toEqual([0, 1]);
    expect(names()).toEqual(['B', 'A']);
    ed.removePage(1);
    ed.removePage(0);
    expect(names()).toEqual(['B']);
    expect(ed.trash().map(w => w.type)).toEqual(['k8s']);
    ed.cancel();
    expect(names()).toEqual(['A', 'B']);
  });
});
