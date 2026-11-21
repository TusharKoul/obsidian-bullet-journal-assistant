import { migrationCount, TaskIndex } from '../../src/core/taskIndex';

const idx = new TaskIndex();
beforeEach(() => {
  idx.updateFile('D/1.md', '- [>] a ^t1111\n\t- [>] s ^t2222\n');
  idx.updateFile('D/2.md', '- [>] a ^t1111\n');
  idx.updateFile('M/11.md', '- [ ] a [revisit:: 2026-11-28] ^t1111\n');
});
test('copiesOf lists every file in path order', () =>
  expect(idx.copiesOf('t1111').map(c => [c.path, c.state])).toEqual([['D/1.md', 'migrated'], ['D/2.md', 'migrated'], ['M/11.md', 'open']]));
test('subtasks are indexed', () => expect(idx.ids()).toContain('t2222'));
test('update replaces a file, remove and rename', () => {
  idx.updateFile('D/2.md', 'nothing');
  idx.renameFile('M/11.md', 'M/Nov.md');
  idx.removeFile('D/1.md');
  expect(idx.copiesOf('t1111').map(c => c.path)).toEqual(['M/Nov.md']);
});
test('migrationCount counts migrated and scheduled', () => expect(migrationCount(idx.copiesOf('t1111'))).toBe(2));
test('statesIn maps ids to states for one file', () =>
  expect([...idx.statesIn('D/1.md')]).toEqual([['t1111', 'migrated'], ['t2222', 'migrated']]));
