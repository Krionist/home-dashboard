import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { Widget } from './config';
import { ConfigService } from './config.service';
import { EditService } from './edit.service';
import { PageComponent } from './page.component';

// widgets load their data once, on creation: after a swap each needs a fresh instance, not just the other one's title
it('recreates swapped widgets of the same type and leaves the others alone', () => {
  const frame = (title: string): Widget => ({ type: 'iframe', title, url: 'about:blank' });
  const cfg = TestBed.inject(ConfigService), ed = TestBed.inject(EditService);
  cfg.config.set({ haUrl: 'x', pages: [{ name: 'A', columns: [{ size: 'full', widgets: [frame('a'), frame('b'), frame('c')] }] }] });
  const f = TestBed.createComponent(PageComponent);
  const render = () => {
    f.componentRef.setInput('page', cfg.config()!.pages[0]);
    f.componentRef.setInput('key', 0);
    f.detectChanges();
    return [...(f.nativeElement as HTMLElement).querySelectorAll('app-iframe')];
  };
  const before = render();
  ed.move(0, 0, 0, 1, 0);
  const after = render();
  expect(after.map(e => e.querySelector('h2')?.textContent?.trim())).toEqual(['b', 'a', 'c']);
  expect([after[0] === before[0], after[1] === before[1], after[2] === before[2]]).toEqual([false, false, true]);
});
