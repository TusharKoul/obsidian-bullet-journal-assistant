// Settings data model. No 'obsidian' import, so it can be unit-tested.
import { isIsoDate } from '../core/dates';

export type TemplateKind = 'daily' | 'monthly' | 'future' | 'project';

export interface BujoSettings {
  dailyFolder: string;
  monthlyFolder: string;
  futureLogPath: string;
  projectsFolder: string;
  templatesFolder: string;
  dailyFilenameFormat: string;
  titleDateFormat: string;
  /** '' = built-in template. */
  templateOverrides: Record<TemplateKind, string>;
  projectTasksHeadings: string[];
  revisitDelayDays: number;
  startDate: string | null;
  importDateFormats: string[];
  autoMonthlyReview: boolean;
  completionSync: boolean;
}

export const DEFAULT_SETTINGS: BujoSettings = Object.freeze({
  dailyFolder: 'Journal/Daily',
  monthlyFolder: 'Journal/Monthly',
  futureLogPath: 'Journal/Future Log.md',
  projectsFolder: 'Projects',
  templatesFolder: 'Journal/Templates',
  dailyFilenameFormat: 'YYYY-MM-DD',
  titleDateFormat: 'dddd, D MMMM YYYY',
  templateOverrides: Object.freeze({ daily: '', monthly: '', future: '', project: '' }),
  projectTasksHeadings: Object.freeze(['Tasks', 'Task', 'Todos', 'Todo']) as unknown as string[],
  revisitDelayDays: 7,
  startDate: null,
  importDateFormats: Object.freeze(['YYYY-MM-DD']) as unknown as string[],
  autoMonthlyReview: true,
  completionSync: true,
}) as BujoSettings;

function freshDefaults(): BujoSettings {
  return {
    ...DEFAULT_SETTINGS,
    templateOverrides: { ...DEFAULT_SETTINGS.templateOverrides },
    projectTasksHeadings: [...DEFAULT_SETTINGS.projectTasksHeadings],
    importDateFormats: [...DEFAULT_SETTINGS.importDateFormats],
  };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStringList = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

/** Shallow-merges known keys (deep for templateOverrides); values of the wrong type are ignored. */
export function mergeSettings(saved: unknown): BujoSettings {
  const out = freshDefaults();
  if (!isRecord(saved)) return out;
  const target = out as unknown as Record<string, unknown>;
  for (const key of Object.keys(out) as (keyof BujoSettings)[]) {
    const v = saved[key];
    if (v === undefined) continue;
    const def = out[key];
    if (key === 'templateOverrides') {
      if (!isRecord(v)) continue;
      for (const k of Object.keys(out.templateOverrides) as TemplateKind[]) {
        if (typeof v[k] === 'string') out.templateOverrides[k] = v[k] as string;
      }
    } else if (key === 'startDate') {
      if (v === null || (typeof v === 'string' && isIsoDate(v))) out.startDate = v;
    } else if (Array.isArray(def)) {
      if (isStringList(v)) target[key] = [...v];
    } else if (key === 'revisitDelayDays') {
      if (typeof v === 'number' && Number.isFinite(v)) out.revisitDelayDays = v;
    } else if (typeof v === typeof def) {
      target[key] = v;
    }
  }
  return out;
}

/** '' → null; a bare name resolves inside the templates folder; '.md' is added if missing. */
export function resolveTemplatePath(override: string, templatesFolder: string): string | null {
  const o = override.trim();
  if (o === '') return null;
  const withExt = o.toLowerCase().endsWith('.md') ? o : `${o}.md`;
  if (withExt.includes('/')) return withExt;
  const folder = templatesFolder.replace(/\/+$/, '');
  return folder === '' ? withExt : `${folder}/${withExt}`;
}
