import type { DateFormatter } from './dates';

function join(folder: string, rest: string): string {
  const f = folder.replace(/\/+$/, '');
  return f === '' ? rest : `${f}/${rest}`;
}

/** Path of the daily note for `iso`. The filename format may contain folders. */
export function dailyNotePath(iso: string, folder: string, filenameFormat: string, fmt: DateFormatter): string {
  return join(folder, `${fmt.format(iso, filenameFormat)}.md`);
}

/** The ISO date of a daily note path, or null if the path isn't a daily note under `folder`. */
export function parseDailyPath(path: string, folder: string, filenameFormat: string, fmt: DateFormatter): string | null {
  const f = folder.replace(/\/+$/, '');
  const prefix = f === '' ? '' : `${f}/`;
  if (!path.startsWith(prefix) || !path.endsWith('.md')) return null;
  const rest = path.slice(prefix.length, -'.md'.length);
  if (rest === '') return null;
  return fmt.parse(rest, filenameFormat);
}

/** Path of the monthly log for `month` (YYYY-MM). */
export function monthlyLogPath(month: string, folder: string): string {
  return join(folder, `${month}.md`);
}
