/** Formats and parses dates. Core passes ISO strings (`YYYY-MM-DD`); the plugin implements this with Obsidian's moment. */
export interface DateFormatter {
  format(iso: string, fmt: string): string;
  /** Strict parse; returns an ISO date or null. */
  parse(text: string, fmt: string): string | null;
}

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_RE = /^(\d{4})-(\d{2})$/;

function toUtc(iso: string): Date {
  const m = ISO_RE.exec(iso);
  if (!m) throw new Error(`Not an ISO date: ${iso}`);
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

function fromUtc(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function isIsoDate(s: string): boolean {
  const m = ISO_RE.exec(s);
  if (!m) return false;
  return fromUtc(new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))) === s;
}

export function addDays(iso: string, n: number): string {
  const d = toUtc(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return fromUtc(d);
}

export function monthOf(iso: string): string {
  return iso.slice(0, 7);
}

export function addMonths(month: string, n: number): string {
  const m = MONTH_RE.exec(month);
  if (!m) throw new Error(`Not a YYYY-MM month: ${month}`);
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1 + n, 1));
  return fromUtc(d).slice(0, 7);
}
