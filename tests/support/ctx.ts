import { DEFAULT_TEMPLATES } from '../../src/core/defaults';
import type { MigrationContext } from '../../src/core/migrate';
import { TaskIndex } from '../../src/core/taskIndex';
import { renderTemplate } from '../../src/core/template';
import { testFormatter } from './momentFormatter';

/** A MigrationContext for tests. `newId` yields t0000, t0001, … */
export function ctx(over: { monthly?: string; future?: string; tasksHeadings?: string[]; index?: TaskIndex } = {}): MigrationContext {
  const index = over.index ?? new TaskIndex();
  let n = 0;
  return {
    paths: { monthly: over.monthly ?? 'M/2026-11.md', future: over.future ?? 'J/Future Log.md' },
    createContent: {
      monthly: renderTemplate(DEFAULT_TEMPLATES.monthly, { date: '2026-11-01' }, { tasks: [], projects: [], future: [] }, testFormatter),
      future: renderTemplate(DEFAULT_TEMPLATES.future, { date: '2026-11-01' }, {}, testFormatter),
    },
    newId: () => `t${(n++).toString(36).padStart(4, '0')}`,
    copiesOf: (id) => index.copiesOf(id),
    tasksHeadings: over.tasksHeadings ?? ['Tasks', 'Todos'],
  };
}
