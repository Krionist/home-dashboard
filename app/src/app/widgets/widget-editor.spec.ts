import { TestBed } from '@angular/core/testing';
import { beforeEach, expect, it } from 'vitest';
import { Widget } from '../config';
import { ConfigService } from '../config.service';
import { EditService } from '../edit.service';
import { parseField, siteName, toUrl } from '../forms';
import { PageComponent } from '../page.component';

let root: HTMLElement, render: () => void;
const widget = () => TestBed.inject(ConfigService).config()!.pages[0].columns[0].widgets[0] as any;
const $ = <T extends HTMLElement = HTMLElement>(sel: string) => [...root.querySelectorAll<T>('app-widget-editor ' + sel)];
const type = (el: HTMLElement, v: string) => { (el as HTMLInputElement).value = v; el.dispatchEvent(new Event('change')); render(); };
const click = (el: HTMLElement) => { el.click(); render(); };
const field = (label: string) => $('label').find(l => l.textContent!.trim().startsWith(label))!.querySelector<HTMLInputElement>('input, select')!;

function open(w: Widget) {
  const cfg = TestBed.inject(ConfigService), ed = TestBed.inject(EditService);
  cfg.config.set({ haUrl: 'x', pages: [{ name: 'A', columns: [{ size: 'full', widgets: [w] }] }] });
  ed.start();
  ed.listOpen.set('0-0');
  const f = TestBed.createComponent(PageComponent);
  root = f.nativeElement;
  render = () => {
    f.componentRef.setInput('page', cfg.config()!.pages[0]);
    f.componentRef.setInput('key', 0);
    f.detectChanges();
  };
  render();
}

beforeEach(() => open({
  type: 'bookmarks', title: 'Kedvencek',
  groups: [{ title: 'A', links: [{ title: 'x', url: 'https://x.hu', icon: 'x' }] }, { title: 'B', links: [] }],
}));

it('edits bookmark groups and links, cancel restores', () => {
  type(field('Cím'), 'Linkek');
  click($('.wrow-open')[0]);
  type($('app-form-rows app-form-rows > input')[0], 'www.example.com/a');
  expect(widget()).toMatchObject({ title: 'Linkek', groups: [{ links: [{ title: 'x' }, { title: 'example.com', url: 'https://www.example.com/a' }] }, {}] });
  // the new link is open: name it, a blank name is refused, then move it up and it stays open
  type(field('URL'), ' ');
  expect(field('URL').value).toBe('https://www.example.com/a');
  type($('app-form-rows app-form-rows label input')[0], 'Példa');
  click($('app-form-rows app-form-rows [aria-label="Fel"]')[1]);
  expect(widget().groups[0].links.map((l: any) => l.title)).toEqual(['Példa', 'x']);
  expect($<HTMLInputElement>('app-form-rows app-form-rows label input')[0].value).toBe('Példa');
  click($('app-form-rows app-form-rows .del')[0]);
  click($('app-form-rows app-form-rows .wrow-open')[0]);
  type(field('Ikon'), '');
  expect(widget().groups[0].links).toEqual([{ title: 'x', url: 'https://x.hu' }]);
  click($('.del').at(-1)!);
  type($('app-form-rows > input').at(-1)!, 'C');
  expect(widget().groups.map((g: any) => g.title)).toEqual(['A', 'C']);
  TestBed.inject(EditService).cancel();
  expect(widget().groups.map((g: any) => g.title)).toEqual(['A', 'B']);
});

it('applies JSON, refusing what would break the page', () => {
  const area = $<HTMLTextAreaElement>('textarea')[0], apply = $('details button')[0];
  for (const bad of ['{', '{"type":"nincs"}', '{"type":"rss","title":"R","mode":"merged"}']) {
    area.value = bad;
    click(apply);
    expect($('.err').length).toBe(1);
    expect(widget().title).toBe('Kedvencek');
  }
  area.value = '{"type":"bookmarks","title":"J","groups":[]}';
  click(apply);
  expect([widget().title, $('.err').length]).toEqual(['J', 0]);
});

it('parses field input', () => {
  const n = { key: 'n', label: '', kind: 'number' as const };
  expect(['5', '0', '-1', '1.5', 'x', ''].map(s => parseField(n, s))).toEqual([5, ...Array(5).fill(undefined)]);
  expect(['a.hu', 'nas.local:5000', '/reddit/r/x', 'http://a', 'mailto:a@b'].map(toUrl)).toEqual(['https://a.hu', 'https://nas.local:5000', '/reddit/r/x', 'http://a', 'mailto:a@b']);
  expect([siteName('https://www.a.hu/x'), siteName('/reddit/r/x')]).toEqual(['a.hu', '/reddit/r/x']);
});
