import { BLOCK_ID_RE } from './parser';
import { MARKER, type TaskState } from './types';

type Settable = Exclude<TaskState, 'other'>;

const CHECKBOX_RE = /^([ \t]*(?:[-*+]|\d+[.)])\s+\[)(.)(\])/;
const REVISIT_FIELD_RE = /\s*\[revisit::\s*\d{4}-\d{2}-\d{2}\s*\]/;

/** Changes only the checkbox marker char. */
export function setState(raw: string, state: Settable): string {
  if (!CHECKBOX_RE.test(raw)) throw new Error(`Not a task line: ${raw}`);
  return raw.replace(CHECKBOX_RE, (_m, a: string, _c: string, b: string) => a + MARKER[state] + b);
}

/** Sets, replaces or (with null) removes the `[revisit:: …]` field, keeping it before the block id. */
export function setRevisit(raw: string, iso: string | null): string {
  const stripped = raw.replace(REVISIT_FIELD_RE, '');
  if (iso === null) return stripped;
  const field = ` [revisit:: ${iso}]`;
  const m = BLOCK_ID_RE.exec(stripped);
  if (m) return stripped.slice(0, m.index) + field + stripped.slice(m.index);
  return stripped.trimEnd() + field;
}

/** Appends ` ^id` unless the line already ends in a block id. */
export function withId(raw: string, id: string): string {
  if (BLOCK_ID_RE.test(raw)) return raw;
  return `${raw.trimEnd()} ^${id}`;
}

/** An unindented task line with a `- ` bullet. */
export function formatTask(text: string, o: { state: Settable; id: string; revisit?: string | null }): string {
  let s = `- [${MARKER[o.state]}] ${text}`;
  if (o.revisit) s += ` [revisit:: ${o.revisit}]`;
  return `${s} ^${o.id}`;
}
