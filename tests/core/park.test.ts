import { collectDailyCandidates } from '../../src/core/collect';
import { applyOps } from '../../src/core/edits';
import { planMigration, type Candidate } from '../../src/core/migrate';
import type { ResolveProject } from '../../src/core/projects';
import { TaskIndex } from '../../src/core/taskIndex';
import { ctx } from '../support/ctx';

const PAGE = 'Projects/Project Abacus/Project Abacus.md';
const resolveProject: ResolveProject = t => (t === 'Project Abacus' ? PAGE : null);
const collect = (content: string, line: number): Candidate =>
  collectDailyCandidates({ dailyNotes: [{ path: 'D/2026-11-20.md', date: '2026-11-20', content }], monthly: null, today: '2026-11-21', startDate: '2026-11-01', resolveProject })
    .find(c => c.line === line)!;

const src = '- [[Project Abacus]]\n  - [ ] task 1\n    - [ ] sub open\n    - [x] sub done\n- [ ] bank ^t9999\n';
const projCand = collect(src, 1);
const plainCand = collect(src, 4);

const page = '---\ntype: project\n---\n# Abacus\n\n## todos\n- [ ] old ^t1111\n\n## Notes\nx\n';
test('appends under the tasks heading, matched case-insensitively', () => {
  const p = planMigration(src, projCand, { kind: 'park' }, ctx({ tasksHeadings: ['Tasks', 'Todos'] }));
  expect(p.edits[0]!.path).toBe(PAGE);
  expect(p.edits[0]!.createIfMissing).toBeUndefined();
  expect(applyOps(page, p.edits[0]!.ops)).toBe('---\ntype: project\n---\n# Abacus\n\n## todos\n- [ ] old ^t1111\n- [ ] task 1 ^t0000\n\t- [ ] sub open ^t0001\n\n## Notes\nx\n');
  expect(p.edits[1]!.path).toBe(projCand.path);
  expect(applyOps(src, p.edits[1]!.ops)).toBe('- [[Project Abacus]]\n  - [>] task 1 ^t0000\n    - [>] sub open ^t0001\n    - [x] sub done\n- [ ] bank ^t9999\n');
  expect(p.carried).toBeUndefined();
});
test('creates ## Tasks when the page has no tasks heading', () =>
  expect(applyOps('# Abacus\n', planMigration(src, projCand, { kind: 'park' }, ctx()).edits[0]!.ops)).toBe('# Abacus\n\n## Tasks\n\n- [ ] task 1 ^t0000\n\t- [ ] sub open ^t0001\n'));
test('keeps grouping below the project link', () => {
  const s = '- [[Area]]\n\t- [[Project Abacus]]\n\t\t- Q2\n\t\t\t- [ ] retro\n';
  const c = collect(s, 3);
  expect(c.chain).toEqual(['[[Area]]', '[[Project Abacus]]', 'Q2']);
  const op = planMigration(s, c, { kind: 'park' }, ctx()).edits[0]!.ops[0]!;
  expect(op).toMatchObject({ kind: 'insertItems', chain: ['Q2'], lines: ['- [ ] retro ^t0000'] });
});
test('an existing open copy on the page means no append', () => {
  const srcWithId = src.replace('task 1', 'task 1 ^t5555');
  const index = new TaskIndex();
  index.updateFile(PAGE, '## Tasks\n- [ ] task 1 ^t5555\n');
  index.updateFile('D/2026-11-20.md', srcWithId);
  const projCandWithId = collect(srcWithId, 1);
  const p = planMigration(srcWithId, projCandWithId, { kind: 'park' }, ctx({ index }));
  expect(p.edits).toHaveLength(1);
  expect(p.edits[0]!.path).toBe(projCandWithId.path);
  // The subtask has no copy on the page, so it stays open rather than being closed without a live copy.
  expect(applyOps(srcWithId, p.edits[0]!.ops)).toBe('- [[Project Abacus]]\n  - [>] task 1 ^t5555\n    - [ ] sub open\n    - [x] sub done\n- [ ] bank ^t9999\n');
});
test('park without a project throws', () => expect(() => planMigration(src, plainCand, { kind: 'park' }, ctx())).toThrow());
