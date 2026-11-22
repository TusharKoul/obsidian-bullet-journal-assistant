import { collectDailyCandidates } from '../../src/core/collect';
import type { Candidate } from '../../src/core/migrate';
import { availableChoices, findProject, parseWikilink, type ResolveProject } from '../../src/core/projects';

const cand: Candidate = { path: 'D/2026-11-20.md', line: 0, raw: '- [ ] a', text: 'a', chain: [], sourceDate: '2026-11-20', inMonthlyLog: false };

test('parseWikilink', () => {
  expect(parseWikilink('[[Project Abacus]]')).toEqual({ target: 'Project Abacus' });
  expect(parseWikilink(' [[Project Abacus|Abacus]] ')).toEqual({ target: 'Project Abacus', alias: 'Abacus' });
  expect(parseWikilink('[[Abacus#Plan]]')).toEqual({ target: 'Abacus' });
  expect(parseWikilink('[[A]] and more')).toBeNull();
  expect(parseWikilink('plain')).toBeNull();
});
const resolve: ResolveProject = t => (t === 'Project Abacus' ? 'Projects/Project Abacus/Project Abacus.md' : null);
test('findProject picks the nearest project ancestor', () => {
  expect(findProject(['[[Area]]', '[[Project Abacus]]', 'Q2'], 'D/x.md', resolve))
    .toEqual({ target: 'Project Abacus', path: 'Projects/Project Abacus/Project Abacus.md', index: 1 });
  expect(findProject(['[[Area]]'], 'D/x.md', resolve)).toBeNull();
});
test('findProject: nearest wins when two ancestors are projects', () => {
  const both: ResolveProject = t => `Projects/${t}.md`;
  expect(findProject(['[[Outer]]', '[[Inner]]'], 'D/x.md', both)).toEqual({ target: 'Inner', path: 'Projects/Inner.md', index: 1 });
});
test('collect fills project only for project links', () => {
  const cs = collectDailyCandidates({ dailyNotes: [{ path: 'D/2026-11-20.md', date: '2026-11-20',
    content: '- [[Project Abacus]]\n  - [ ] a\n- [[Area]]\n  - [ ] b\n' }], monthly: null, today: '2026-11-21', startDate: '2026-11-01', resolveProject: resolve });
  expect(cs.map(c => c.project?.target)).toEqual(['Project Abacus', undefined]);
});
test('daily choices: project tasks park instead of this month', () => {
  expect(availableChoices({ ...cand, project: { target: 'P', path: 'P.md' } }, 'daily')).toEqual(['today', 'future', 'park', 'done', 'drop', 'skip']);
  expect(availableChoices({ ...cand, project: undefined }, 'daily')).toEqual(['today', 'month', 'future', 'done', 'drop', 'skip']);
});
test('previous-month choices (spec §9 group 1)', () => {
  expect(availableChoices({ ...cand, project: { target: 'P', path: 'P.md' } }, 'previousMonth')).toEqual(['month', 'future', 'park', 'done', 'drop', 'skip']);
  expect(availableChoices({ ...cand, project: undefined }, 'previousMonth')).toEqual(['month', 'future', 'done', 'drop', 'skip']);
});
