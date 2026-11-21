import { moment as obsidianMoment } from 'obsidian';
import type momentType from 'moment';
import type { DateFormatter } from '../core';

// Obsidian's typings export moment as a namespace; it is the callable moment at runtime.
const moment = obsidianMoment as unknown as typeof momentType;

/** DateFormatter backed by Obsidian's bundled moment; parsing is strict. */
export const momentFormatter: DateFormatter = {
  format: (iso, fmt) => moment(iso, 'YYYY-MM-DD', true).format(fmt),
  parse: (text, fmt) => {
    const m = moment(text, fmt, true);
    return m.isValid() ? m.format('YYYY-MM-DD') : null;
  },
};

/** Today's local date as YYYY-MM-DD. */
export function todayIso(): string {
  return moment().format('YYYY-MM-DD');
}
