import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ConfigService } from './config.service';
import { EditService } from './edit.service';
import { tabIcon } from './tab-icon';

describe('tab editing', () => {
  let ed: EditService, cfg: ConfigService;
  const names = () => cfg.config()!.pages.map(p => p.name);
  beforeEach(() => {
    cfg = TestBed.inject(ConfigService);
    ed = TestBed.inject(EditService);
    cfg.config.set({ haUrl: 'x', pages: [{ name: 'A', columns: [{ size: 'full', widgets: [{ type: 'k8s', title: 'K' }] }] }, { name: 'B', columns: [] }] });
    ed.start();
  });

  it('adds tabs with a name, icon and columns, refusing empty and taken names', () => {
    expect([ed.addPage(' C ', ['full', 'small'], 'star'), ed.addPage('D', ['full'])]).toEqual([2, 3]);
    expect(() => ed.addPage('A', ['full'])).toThrow('A');
    expect(() => ed.addPage(' ', ['full'])).toThrow();
    expect(names()).toEqual(['A', 'B', 'C', 'D']);
    expect(cfg.config()!.pages[2]).toEqual({ name: 'C', icon: 'star', columns: [{ size: 'full', widgets: [] }, { size: 'small', widgets: [] }] });
    expect(cfg.config()!.pages[3]).not.toHaveProperty('icon');
  });

  it('renames, refusing empty and taken names', () => {
    ed.renamePage(0, ' Autó ');
    ed.renamePage(0, '  ');
    expect(ed.error()).toBe('');
    ed.renamePage(0, 'B');
    expect(ed.error()).toContain('B');
    expect(names()).toEqual(['Autó', 'B']);
  });

  it('sets a tab icon, falls back to the name', () => {
    const icon = () => tabIcon(cfg.config()!.pages[0]);
    ed.renamePage(0, 'Car');
    expect(icon()).toBe('car');
    ed.setPageIcon(0, 'bolt');
    expect(icon()).toBe('bolt');
    ed.setPageIcon(0);
    expect([icon(), 'icon' in cfg.config()!.pages[0]]).toEqual(['car', false]);
    expect([tabIcon({ name: 'Feladatok' }), tabIcon({ name: 'Todo' })]).toEqual(['tasks', 'tasks']);
    expect([tabIcon({ name: 'X', icon: 'elgépelt' }), tabIcon({ name: 'X', icon: 'toString' })]).toEqual(['grid', 'grid']);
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
