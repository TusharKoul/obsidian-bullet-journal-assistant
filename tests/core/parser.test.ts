import { allItems, chainOf, isTopLevelTask, itemAt, parseNote } from '../../src/core/parser';

const spec = '- [[Project Abacus]]\n  - [ ] task 1\n  - [x] task 3\n- [ ] go to the bank\n';
test('nests under project link', () => {
  const n = parseNote(spec); const [proj, bank] = n.items;
  expect(proj!.isTask).toBe(false);
  expect(proj!.children.map(c => c.text)).toEqual(['task 1', 'task 3']);
  expect(chainOf(proj!.children[0]!)).toEqual(['[[Project Abacus]]']);
  expect(chainOf(bank!)).toEqual([]);
});
test('parses states', () => {
  const n = parseNote('- [ ] a\n- [x] b\n- [>] c\n- [<] d\n- [-] e\n- [/] f\n- [!] g\n');
  expect(allItems(n).map(i => i.state)).toEqual(['open','done','migrated','scheduled','dropped','other','other']);
});
test('subtasks are not top-level', () => {
  const [p] = parseNote('- [ ] parent\n\t- [ ] child\n').items;
  expect(isTopLevelTask(p!)).toBe(true);
  expect(isTopLevelTask(p!.children[0]!)).toBe(false);
});
test('extracts id and revisit', () => {
  const [t] = parseNote('- [ ] renew passport [revisit:: 2026-11-28] ^t9k2d').items;
  expect(t).toMatchObject({ text: 'renew passport', revisit: '2026-11-28', id: 't9k2d', state: 'open' });
});
test('reuses foreign block id', () => expect(parseNote('- [ ] call bob ^abc-1').items[0]!.id).toBe('abc-1'));
test('ignores code blocks and frontmatter', () => {
  const n = parseNote('---\ntags:\n- [ ] no\n---\n```\n- [ ] no\n```\n- [ ] yes\n');
  expect(allItems(n).map(i => i.text)).toEqual(['yes']);
});
test('accepts * + numbered bullets, tabs and CRLF', () => {
  const n = parseNote('* [ ] a\r\n\t+ [ ] b\r\n1. [ ] c\r\n');
  expect(n.eol).toBe('\r\n');
  expect(n.lines[0]).toBe('* [ ] a');
  expect(allItems(n).map(i => i.text)).toEqual(['a', 'b', 'c']);
  expect(n.items[0]!.children[0]!.text).toBe('b');
});
test('heading ends a list', () => {
  const n = parseNote('- parent\n## H\n  - [ ] orphan\n');
  expect(n.items.map(i => i.text)).toEqual(['parent', 'orphan']);
  expect(n.headings).toEqual([{ line: 1, level: 2, text: 'H' }]);
});
test('itemAt, line numbers and indent columns', () => {
  const n = parseNote('# T\n- a\n\t  - [ ] b ^t1234\n');
  const b = itemAt(n, 2)!;
  expect(b).toMatchObject({ line: 2, indent: 6, raw: '\t  - [ ] b ^t1234', marker: ' ', id: 't1234' });
  expect(b.parent!.text).toBe('a');
  expect(itemAt(n, 0)).toBeUndefined();
});
test('blank lines keep a list; indented prose does too; unindented prose ends it', () => {
  const n = parseNote('- a\n\n  - [ ] b\n  more\n  - [ ] c\nprose\n  - [ ] d\n');
  expect(n.items.map(i => i.text)).toEqual(['a', 'd']);
  expect(n.items[0]!.children.map(c => c.text)).toEqual(['b', 'c']);
});
test('task with no text', () => expect(parseNote('- [ ]').items[0]).toMatchObject({ isTask: true, state: 'open', text: '' }));
test('a fence line with an info string does not close a code block', () => {
  const n = parseNote('````\n```js\n- [ ] no\n```\n````\n- [ ] yes\n');
  expect(allItems(n).map(i => i.text)).toEqual(['yes']);
  const m = parseNote('```\n```js\n- [ ] no\n```\n- [ ] yes\n');
  expect(allItems(m).map(i => i.text)).toEqual(['yes']);
});
