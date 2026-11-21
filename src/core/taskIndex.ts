import type { TaskCopy } from './migrate';
import { allItems, parseNote } from './parser';
import type { TaskState } from './types';

/** Every task item with a block id, by file. Rebuilt per file on change. */
export class TaskIndex {
  private files = new Map<string, Map<string, TaskCopy[]>>();

  updateFile(path: string, content: string): void {
    const byId = new Map<string, TaskCopy[]>();
    for (const it of allItems(parseNote(content))) {
      if (!it.isTask || it.id === undefined) continue;
      const list = byId.get(it.id) ?? [];
      list.push({ path, line: it.line, state: it.state!, raw: it.raw });
      byId.set(it.id, list);
    }
    if (byId.size === 0) this.files.delete(path);
    else this.files.set(path, byId);
  }

  removeFile(path: string): void {
    this.files.delete(path);
  }

  renameFile(from: string, to: string): void {
    const byId = this.files.get(from);
    if (!byId) return;
    this.files.delete(from);
    for (const list of byId.values()) for (const c of list) c.path = to;
    this.files.set(to, byId);
  }

  /** All copies of `id`, files sorted by path, then by line. */
  copiesOf(id: string): TaskCopy[] {
    const out: TaskCopy[] = [];
    for (const path of [...this.files.keys()].sort()) {
      const list = this.files.get(path)!.get(id);
      if (list) out.push(...list.map(c => ({ ...c })));
    }
    return out;
  }

  /** id → state of the first copy of that id in `path`. */
  statesIn(path: string): Map<string, TaskState> {
    const out = new Map<string, TaskState>();
    for (const [id, list] of this.files.get(path) ?? []) out.set(id, list[0]!.state);
    return out;
  }

  ids(): Set<string> {
    const out = new Set<string>();
    for (const byId of this.files.values()) for (const id of byId.keys()) out.add(id);
    return out;
  }
}

/** Master Decision 7: copies whose state is migrated or scheduled. */
export function migrationCount(copies: TaskCopy[]): number {
  return copies.filter(c => c.state === 'migrated' || c.state === 'scheduled').length;
}
