import { allItems, parseNote, splitLines } from './parser';
import type { ListItem, ParsedNote } from './types';

export type EditOp =
  | { kind: 'replaceLine'; id?: string; line: number; expect: string; text: string }
  | { kind: 'insertItems'; headings: string[]; createHeading: string; chain: string[]; lines: string[];
      /** Leave a blank line under the heading when the section is still empty. */
      gap?: boolean }
  | { kind: 'ensureMonthSection'; month: string };

export interface FileEdit { path: string; createIfMissing?: string; ops: EditOp[] }

export class EditConflictError extends Error {
  constructor(public path: string | undefined, public op: EditOp, message: string) {
    super(message);
    this.name = 'EditConflictError';
  }
}

const MONTH_HEADING_RE = /^\d{4}-\d{2}$/;

/**
 * Applies ops in order to `content`. Every line not targeted stays byte-identical; the original EOL
 * and the presence or absence of a final newline are kept (an empty file gains one).
 * Throws EditConflictError when a target can't be matched unambiguously.
 */
export function applyOps(content: string, ops: EditOp[]): string {
  const { lines: split, eol } = splitLines(content);
  const finalNewline = content === '' || split[split.length - 1] === '';
  const lines = content === '' ? [] : finalNewline ? split.slice(0, -1) : split;
  for (const op of ops) {
    const note = parseNote(lines.join('\n'));
    switch (op.kind) {
      case 'replaceLine':
        lines[findReplaceTarget(lines, note, op)] = op.text;
        break;
      case 'insertItems':
        insertItems(lines, note, op);
        break;
      case 'ensureMonthSection':
        ensureMonthSection(lines, note, op.month);
        break;
    }
  }
  return lines.join(eol) + (finalNewline ? eol : '');
}

function findReplaceTarget(lines: string[], note: ParsedNote, op: Extract<EditOp, { kind: 'replaceLine' }>): number {
  if (op.id !== undefined) {
    const hits = allItems(note).filter(i => i.id === op.id);
    if (hits.length !== 1) throw new EditConflictError(undefined, op, `Expected one line with id ^${op.id}, found ${hits.length}`);
    const hit = hits[0]!;
    if (hit.raw !== op.expect) throw new EditConflictError(undefined, op, `Line with id ^${op.id} has changed`);
    return hit.line;
  }
  if (lines[op.line] === op.expect) return op.line;
  const matches: number[] = [];
  lines.forEach((l, i) => { if (l === op.expect) matches.push(i); });
  if (matches.length !== 1) throw new EditConflictError(undefined, op, `Expected one line matching "${op.expect}", found ${matches.length}`);
  return matches[0]!;
}

function leadingWs(raw: string): string {
  return /^[ \t]*/.exec(raw)![0];
}

/** The file's indent unit: the first indented list line's leading whitespace, else a tab. */
function indentUnit(note: ParsedNote): string {
  const first = allItems(note).find(i => i.indent > 0);
  return first ? leadingWs(first.raw) : '\t';
}

function lastLineOf(item: ListItem): number {
  let last = item.line;
  for (const c of item.children) last = Math.max(last, lastLineOf(c));
  return last;
}

function isBlank(s: string | undefined): boolean {
  return s === undefined || s.trim() === '';
}

function appendHeading(lines: string[], text: string): number {
  if (lines.length > 0 && !isBlank(lines[lines.length - 1])) lines.push('');
  lines.push(`## ${text}`);
  return lines.length - 1;
}

/**
 * Comparison key for heading names: lowercase, letters and digits only, one
 * trailing "s" dropped. So "To-Dos", "TO DOS", "todo:" and "✅ Todos" all match
 * "Todos", while "2027-01" and "2027-02" stay distinct.
 */
export function headingKey(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').replace(/s$/, '');
}

function insertItems(lines: string[], note: ParsedNote, op: Extract<EditOp, { kind: 'insertItems' }>): void {
  const wanted = op.headings.map(headingKey);
  const unit = indentUnit(note);
  const heading = note.headings.find(h => wanted.includes(headingKey(h.text)));
  let start: number;
  let end: number;
  if (heading) {
    start = heading.line;
    const next = note.headings.find(h => h.line > heading.line && h.level <= heading.level);
    end = next ? next.line : lines.length;
  } else {
    start = appendHeading(lines, op.createHeading);
    end = lines.length;
  }

  // Walk the chain through the section's items.
  let group = note.items.filter(i => i.line > start && i.line < end);
  let parent: ListItem | null = null;
  let matched = 0;
  for (const text of op.chain) {
    const hit = group.find(i => !i.isTask && i.text === text.trim());
    if (!hit) break;
    parent = hit;
    group = hit.children;
    matched++;
  }

  let at: number;
  let sectionEmpty = false;
  if (parent) {
    at = lastLineOf(parent) + 1;
  } else {
    at = start + 1;
    for (let i = end - 1; i > start; i--) {
      if (!isBlank(lines[i])) { at = i + 1; break; }
    }
    sectionEmpty = at === start + 1;
  }

  const base = parent ? leadingWs(parent.raw) + unit : '';
  const out: string[] = op.gap && sectionEmpty ? [''] : [];
  const missing = op.chain.slice(matched);
  missing.forEach((text, k) => out.push(`${base}${unit.repeat(k)}- ${text.trim()}`));
  for (const l of op.lines) {
    const tabs = /^\t*/.exec(l)![0].length;
    out.push(base + unit.repeat(missing.length + tabs) + l.slice(tabs));
  }
  lines.splice(at, 0, ...out);
}

function ensureMonthSection(lines: string[], note: ParsedNote, month: string): void {
  const monthHeadings = note.headings.filter(h => h.level === 2 && MONTH_HEADING_RE.test(h.text));
  if (monthHeadings.some(h => h.text === month)) return;
  const after = monthHeadings.find(h => h.text > month);
  if (after) lines.splice(after.line, 0, `## ${month}`, '');
  else appendHeading(lines, month);
}
