import { EditConflictError, type EditOp, type FileEdit } from './edits';
import { itemAt, parseNote } from './parser';
import { parseWikilink } from './projects';
import { formatTask, setRevisit, setState, withId } from './taskLine';
import type { ListItem, TaskState } from './types';

export interface Candidate {
  path: string; line: number; raw: string; id?: string; text: string;
  chain: string[]; sourceDate: string; inMonthlyLog: boolean; revisit?: string;
  /** Filled from phase 4. */
  project?: { target: string; path: string };
}
export interface TaskCopy { path: string; line: number; state: TaskState; raw: string }
export type Decision =
  | { kind: 'today' } | { kind: 'month'; revisit: string | null } | { kind: 'future'; month: string }
  | { kind: 'park' } | { kind: 'done' } | { kind: 'drop' } | { kind: 'skip' };
export interface CarriedBlock { chain: string[]; lines: string[] }
export interface MigrationPlan { edits: FileEdit[]; carried?: CarriedBlock }

export interface MigrationContext {
  paths: { monthly: string; future: string };
  /** Rendered templates, used as createIfMissing. */
  createContent: { monthly: string; future: string };
  newId: () => string;
  copiesOf: (id: string) => TaskCopy[];
  /** Used from Phase 4. */
  tasksHeadings: string[];
}

type Marked = 'migrated' | 'scheduled' | 'done' | 'dropped';
interface Node { item: ListItem; id: string; depth: number }

/** Open task descendants whose task ancestors below `root` are all open, in document order. */
function openSubtasks(root: ListItem, newId: () => string): Node[] {
  const out: Node[] = [];
  const walk = (list: ListItem[], depth: number) => {
    for (const it of list) {
      if (!it.isTask) { walk(it.children, depth); continue; }
      if (it.state !== 'open') continue;
      out.push({ item: it, id: it.id ?? newId(), depth });
      walk(it.children, depth + 1);
    }
  };
  walk(root.children, 1);
  return out;
}

function markOp(n: Node, state: Marked): EditOp {
  const op: EditOp = { kind: 'replaceLine', line: n.item.line, expect: n.item.raw, text: withId(setState(n.item.raw, state), n.id) };
  if (n.item.id !== undefined) op.id = n.item.id;
  return op;
}

function copyLines(nodes: Node[], revisit: string | null | undefined): string[] {
  return nodes.map((n, k) => '\t'.repeat(n.depth) + formatTask(n.item.text, { state: 'open', id: n.id, revisit: k === 0 ? revisit : null }));
}

/** Plans one daily-review decision. Destination edits always precede source edits (master Decision 2). */
export function planMigration(sourceContent: string, cand: Candidate, d: Decision, ctx: MigrationContext): MigrationPlan {
  if (d.kind === 'skip') return { edits: [] };
  if (d.kind === 'park' && !cand.project) throw new Error('Park in project needs a task under a project link');
  const item = itemAt(parseNote(sourceContent), cand.line);
  if (!item || item.raw !== cand.raw) {
    throw new EditConflictError(cand.path, { kind: 'replaceLine', line: cand.line, expect: cand.raw, text: cand.raw }, 'The task line has changed');
  }
  const root: Node = { item, id: item.id ?? ctx.newId(), depth: 0 };
  const source = (nodes: Node[], state: Marked): FileEdit => ({ path: cand.path, ops: nodes.map(n => markOp(n, state)) });

  if (d.kind === 'done' || d.kind === 'drop') {
    const state = d.kind === 'done' ? 'done' : 'dropped';
    const others: FileEdit[] = ctx.copiesOf(root.id)
      .filter(c => c.state === 'open' && !(c.path === cand.path && c.line === cand.line))
      .map(c => ({ path: c.path, ops: [{ kind: 'replaceLine', id: root.id, line: c.line, expect: c.raw, text: setState(c.raw, state) }] }));
    return { edits: [...others, source([root], state)] };
  }

  const nodes = [root, ...openSubtasks(item, ctx.newId)];

  if (d.kind === 'park') {
    const project = cand.project!;
    // Spec §8a: the page already has an open copy, so only close the reviewed one (and subtasks with a copy there).
    const onPage = (n: Node) => ctx.copiesOf(n.id).some(c => c.path === project.path && c.state === 'open');
    if (onPage(root)) return { edits: [source(nodes.filter(n => n === root || onPage(n)), 'migrated')] };
    let at = -1;
    cand.chain.forEach((t, i) => { if (parseWikilink(t)?.target === project.target) at = i; });
    // No createIfMissing: a missing project page is an EditConflictError, which the plugin reports.
    return { edits: [
      { path: project.path, ops: [{ kind: 'insertItems', headings: ctx.tasksHeadings, createHeading: 'Tasks', chain: cand.chain.slice(at + 1), lines: copyLines(nodes, null) }] },
      source(nodes, 'migrated'),
    ] };
  }

  if (d.kind === 'today') return { edits: [source(nodes, 'migrated')], carried: { chain: cand.chain, lines: copyLines(nodes, null) } };

  if (d.kind === 'month') {
    const setRev = (raw: string) => (d.revisit === null ? raw : setRevisit(raw, d.revisit));
    if (cand.inMonthlyLog) {
      const op = markOp(root, 'migrated') as Extract<EditOp, { kind: 'replaceLine' }>;
      op.text = withId(setRev(item.raw), root.id);
      return { edits: [{ path: cand.path, ops: [op] }] };
    }
    const existing = ctx.copiesOf(root.id).find(c => c.path === ctx.paths.monthly && c.state === 'open');
    if (existing) {
      // The monthly copy is the live one: update its date. Only mark subtasks that already have a copy there,
      // so none is closed without a live copy.
      const there = new Set(nodes.slice(1).filter(n => ctx.copiesOf(n.id).some(c => c.path === ctx.paths.monthly && c.state === 'open')));
      return { edits: [
        { path: ctx.paths.monthly, ops: [{ kind: 'replaceLine', id: root.id, line: existing.line, expect: existing.raw, text: setRev(existing.raw) }] },
        source(nodes.filter(n => n === root || there.has(n)), 'migrated'),
      ] };
    }
    return { edits: [
      { path: ctx.paths.monthly, createIfMissing: ctx.createContent.monthly,
        ops: [{ kind: 'insertItems', headings: ['Tasks'], createHeading: 'Tasks', chain: cand.chain, lines: copyLines(nodes, d.revisit), gap: true }] },
      source(nodes, 'migrated'),
    ] };
  }

  const m = d.month;
  return { edits: [
    { path: ctx.paths.future, createIfMissing: ctx.createContent.future,
      ops: [{ kind: 'ensureMonthSection', month: m }, { kind: 'insertItems', headings: [m], createHeading: m, chain: cand.chain, lines: copyLines(nodes, null), gap: true }] },
    source(nodes, 'scheduled'),
  ] };
}
