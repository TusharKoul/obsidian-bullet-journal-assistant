import { Notice } from 'obsidian';
import {
  addDays, addMonths, availableChoices, carriedEdit, collectDailyCandidates, createIdSource, dailyNotePath, EditConflictError,
  migrationCount, monthlyLogPath, monthOf, parseDailyPath, renderCarried, renderTemplate, ReviewSession,
  type Candidate, type Decision, type MigrationContext, type NoteInput,
} from '../core';
import { momentFormatter, todayIso } from './dates';
import type BulletJournalPlugin from './main';
import { TaskReviewModal, type ReviewOption, type ReviewRow } from './modals/TaskReviewModal';
import { loadTemplate } from './templates';

export type CommitPlan = ReturnType<ReviewSession['commitPlan']>;

let active = false;

const errText = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Today's path, plus the daily notes in [startDate, today) and the current monthly log, read from the vault. */
export async function collectFromVault(plugin: BulletJournalPlugin, today: string): Promise<{ candidates: Candidate[]; contents: Map<string, string> }> {
  const s = plugin.settings;
  const startDate = s.startDate ?? today;
  const contents = new Map<string, string>();
  const dailyNotes: NoteInput[] = [];
  for (const f of plugin.vault.markdownFilesUnder(s.dailyFolder)) {
    const date = parseDailyPath(f.path, s.dailyFolder, s.dailyFilenameFormat, momentFormatter);
    if (date === null || date < startDate || date >= today) continue;
    const content = await plugin.vault.read(f.path);
    if (content === null) continue;
    contents.set(f.path, content);
    dailyNotes.push({ path: f.path, date, content });
  }
  const monthlyPath = monthlyLogPath(monthOf(today), s.monthlyFolder);
  const monthlyContent = await plugin.vault.read(monthlyPath);
  let monthly: NoteInput | null = null;
  if (monthlyContent !== null) {
    contents.set(monthlyPath, monthlyContent);
    monthly = { path: monthlyPath, date: `${monthOf(today)}-01`, content: monthlyContent };
  }
  return { candidates: collectDailyCandidates({ dailyNotes, monthly, today, startDate, resolveProject: plugin.projects.resolve }), contents };
}

async function migrationContext(plugin: BulletJournalPlugin, today: string): Promise<MigrationContext> {
  const s = plugin.settings;
  const month = monthOf(today);
  const vars = { date: `${month}-01` };
  const index = plugin.indexService.index;
  return {
    paths: { monthly: monthlyLogPath(month, s.monthlyFolder), future: s.futureLogPath },
    createContent: {
      monthly: renderTemplate(await loadTemplate('monthly', s, plugin.vault), vars, { tasks: [], projects: [], future: [] }, momentFormatter),
      future: renderTemplate(await loadTemplate('future', s, plugin.vault), vars, {}, momentFormatter),
    },
    newId: createIdSource(new Set(index.ids())),
    copiesOf: (id) => index.copiesOf(id),
    tasksHeadings: s.projectTasksHeadings,
  };
}

function rowFor(plugin: BulletJournalPlugin, c: Candidate, today: string): ReviewRow {
  const n = c.id === undefined ? 0 : migrationCount(plugin.indexService.index.copiesOf(c.id));
  const next = addMonths(monthOf(today), 1);
  const all: Record<Decision['kind'], ReviewOption> = {
    skip: { id: 'skip', label: 'Skip for now' },
    today: { id: 'today', label: 'Today' },
    month: { id: 'month', label: 'This month', picker: { kind: 'date', initial: addDays(today, plugin.settings.revisitDelayDays), min: today } },
    future: { id: 'future', label: 'Future', picker: { kind: 'month', initial: next, min: next } },
    park: { id: 'park', label: `Park in ${c.project?.target ?? 'project'}` },
    done: { id: 'done', label: 'Done' },
    drop: { id: 'drop', label: 'Drop' },
  };
  // Skip comes first because it's the default; the rest follow availableChoices (spec §8 step 4).
  const options = [all.skip, ...availableChoices(c, 'daily').filter((k) => k !== 'skip').map((k) => all[k])];
  return {
    title: c.chain.length ? `${c.chain.join(' → ')} → ${c.text}` : c.text,
    subtitle: `from ${c.sourceDate}${n > 0 ? ` · migrated ${n}×` : ''}`,
    options,
    initial: 'skip',
  };
}

function toDecision(choiceId: string, value?: string): Decision {
  switch (choiceId) {
    case 'month': return { kind: 'month', revisit: value ?? null };
    case 'future': return { kind: 'future', month: value! };
    case 'today': case 'park': case 'done': case 'drop': case 'skip': return { kind: choiceId };
    default: throw new Error(`Unknown choice ${choiceId}`);
  }
}

