import type { FileEdit } from './edits';
import type { TaskState } from './types';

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
