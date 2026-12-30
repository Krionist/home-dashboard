import { computed, DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { HaService } from './ha.service';
import { Board, Bucket, fromInput, Project, Task, View } from './vikunja';

export const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

// Vikunja through the /vikunja proxy (it swaps the HA token for the Vikunja one), shared by the vikunja-* widgets
@Injectable({ providedIn: 'root' })
export class VikunjaService {
  private readonly ha = inject(HaService);
  private readonly users = signal(0);
  private readonly active = computed(() => this.users() > 0 && this.ha.connected());
  readonly projects = signal<Project[]>([]);
  readonly tick = signal(0); // widgets reload their own data when this changes; 0 = not connected yet
  readonly error = signal('');
  hold = 0; // >0 while something is dragged or edited: no periodic refresh

  constructor() {
    effect(onCleanup => {
      if (!this.active()) return;
      untracked(() => this.refresh());
      const id = setInterval(() => this.hold || this.refresh(), 60_000);
      onCleanup(() => clearInterval(id));
    });
  }

  // call from a widget's constructor
  attach() {
    this.users.update(n => n + 1);
    inject(DestroyRef).onDestroy(() => this.users.update(n => n - 1));
  }

  refresh() {
    this.tick.update(n => n + 1);
    this.all<Project>('/projects').then(ps => {
      this.projects.set(ps.filter(p => p.id > 0)); // negative ids: favourites and saved filters
      this.error.set('');
    }).catch(e => this.error.set(message(e)));
  }

  openTasks() {
    return this.all<Task>('/tasks', `filter=${encodeURIComponent('done = false')}`);
  }

  // null: the project has no kanban view
  async board(project: number): Promise<Board | null> {
    const views: View[] = await (await this.req(`/projects/${project}/views`)).json() ?? [];
    const view = views.filter(v => v.view_kind === 'kanban').sort((a, b) => a.position - b.position)[0];
    if (!view) return null;
    const buckets: Bucket[] = await (await this.req(`/projects/${project}/views/${view.id}/tasks?per_page=50`)).json() ?? [];
    return { project, view, buckets };
  }

  // due: '' or yyyy-mm-dd
  add(project: number, title: string, due = '', to?: { view: number; bucket: number }) {
    return this.change(async () => {
      const t: Task = await (await this.req(`/projects/${project}/tasks`, 'PUT', { title, ...(due ? { due_date: fromInput(due) } : {}) })).json();
      if (to) await this.toBucket(project, to.view, to.bucket, t.id);
    });
  }

  // the API resets fields missing from an update, so the change goes on top of the current task
  update(id: number, patch: Partial<Task>) {
    return this.change(async () => {
      const t: Task = await (await this.req(`/tasks/${id}`)).json();
      await this.req(`/tasks/${id}`, 'POST', { ...t, ...patch });
    });
  }

  move(b: Board, bucket: number, task: number) {
    return this.change(() => this.toBucket(b.project, b.view.id, bucket, task));
  }

  remove(id: number) {
    return this.change(() => this.req(`/tasks/${id}`, 'DELETE'));
  }

  private toBucket(project: number, view: number, bucket: number, task_id: number) {
    return this.req(`/projects/${project}/views/${view}/buckets/${bucket}/tasks`, 'POST', { task_id, bucket_id: bucket, project_view_id: view });
  }

  // reloads after a failure too: that puts an optimistic change back
  private async change(fn: () => Promise<unknown>) {
    try { await fn(); } finally { this.refresh(); }
  }

  private async all<T>(path: string, query = ''): Promise<T[]> {
    const out: T[] = [];
    for (let page = 1, pages = 1; page <= pages; page++) {
      const r = await this.req(`${path}?page=${page}&per_page=50${query && '&' + query}`);
      out.push(...((await r.json()) ?? []));
      pages = Number(r.headers.get('x-pagination-total-pages')) || 1;
    }
    return out;
  }

  private async req(path: string, method = 'GET', body?: unknown) {
    const r = await fetch('/vikunja' + path, {
      method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await this.ha.token()}` },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (r.status === 401) throw new Error('Nincs érvényes HA-bejelentkezés, vagy a Vikunja-token lejárt');
    if (!r.ok) throw new Error(`Vikunja ${r.status}: ${(await r.json().catch(() => null))?.message ?? r.statusText}`);
    return r;
  }
}
