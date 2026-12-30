import { describe, expect, it } from 'vitest';
import { Board, changes, dueOf, fromInput, isPlain, moved, Task, toForm, toHtml, toInput, toText } from './vikunja';

const task = (o: Partial<Task> = {}): Task => ({ id: 1, title: 'a', description: '', done: false, due_date: '0001-01-01T00:00:00Z', project_id: 2, ...o });

describe('vikunja', () => {
  it('reads the zero date as none and 23:59 as a whole day', () => {
    expect(dueOf('0001-01-01T00:00:00Z')).toBe('');
    expect(dueOf(fromInput('2026-12-30'))).toBe('2026-12-30');
    const at = fromInput('2026-12-30T08:15');
    expect(dueOf(at)).toBe(at);
    expect(toInput(at)).toBe('2026-12-30T08:15');
    expect(fromInput('')).toBe('0001-01-01T00:00:00Z');
  });

  it('round-trips plain descriptions and spots formatted ones', () => {
    expect(toText('<p>egy</p><p>a &lt; b &amp; c</p>')).toBe('egy\na < b & c');
    expect(toHtml('egy\na < b & c')).toBe('<p>egy</p><p>a &lt; b &amp; c</p>');
    expect(toText('<p></p>')).toBe('');
    expect(toHtml(' ')).toBe('');
    expect(isPlain('<p>a<br>b</p>')).toBe(true);
    expect(isPlain('sima')).toBe(true);
    expect(isPlain('<p>a <strong>b</strong></p>')).toBe(false);
    expect(isPlain('<pre>a</pre>')).toBe(false);
  });

  it('sends only changed fields and never a formatted description', () => {
    const t = task({ description: '<ul><li>x</li></ul>' });
    expect(changes(t, toForm(t))).toEqual({});
    expect(changes(t, { ...toForm(t), title: ' b ', done: true, text: 'y' })).toEqual({ title: 'b', done: true });
    expect(changes(task(), { ...toForm(task()), text: 'y', project_id: 3 })).toEqual({ description: '<p>y</p>', project_id: 3 });
  });

  it('moves a task between columns, done follows the done column', () => {
    const b: Board = {
      project: 2, view: { id: 1, view_kind: 'kanban', position: 0, bucket_configuration_mode: 'manual', done_bucket_id: 20 },
      buckets: [{ id: 10, title: 'Teendő', count: 1, tasks: [task()] }, { id: 20, title: 'Kész', count: 0, tasks: null }],
    };
    const r = moved(b, 1, 20);
    expect(r.buckets.map(x => [x.count, x.tasks?.length])).toEqual([[0, 0], [1, 1]]);
    expect(r.buckets[1].tasks![0].done).toBe(true);
    expect(moved(r, 1, 10).buckets[0].tasks![0].done).toBe(false);
    expect(moved(b, 1, 10)).toBe(b);
  });
});
