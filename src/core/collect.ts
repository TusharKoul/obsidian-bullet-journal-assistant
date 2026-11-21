import type { Candidate } from './migrate';
import { allItems, chainOf, isTopLevelTask, parseNote } from './parser';
import { findProject, type ResolveProject } from './projects';

export interface NoteInput { path: string; date: string; content: string }

/**
 * Open top-level tasks of one note. `sourceDate` is the note's date, or, for a
 * monthly-log task with a revisit date, that date.
 */
export function tasksFromNote(note: NoteInput, inMonthlyLog: boolean, resolveProject?: ResolveProject): Candidate[] {
  const out: Candidate[] = [];
  for (const it of allItems(parseNote(note.content))) {
    if (!isTopLevelTask(it) || it.state !== 'open') continue;
    const c: Candidate = {
      path: note.path, line: it.line, raw: it.raw, text: it.text, chain: chainOf(it),
      sourceDate: inMonthlyLog && it.revisit ? it.revisit : note.date, inMonthlyLog,
    };
    if (it.id !== undefined) c.id = it.id;
    if (it.revisit !== undefined) c.revisit = it.revisit;
    if (resolveProject) {
      const p = findProject(c.chain, note.path, resolveProject);
      if (p) c.project = { target: p.target, path: p.path };
    }
    out.push(c);
  }
  return out;
}

function byDateThenLine(a: Candidate, b: Candidate): number {
  return a.sourceDate.localeCompare(b.sourceDate) || a.line - b.line || a.path.localeCompare(b.path);
}

/** Master Decision 6: sorted by source date then line; one candidate per id, the earliest. */
export function dedupeCandidates(cs: Candidate[]): Candidate[] {
  const seen = new Set<string>();
  const out: Candidate[] = [];
  for (const c of [...cs].sort(byDateThenLine)) {
    if (c.id !== undefined) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
    }
    out.push(c);
  }
  return out;
}

/** Spec §8 step 3: daily notes in [startDate, today), plus monthly-log tasks whose revisit is due. */
export function collectDailyCandidates(input: { dailyNotes: NoteInput[]; monthly: NoteInput | null; today: string; startDate: string; resolveProject?: ResolveProject }): Candidate[] {
  const cs: Candidate[] = [];
  for (const note of input.dailyNotes) {
    if (note.date >= input.startDate && note.date < input.today) cs.push(...tasksFromNote(note, false, input.resolveProject));
  }
  if (input.monthly) {
    cs.push(...tasksFromNote(input.monthly, true, input.resolveProject).filter(c => c.revisit !== undefined && c.revisit <= input.today));
  }
  return dedupeCandidates(cs);
}
