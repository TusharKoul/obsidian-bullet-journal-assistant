import { formatTask, setRevisit, setState, withId } from '../../src/core/taskLine';

test('setState changes only the marker', () => expect(setState('  * [ ] a ^t1234', 'migrated')).toBe('  * [>] a ^t1234'));
test('setState on numbered bullet and a non-task line', () => {
  expect(setState('1. [x] a', 'open')).toBe('1. [ ] a');
  expect(() => setState('- plain', 'done')).toThrow();
});
test('setRevisit inserts before the block id, replaces, removes', () => {
  expect(setRevisit('- [ ] p ^t9k2d', '2026-11-28')).toBe('- [ ] p [revisit:: 2026-11-28] ^t9k2d');
  expect(setRevisit('- [ ] p [revisit:: 2026-11-28] ^t9k2d', '2026-12-01')).toBe('- [ ] p [revisit:: 2026-12-01] ^t9k2d');
  expect(setRevisit('- [ ] p [revisit:: 2026-11-28] ^t9k2d', null)).toBe('- [ ] p ^t9k2d');
  expect(setRevisit('- [ ] p', '2026-11-28')).toBe('- [ ] p [revisit:: 2026-11-28]');
});
test('withId appends an id', () => expect(withId('- [ ] a', 't0abc')).toBe('- [ ] a ^t0abc'));
test('withId keeps an existing block id', () => expect(withId('- [ ] a ^abc-1', 't0abc')).toBe('- [ ] a ^abc-1'));
test('formatTask', () =>
  expect(formatTask('renew passport', { state: 'open', id: 't9k2d', revisit: '2026-11-28' }))
    .toBe('- [ ] renew passport [revisit:: 2026-11-28] ^t9k2d'));
test('formatTask without revisit', () => expect(formatTask('a', { state: 'migrated', id: 't1111' })).toBe('- [>] a ^t1111'));
