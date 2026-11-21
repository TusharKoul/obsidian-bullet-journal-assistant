export type TaskState = 'open' | 'done' | 'migrated' | 'scheduled' | 'dropped' | 'other';

export const MARKER: Record<Exclude<TaskState, 'other'>, string> = {
  open: ' ',
  done: 'x',
  migrated: '>',
  scheduled: '<',
  dropped: '-',
};

export function stateOfMarker(marker: string): TaskState {
  for (const [state, m] of Object.entries(MARKER)) if (m === marker) return state as TaskState;
  return 'other';
}

export interface ListItem {
  /** 0-based line number. */
  line: number;
  /** Indent in columns; tab = 4. */
  indent: number;
  /** Line text without EOL. */
  raw: string;
  isTask: boolean;
  /** The char inside `[ ]`. */
  marker?: string;
  state?: TaskState;
  /** Content minus bullet/checkbox, revisit field and block id; trimmed. */
  text: string;
  /** Trailing block id without `^`. */
  id?: string;
  /** ISO date. */
  revisit?: string;
  children: ListItem[];
  parent: ListItem | null;
}

export interface Heading { line: number; level: number; text: string }

export interface ParsedNote { lines: string[]; eol: '\n' | '\r\n'; items: ListItem[]; headings: Heading[] }
