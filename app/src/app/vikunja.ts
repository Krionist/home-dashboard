import { localDay } from './lubelogger';
import type { Item } from './widgets/todo-due';

export interface Project { id: number; title: string }
// the API sends more fields; they stay on the object, because an update has to send the whole task back
export interface Task { id: number; title: string; description: string; done: boolean; due_date: string; project_id: number }
export interface Bucket { id: number; title: string; count: number; tasks: Task[] | null }
export interface View { id: number; view_kind: string; position: number; bucket_configuration_mode: string; done_bucket_id: number }
export interface Board { project: number; view: View; buckets: Bucket[] }
export interface TaskForm { title: string; project_id: number; due: string; text: string; done: boolean } // due: value of a datetime-local input

const NO_DATE = '0001-01-01T00:00:00Z'; // Go's zero time, Vikunja's "not set"
const hasDate = (iso: string) => !!iso && !iso.startsWith('0001');

// 23:59 local means "that day, no time"
export function dueOf(iso: string): string {
  if (!hasDate(iso)) return '';
  const d = new Date(iso);
  return d.getHours() === 23 && d.getMinutes() === 59 ? localDay(d) : iso;
}

export const toItem = (t: Task): Item => ({ uid: String(t.id), summary: t.title, due: dueOf(t.due_date) || undefined, status: t.done ? 'completed' : 'needs_action' }) as Item;

export function toInput(iso: string): string {
  if (!hasDate(iso)) return '';
  const d = new Date(iso), p = (n: number) => String(n).padStart(2, '0');
  return `${localDay(d)}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

// from a date or a datetime-local input
export const fromInput = (s: string) => (s ? new Date(s.length === 10 ? `${s}T23:59` : s).toISOString() : NO_DATE);

// Vikunja stores HTML; only paragraphs and line breaks survive a round trip through a textarea
export const isPlain = (html: string) => !/<(?!\/?p>|br\s*\/?>)/i.test(html);

export function toText(html: string): string {
  const s = html.replace(/<br\s*\/?>|<\/(p|li|h\d|div)>(?=\s*\S)/gi, '\n');
  return new DOMParser().parseFromString(`<pre>\n${s}</pre>`, 'text/html').body.textContent ?? '';
}

export function toHtml(text: string): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return text.trim() ? text.split('\n').map(l => `<p>${esc(l)}</p>`).join('') : '';
}

export const toForm = (t: Task): TaskForm => ({ title: t.title, project_id: t.project_id, due: toInput(t.due_date), text: toText(t.description ?? ''), done: t.done });

// only what the user changed, so an edit elsewhere in the meantime is kept
export function changes(t: Task, f: TaskForm): Partial<Task> {
  const was = toForm(t);
  return {
    ...(f.title.trim() !== was.title ? { title: f.title.trim() } : {}),
    ...(f.project_id !== was.project_id ? { project_id: f.project_id } : {}),
    ...(f.due !== was.due ? { due_date: fromInput(f.due) } : {}),
    ...(f.text !== was.text && isPlain(t.description ?? '') ? { description: toHtml(f.text) } : {}),
    ...(f.done !== was.done ? { done: f.done } : {}),
  };
}

// the board after moving a task to the top of another column
export function moved(b: Board, id: number, to: number): Board {
  const from = b.buckets.find(x => x.tasks?.some(t => t.id === id));
  const task = from?.tasks?.find(t => t.id === id);
  if (!from || !task || from.id === to) return b;
  return {
    ...b,
    buckets: b.buckets.map(x => x === from ? { ...x, count: x.count - 1, tasks: x.tasks!.filter(t => t !== task) }
      : x.id === to ? { ...x, count: x.count + 1, tasks: [{ ...task, done: to === b.view.done_bucket_id }, ...(x.tasks ?? [])] } : x),
  };
}
