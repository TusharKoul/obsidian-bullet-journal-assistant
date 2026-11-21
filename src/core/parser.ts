import { stateOfMarker, type Heading, type ListItem, type ParsedNote } from './types';

export const LIST_RE = /^([ \t]*)([-*+]|\d+[.)])\s+(.*)$/;
const TASK_RE = /^\[(.)\](?:\s+(.*))?$/;
export const BLOCK_ID_RE = /\s\^([A-Za-z0-9-]+)\s*$/;
export const REVISIT_RE = /\[revisit::\s*(\d{4}-\d{2}-\d{2})\s*\]/;
export const HEADING_RE = /^(#{1,6})\s+(.*?)\s*$/;
const FENCE_RE = /^\s*(`{3,}|~{3,})/;

export function indentWidth(ws: string): number {
  let n = 0;
  for (const ch of ws) n += ch === '\t' ? 4 : 1;
  return n;
}

export function splitLines(content: string): { lines: string[]; eol: '\n' | '\r\n' } {
  return { lines: content.split(/\r?\n/), eol: content.includes('\r\n') ? '\r\n' : '\n' };
}

/** Returns the index of the closing `---` of a frontmatter block, or -1 if there is none. */
export function frontmatterEnd(lines: string[]): number {
  if (lines[0]?.trimEnd() !== '---') return -1;
  for (let i = 1; i < lines.length; i++) if (lines[i]!.trimEnd() === '---') return i;
  return -1;
}

function stripMeta(s: string): { text: string; id?: string; revisit?: string } {
  let rest = ` ${s}`;
  let id: string | undefined;
  const idm = BLOCK_ID_RE.exec(rest);
  if (idm) {
    id = idm[1];
    rest = rest.slice(0, idm.index);
  }
  let revisit: string | undefined;
  const rm = REVISIT_RE.exec(rest);
  if (rm) {
    revisit = rm[1];
    rest = rest.slice(0, rm.index) + rest.slice(rm.index + rm[0].length);
  }
  return { text: rest.replace(/\s+/g, ' ').trim(), id, revisit };
}

export function parseNote(content: string): ParsedNote {
  const { lines, eol } = splitLines(content);
  const items: ListItem[] = [];
  const headings: Heading[] = [];
  let stack: ListItem[] = [];
  let fence: string | null = null;
  const start = frontmatterEnd(lines) + 1;

  for (let i = start; i < lines.length; i++) {
    const raw = lines[i]!;
    const fm = FENCE_RE.exec(raw);
    if (fence !== null) {
      // CommonMark: a closing fence uses the same char, is at least as long, and has nothing after it.
      if (fm && fm[1]![0] === fence[0] && fm[1]!.length >= fence.length && raw.slice(fm[0].length).trim() === '') fence = null;
      continue;
    }
    if (fm) {
      fence = fm[1]!;
      if (!/^\s/.test(raw)) stack = [];
      continue;
    }
    const hm = HEADING_RE.exec(raw);
    if (hm) {
      headings.push({ line: i, level: hm[1]!.length, text: hm[2]! });
      stack = [];
      continue;
    }
    const lm = LIST_RE.exec(raw);
    if (!lm) {
      if (raw.trim() !== '' && !/^\s/.test(raw)) stack = [];
      continue;
    }
    const indent = indentWidth(lm[1]!);
    const rest = lm[3]!;
    const tm = TASK_RE.exec(rest);
    const meta = stripMeta(tm ? (tm[2] ?? '') : rest);
    while (stack.length && stack[stack.length - 1]!.indent >= indent) stack.pop();
    const parent = stack[stack.length - 1] ?? null;
    const item: ListItem = {
      line: i,
      indent,
      raw,
      isTask: !!tm,
      text: meta.text,
      children: [],
      parent,
    };
    if (tm) {
      item.marker = tm[1]!;
      item.state = stateOfMarker(tm[1]!);
    }
    if (meta.id !== undefined) item.id = meta.id;
    if (meta.revisit !== undefined) item.revisit = meta.revisit;
    (parent ? parent.children : items).push(item);
    stack.push(item);
  }
  return { lines, eol, items, headings };
}

/** All items in document order. */
export function allItems(note: ParsedNote): ListItem[] {
  const out: ListItem[] = [];
  const walk = (list: ListItem[]) => {
    for (const it of list) {
      out.push(it);
      walk(it.children);
    }
  };
  walk(note.items);
  return out;
}

/** A task with no task ancestor. */
export function isTopLevelTask(item: ListItem): boolean {
  if (!item.isTask) return false;
  for (let p = item.parent; p; p = p.parent) if (p.isTask) return false;
  return true;
}

/** Texts of all non-task ancestors, root first. */
export function chainOf(item: ListItem): string[] {
  const chain: string[] = [];
  for (let p = item.parent; p; p = p.parent) if (!p.isTask) chain.unshift(p.text);
  return chain;
}

export function itemAt(note: ParsedNote, line: number): ListItem | undefined {
  return allItems(note).find(i => i.line === line);
}
