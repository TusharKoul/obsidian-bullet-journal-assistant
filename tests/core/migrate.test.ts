import { collectDailyCandidates, tasksFromNote } from '../../src/core/collect';
import { applyOps, EditConflictError } from '../../src/core/edits';
import { planMigration } from '../../src/core/migrate';
import { TaskIndex } from '../../src/core/taskIndex';
import { ctx } from '../support/ctx';

const src = '- [[Project Abacus]]\n  - [ ] task 1\n    - [ ] sub open\n    - [x] sub done\n- [ ] bank ^t9999\n';
const cand = (line: number) => collectDailyCandidates({ dailyNotes: [{ path: 'D/2026-11-20.md', date: '2026-11-20', content: src }], monthly: null, today: '2026-11-21', startDate: '2026-11-01' }).find(c => c.line === line)!;

test('today: marks source migrated, assigns ids, copies open subtasks only', () => {
  const p = planMigration(src, cand(1), { kind: 'today' }, ctx());
  expect(p.carried).toEqual({ chain: ['[[Project Abacus]]'], lines: ['- [ ] task 1 ^t0000', '\t- [ ] sub open ^t0001'] });
  expect(applyOps(src, p.edits[0]!.ops)).toBe('- [[Project Abacus]]\n  - [>] task 1 ^t0000\n    - [>] sub open ^t0001\n    - [x] sub done\n- [ ] bank ^t9999\n');
});
test('subtasks under a closed subtask are not copied', () => {
  const s = '- [ ] p ^t1\n\t- [x] closed ^t2\n\t\t- [ ] under closed ^t3\n\t- [ ] open ^t4\n\t\t- [ ] deep ^t5\n';
  const c = tasksFromNote({ path: 'D/2026-11-20.md', date: '2026-11-20', content: s }, false)[0]!;
  expect(planMigration(s, c, { kind: 'today' }, ctx()).carried!.lines).toEqual(['- [ ] p ^t1', '\t- [ ] open ^t4', '\t\t- [ ] deep ^t5']);
});
test('month: inserts under Tasks with revisit, creating the log', () => {
  const p = planMigration(src, cand(4), { kind: 'month', revisit: '2026-11-28' }, ctx());
  expect(p.edits[0]).toMatchObject({ path: 'M/2026-11.md', createIfMissing: expect.any(String) as string,
    ops: [{ kind: 'insertItems', headings: ['Tasks'], chain: [], lines: ['- [ ] bank [revisit:: 2026-11-28] ^t9999'] }] });
});
test('month: a task already in the monthly log only changes its revisit date', () => {
  const m = '## Tasks\n- [ ] bank [revisit:: 2026-11-20] ^t9999\n';
  const c = tasksFromNote({ path: 'M/2026-11.md', date: '2026-11-01', content: m }, true)[0]!;
  const p = planMigration(m, c, { kind: 'month', revisit: '2026-11-28' }, ctx());
  expect(p.edits).toHaveLength(1);
  expect(applyOps(m, p.edits[0]!.ops)).toBe('## Tasks\n- [ ] bank [revisit:: 2026-11-28] ^t9999\n');
});
test('month: an existing open monthly copy is updated, not duplicated', () => {
  const index = new TaskIndex();
  const m = '## Tasks\n- [ ] bank [revisit:: 2026-11-20] ^t9999\n';
  index.updateFile('M/2026-11.md', m);
  index.updateFile('D/2026-11-20.md', src);
  const p = planMigration(src, cand(4), { kind: 'month', revisit: '2026-11-28' }, ctx({ index }));
  expect(p.edits.flatMap(e => e.ops).some(o => o.kind === 'insertItems')).toBe(false);
  expect(p.edits.map(e => e.path)).toEqual(['M/2026-11.md', 'D/2026-11-20.md']);
  expect(p.edits[0]!.ops).toHaveLength(1);
  expect(applyOps(m, p.edits[0]!.ops)).toBe('## Tasks\n- [ ] bank [revisit:: 2026-11-28] ^t9999\n');
  expect(applyOps(src, p.edits[1]!.ops)).toContain('- [>] bank ^t9999');
});
test('month with null revisit writes no revisit field', () =>
  expect(planMigration(src, cand(4), { kind: 'month', revisit: null }, ctx()).edits[0]!.ops[0]).toMatchObject({ lines: ['- [ ] bank ^t9999'] }));
test('future: month section plus scheduled markers', () => {
  const p = planMigration(src, cand(1), { kind: 'future', month: '2027-01' }, ctx());
  expect(p.edits[0]!.ops.map(o => o.kind)).toEqual(['ensureMonthSection', 'insertItems']);
  expect(applyOps(src, p.edits[1]!.ops)).toContain('  - [<] task 1 ^t0000\n    - [<] sub open ^t0001');
});
test('done applies to every open copy and never touches history', () => {
  const index = new TaskIndex();
  index.updateFile('D/2026-11-20.md', src);
  index.updateFile('P/Abacus.md', '- [ ] bank ^t9999\n');
  index.updateFile('D/2026-11-10.md', '- [>] bank ^t9999\n');
  const p = planMigration(src, cand(4), { kind: 'done' }, ctx({ index }));
  expect(p.edits.map(e => e.path)).toEqual(['P/Abacus.md', 'D/2026-11-20.md']);
  expect(p.edits[0]!.ops[0]).toMatchObject({ id: 't9999', text: '- [x] bank ^t9999' });
});
test('done keeps a foreign block id', () => {
  const s = '- [ ] call ^abc-1\n';
  const c = tasksFromNote({ path: 'D/2026-11-20.md', date: '2026-11-20', content: s }, false)[0]!;
  expect(applyOps(s, planMigration(s, c, { kind: 'done' }, ctx()).edits[0]!.ops)).toBe('- [x] call ^abc-1\n');
});
test('drop marks [-]', () => expect(planMigration(src, cand(4), { kind: 'drop' }, ctx()).edits.slice(-1)[0]!.ops[0]).toMatchObject({ text: '- [-] bank ^t9999' }));
test('skip returns no edits', () => expect(planMigration(src, cand(4), { kind: 'skip' }, ctx())).toEqual({ edits: [] }));
test('destination edits precede source edits', () => {
  for (const d of [{ kind: 'month', revisit: '2026-11-28' }, { kind: 'future', month: '2027-01' }] as const)
    expect(planMigration(src, cand(4), d, ctx()).edits.slice(-1)[0]!.path).toBe('D/2026-11-20.md');
});
test('throws when the source line changed', () =>
  expect(() => planMigration(src.replace('bank', 'bank!'), cand(4), { kind: 'today' }, ctx())).toThrow(EditConflictError));
test('month and future copies leave a blank line under the heading', () => {
  const month = planMigration(src, cand(4), { kind: 'month', revisit: null }, ctx());
  expect(applyOps('# Nov\n\n## Tasks\n\n\n## Projects\n', month.edits[0]!.ops)).toBe('# Nov\n\n## Tasks\n\n- [ ] bank ^t9999\n\n\n## Projects\n');
  const future = planMigration(src, cand(4), { kind: 'future', month: '2027-01' }, ctx());
  expect(applyOps('# Future Log\n', future.edits[0]!.ops)).toBe('# Future Log\n\n## 2027-01\n\n- [ ] bank ^t9999\n');
});
