import type { DateFormatter } from './dates';
import { dailyNotePath, parseDailyPath } from './paths';

export interface Rename { from: string; to: string }
export interface RenamePlan { renames: Rename[]; conflicts: Rename[] }

/**
 * Plans moving daily notes from `oldFormat` names to `newFormat` names. `paths` is every markdown path under the
 * daily folder. A rename whose target already exists, or that shares its target with another rename, is a conflict.
 */
export function planDailyRenames(paths: string[], folder: string, oldFormat: string, newFormat: string, fmt: DateFormatter): RenamePlan {
  const existing = new Set(paths);
  const candidates: Rename[] = [];
  for (const from of paths) {
    const date = parseDailyPath(from, folder, oldFormat, fmt);
    if (date === null) continue;
    const to = dailyNotePath(date, folder, newFormat, fmt);
    if (to !== from) candidates.push({ from, to });
  }
  const targetCount = new Map<string, number>();
  for (const c of candidates) targetCount.set(c.to, (targetCount.get(c.to) ?? 0) + 1);
  const plan: RenamePlan = { renames: [], conflicts: [] };
  for (const c of candidates) {
    const clash = existing.has(c.to) || targetCount.get(c.to)! > 1;
    (clash ? plan.conflicts : plan.renames).push(c);
  }
  return plan;
}
