import { collectDailyCandidates, type NoteInput } from '../../src/core/collect';

const n = (date: string, content: string): NoteInput => ({ path: `D/${date}.md`, date, content });
const base = { monthly: null, today: '2026-11-21', startDate: '2026-11-01' };
test('scans every note from start date to yesterday, including gaps', () => {
  const cs = collectDailyCandidates({ ...base, dailyNotes: [
    n('2026-10-31', '- [ ] before start'), n('2026-11-17', '- [ ] mon'), n('2026-11-20', '- [ ] thu'), n('2026-11-21', '- [ ] today') ] });
  expect(cs.map(c => c.text)).toEqual(['mon', 'thu']);
});
test('monthly tasks only when revisit is due', () => {
  const monthly = { path: 'M/2026-11.md', date: '2026-11-01', content:
    '## Tasks\n- [ ] due [revisit:: 2026-11-21] ^t1\n- [ ] later [revisit:: 2026-11-22] ^t2\n- [ ] undated ^t3\n' };
  const cs = collectDailyCandidates({ ...base, dailyNotes: [], monthly });
  expect(cs.map(c => [c.text, c.inMonthlyLog])).toEqual([['due', true]]);
});
test('dedupes by id keeping the earliest', () => {
  const cs = collectDailyCandidates({ ...base, dailyNotes: [n('2026-11-19', '- [ ] a ^t1'), n('2026-11-18', '- [ ] a ^t1')] });
  expect(cs).toHaveLength(1); expect(cs[0]!.sourceDate).toBe('2026-11-18');
});
test('candidates without an id are never merged', () => {
  const cs = collectDailyCandidates({ ...base, dailyNotes: [n('2026-11-18', '- [ ] a'), n('2026-11-19', '- [ ] a')] });
  expect(cs).toHaveLength(2);
});
test('ignores other markers, subtasks and closed tasks', () => {
  const cs = collectDailyCandidates({ ...base, dailyNotes: [n('2026-11-18', '- [/] doing\n- [!] alert\n- [x] done\n- [ ] p\n\t- [ ] sub\n')] });
  expect(cs.map(c => c.text)).toEqual(['p']);
});
test('records chain', () => {
  const cs = collectDailyCandidates({ ...base, dailyNotes: [n('2026-11-18', '- [[Project Abacus]]\n  - [ ] task 1\n')] });
  expect(cs[0]!.chain).toEqual(['[[Project Abacus]]']);
});
