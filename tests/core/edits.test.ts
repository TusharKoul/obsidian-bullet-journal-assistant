import { applyOps, EditConflictError, headingKey } from '../../src/core/edits';

test('replaceLine by id finds a moved line', () =>
  expect(applyOps('x\n- [ ] a ^t1111\n', [{ kind: 'replaceLine', id: 't1111', line: 0, expect: '- [ ] a ^t1111', text: '- [>] a ^t1111' }]))
    .toBe('x\n- [>] a ^t1111\n'));
test('throws on id match with changed text', () =>
  expect(() => applyOps('- [ ] a edited ^t1111\n', [{ kind: 'replaceLine', id: 't1111', line: 0, expect: '- [ ] a ^t1111', text: '- [>] a ^t1111' }]))
    .toThrow(EditConflictError));
test('replaceLine without id falls back to a unique expect match, else throws', () => {
  expect(applyOps('new\n- [ ] a\n', [{ kind: 'replaceLine', line: 0, expect: '- [ ] a', text: '- [ ] a ^t2222' }])).toBe('new\n- [ ] a ^t2222\n');
  expect(() => applyOps('- [ ] a\n- [ ] a\n', [{ kind: 'replaceLine', line: 5, expect: '- [ ] a', text: 'z' }])).toThrow(EditConflictError);
});
test('replaceLine by id throws when the id is missing or duplicated', () => {
  const op = { kind: 'replaceLine' as const, id: 't1', line: 0, expect: '- [ ] a ^t1', text: '- [x] a ^t1' };
  expect(() => applyOps('- [ ] a\n', [op])).toThrow(EditConflictError);
  expect(() => applyOps('- [ ] a ^t1\n- [ ] a ^t1\n', [op])).toThrow(EditConflictError);
});
const monthly = '## Tasks\n- [[Project Abacus]]\n  - [ ] a ^t1111\n\n## Projects\n';
test('insertItems appends into an existing chain group with detected indent', () =>
  expect(applyOps(monthly, [{ kind: 'insertItems', headings: ['Tasks'], createHeading: 'Tasks', chain: ['[[Project Abacus]]'], lines: ['- [ ] b ^t2222', '\t- [ ] sub ^t3333'] }]))
    .toBe('## Tasks\n- [[Project Abacus]]\n  - [ ] a ^t1111\n  - [ ] b ^t2222\n    - [ ] sub ^t3333\n\n## Projects\n'));
test('insertItems creates a missing chain item', () =>
  expect(applyOps('## Tasks\n- [ ] x ^t1\n', [{ kind: 'insertItems', headings: ['tasks'], createHeading: 'Tasks', chain: ['Errands'], lines: ['- [ ] bank ^t2'] }]))
    .toBe('## Tasks\n- [ ] x ^t1\n- Errands\n\t- [ ] bank ^t2\n'));
test('insertItems creates the heading when missing', () =>
  expect(applyOps('# Day\ntext\n', [{ kind: 'insertItems', headings: ['Carried over'], createHeading: 'Carried over', chain: [], lines: ['- [ ] a ^t1'] }]))
    .toBe('# Day\ntext\n\n## Carried over\n- [ ] a ^t1\n'));
test('insertItems with empty chain goes after the section heading, before trailing blanks', () =>
  expect(applyOps('# Day\n\n## Carried over\n\n## Notes\nx\n', [{ kind: 'insertItems', headings: ['Carried over'], createHeading: 'Carried over', chain: [], lines: ['- [ ] a ^t1'] }]))
    .toBe('# Day\n\n## Carried over\n- [ ] a ^t1\n\n## Notes\nx\n'));
test('insertItems matches a partial chain and creates the rest', () =>
  expect(applyOps('## Tasks\n- Home\n  - [ ] x ^t1\n', [{ kind: 'insertItems', headings: ['Tasks'], createHeading: 'Tasks', chain: ['Home', 'Garden'], lines: ['- [ ] weed ^t2'] }]))
    .toBe('## Tasks\n- Home\n  - [ ] x ^t1\n  - Garden\n    - [ ] weed ^t2\n'));
test('ensureMonthSection keeps date order and is idempotent', () => {
  const f = '# Future Log\n\n## 2027-01\n- [ ] a\n\n## 2027-03\n';
  const out = applyOps(f, [{ kind: 'ensureMonthSection', month: '2027-02' }]);
  expect(out.indexOf('## 2027-01')).toBeLessThan(out.indexOf('## 2027-02'));
  expect(out.indexOf('## 2027-02')).toBeLessThan(out.indexOf('## 2027-03'));
  expect(applyOps(out, [{ kind: 'ensureMonthSection', month: '2027-02' }])).toBe(out);
});
test('ensureMonthSection appends at the end and then insertItems fills it', () =>
  expect(applyOps('---\ntype: future-log\n---\n# Future Log\n', [
    { kind: 'ensureMonthSection', month: '2027-01' },
    { kind: 'insertItems', headings: ['2027-01'], createHeading: '2027-01', chain: [], lines: ['- [ ] a ^t1'] },
  ])).toBe('---\ntype: future-log\n---\n# Future Log\n\n## 2027-01\n- [ ] a ^t1\n'));
test('preserves CRLF and missing final newline', () =>
  expect(applyOps('a\r\n- [ ] t ^t1', [{ kind: 'replaceLine', id: 't1', line: 1, expect: '- [ ] t ^t1', text: '- [x] t ^t1' }]))
    .toBe('a\r\n- [x] t ^t1'));
test('insertItems on an empty file', () =>
  expect(applyOps('', [{ kind: 'insertItems', headings: ['Tasks'], createHeading: 'Tasks', chain: [], lines: ['- [ ] a ^t1'] }]))
    .toBe('## Tasks\n- [ ] a ^t1\n'));
test('headingKey ignores case, punctuation, spacing and one trailing s', () => {
  for (const h of ['To-Dos', 'TO DOS', 'todo', 'ToDo:', '✅ Todos', 'to_do']) expect(headingKey(h)).toBe('todo');
  for (const h of ['TASKS', 'Task', 'tasks ']) expect(headingKey(h)).toBe('task');
  expect(headingKey('2027-01')).not.toBe(headingKey('2027-02'));
  expect(headingKey('Tasks done')).not.toBe(headingKey('Tasks'));
});
test('insertItems matches heading variants', () =>
  expect(applyOps('# P\n## TO-DOS\n- [ ] x ^t1\n\n## Notes\n', [{ kind: 'insertItems', headings: ['Tasks', 'Todos'], createHeading: 'Tasks', chain: [], lines: ['- [ ] y ^t2'] }]))
    .toBe('# P\n## TO-DOS\n- [ ] x ^t1\n- [ ] y ^t2\n\n## Notes\n'));
test('insertItems with gap leaves one blank line under the heading of an empty section only', () => {
  const add = (line: string) => ({ kind: 'insertItems' as const, headings: ['Tasks'], createHeading: 'Tasks', chain: [], lines: [line], gap: true });
  const once = applyOps('## Tasks\n\n## Projects\n', [add('- [ ] a ^t1')]);
  expect(once).toBe('## Tasks\n\n- [ ] a ^t1\n\n## Projects\n');
  expect(applyOps(once, [add('- [ ] b ^t2')])).toBe('## Tasks\n\n- [ ] a ^t1\n- [ ] b ^t2\n\n## Projects\n');
  expect(applyOps('# Log\n', [add('- [ ] a ^t1')])).toBe('# Log\n\n## Tasks\n\n- [ ] a ^t1\n');
});
