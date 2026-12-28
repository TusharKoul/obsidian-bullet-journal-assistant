import { carriedEdit, renderCarried } from '../../src/core/carried';
import { collectDailyCandidates, type NoteInput } from '../../src/core/collect';
import { applyOps } from '../../src/core/edits';
import { ReviewSession } from '../../src/core/session';
import { ctx } from '../support/ctx';

const notes: NoteInput[] = [
  { path: 'D/2026-11-19.md', date: '2026-11-19', content: '- [ ] one ^t1\n- [ ] two\n' },
  { path: 'D/2026-11-20.md', date: '2026-11-20', content: '- [ ] three\n' },
];
const contents = new Map(notes.map(n => [n.path, n.content]));
const threeCandidates = collectDailyCandidates({ dailyNotes: notes, monthly: null, today: '2026-11-21', startDate: '2026-11-01' });

test('renderCarried merges shared chains', () =>
  expect(renderCarried([
    { chain: ['[[Project Abacus]]'], lines: ['- [ ] a ^t1'] },
    { chain: [], lines: ['- [ ] bank ^t2'] },
    { chain: ['[[Project Abacus]]'], lines: ['- [ ] b ^t3', '\t- [ ] s ^t4'] },
  ])).toEqual(['- [[Project Abacus]]', '\t- [ ] a ^t1', '\t- [ ] b ^t3', '\t\t- [ ] s ^t4', '- [ ] bank ^t2']));
test('renderCarried nests deeper chains under shared prefixes', () =>
  expect(renderCarried([
    { chain: ['A', 'B'], lines: ['- [ ] x ^t1'] },
    { chain: ['A'], lines: ['- [ ] y ^t2'] },
  ])).toEqual(['- A', '\t- B', '\t\t- [ ] x ^t1', '\t- [ ] y ^t2']));
test('carriedEdit inserts each block under Carried over', () => {
  const e = carriedEdit('D/2026-11-21.md', [{ chain: ['[[P]]'], lines: ['- [ ] a ^t1'] }, { chain: ['[[P]]'], lines: ['- [ ] b ^t2'] }]);
  expect(applyOps('# Today\n\n## Carried over\n', e.ops)).toBe('# Today\n\n## Carried over\n\n- [[P]]\n\t- [ ] a ^t1\n\t- [ ] b ^t2\n');
});
test('session commits only decided tasks, in order', () => {
  const s = new ReviewSession(threeCandidates, contents, ctx());
  expect(s.position).toEqual({ index: 0, total: 3 });
  s.decide({ kind: 'today' }); s.decide({ kind: 'skip' });
  const plan = s.commitPlan();
  expect(plan.carried).toHaveLength(1);
  expect(plan.edits.every(e => e.path === threeCandidates[0]!.path)).toBe(true);
  expect(s.current).toBe(threeCandidates[2]);
  expect(s.position).toEqual({ index: 2, total: 3 });
});
test('ids assigned in one session are unique', () => {
  const s = new ReviewSession(threeCandidates, contents, ctx());
  s.decide({ kind: 'skip' }); s.decide({ kind: 'today' }); s.decide({ kind: 'today' });
  const ids = s.commitPlan().carried.map(b => /\^(\w+)$/.exec(b.lines[0]!)![1]);
  expect(ids).toHaveLength(2);
  expect(new Set(ids).size).toBe(2);
});
test('two decisions in one file apply cleanly in order', () => {
  const s = new ReviewSession(threeCandidates, contents, ctx());
  s.decide({ kind: 'done' }); s.decide({ kind: 'today' });
  const out = s.commitPlan().edits.reduce((c, e) => applyOps(c, e.ops), notes[0]!.content);
  expect(out).toBe('- [x] one ^t1\n- [>] two ^t0000\n');
});
test('commitPlan keeps each decision\'s edits as one group, destination first', () => {
  const s = new ReviewSession(threeCandidates, contents, ctx());
  s.decide({ kind: 'month', revisit: '2026-11-28' }); s.decide({ kind: 'skip' }); s.decide({ kind: 'future', month: '2027-01' });
  const { groups, edits } = s.commitPlan();
  expect(groups.map(g => g.map(e => e.path))).toEqual([['M/2026-11.md', 'D/2026-11-19.md'], ['J/Future Log.md', 'D/2026-11-20.md']]);
  expect(edits).toEqual(groups.flat());
});