/**
 * Spec §8 steps 3–6. Resolves once the review is closed and its edits are written.
 * Without `candidates`, collects them from the daily notes in [startDate, today) and the current monthly log.
 */
export async function runDailyReview(plugin: BulletJournalPlugin, opts: { candidates?: Candidate[]; ensureToday: boolean; openTodayAfter: boolean }): Promise<void> {
  if (active) {
    new Notice('Bullet Journal: a review is already open.');
    return;
  }
  active = true;
  try {
    await plugin.indexService.ready;
    const today = todayIso();
    let candidates = opts.candidates;
    let contents: Map<string, string>;
    if (candidates) {
      contents = new Map();
      for (const p of new Set(candidates.map((c) => c.path))) {
        const text = await plugin.vault.read(p);
        if (text !== null) contents.set(p, text);
      }
    } else {
      ({ candidates, contents } = await collectFromVault(plugin, today));
    }
    if (candidates.length === 0) {
      if (!opts.ensureToday) new Notice('Bullet Journal: no unresolved tasks.');
      await commitReview(plugin, { carried: [], edits: [], groups: [] }, opts.ensureToday);
      if (opts.openTodayAfter) await openTodayNote(plugin, today);
      return;
    }
    const session = new ReviewSession(candidates, contents, await migrationContext(plugin, today));
    await new Promise<void>((resolve) => {
      new TaskReviewModal(plugin.app, 'Review unresolved tasks', candidates.map((c) => rowFor(plugin, c, today)), (picks) => {
        void (async () => {
          try {
            // Dismissed: nothing is decided, so every task stays open. Today's note is still created when asked for.
            for (const p of picks ?? []) {
              const cand = session.current;
              try {
                session.decide(toDecision(p.id, p.value));
              } catch (err) {
                if (!(err instanceof EditConflictError)) console.error('Bullet Journal: planning failed', err);
                new Notice(`Bullet Journal: couldn't update ${cand?.path ?? 'the note'}: it changed during the review. That task stays open.`);
              }
            }
            await commitReview(plugin, session.commitPlan(), opts.ensureToday);
            if (opts.openTodayAfter) await openTodayNote(plugin, today);
          } catch (err) {
            console.error('Bullet Journal: committing the review failed', err);
            new Notice(`Bullet Journal: saving the review failed: ${errText(err)}`);
          } finally {
            resolve();
          }
        })();
      }).open();
    });
  } catch (err) {
    console.error('Bullet Journal: daily review failed', err);
    new Notice(`Bullet Journal: the review failed: ${errText(err)}`);
  } finally {
    active = false;
  }
}

async function openTodayNote(plugin: BulletJournalPlugin, today: string): Promise<void> {
  const s = plugin.settings;
  const path = dailyNotePath(today, s.dailyFolder, s.dailyFilenameFormat, momentFormatter);
  if (plugin.vault.exists(path)) await plugin.vault.open(path);
}

/**
 * Master Decision 3. Writes carried blocks into today's note first, then each decision's edits in order.
 * Within a decision, the first failed edit skips the rest, so a source is never marked without its copy.
 */
export async function commitReview(plugin: BulletJournalPlugin, plan: CommitPlan, ensureToday: boolean): Promise<void> {
  const s = plugin.settings;
  const today = todayIso();
  const todayPath = dailyNotePath(today, s.dailyFolder, s.dailyFilenameFormat, momentFormatter);
  const touched = new Set<string>();
  try {
    if (!plugin.vault.exists(todayPath) && (ensureToday || plan.carried.length > 0)) {
      const tpl = await loadTemplate('daily', s, plugin.vault);
      await plugin.vault.create(todayPath, renderTemplate(tpl, { date: today }, { carried: renderCarried(plan.carried) }, momentFormatter));
      touched.add(todayPath);
    } else if (plan.carried.length > 0) {
      await plugin.vault.applyFileEdit(carriedEdit(todayPath, plan.carried));
      touched.add(todayPath);
    }
  } catch (err) {
    console.error('Bullet Journal: writing carried tasks failed', err);
    new Notice(`Bullet Journal: couldn't add carried tasks to ${todayPath}: ${errText(err)}. No notes were changed.`);
    return;
  }
  for (const group of plan.groups) {
    for (const e of group) {
      try {
        await plugin.vault.applyFileEdit(e);
        touched.add(e.path);
      } catch (err) {
        if (err instanceof EditConflictError) {
          new Notice(`Bullet Journal: couldn't update ${err.path ?? e.path}: it changed during the review. That task stays open.`);
        } else {
          console.error('Bullet Journal: edit failed', err);
          new Notice(`Bullet Journal: couldn't update ${e.path}: ${errText(err)}. That task stays open.`);
        }
        break;
      }
    }
  }
  await Promise.all([...touched].map((p) => plugin.indexService.refresh(p)));
}
