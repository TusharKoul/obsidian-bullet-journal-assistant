import { DEFAULT_TEMPLATES } from '../../src/core/defaults';
import { renderTemplate } from '../../src/core/template';
import { testFormatter } from '../support/momentFormatter';

const d = DEFAULT_TEMPLATES.daily('dddd, D MMMM YYYY');
test('renders default daily exactly', () =>
  expect(renderTemplate(d, { date: '2026-11-21' }, { carried: [] }, testFormatter)).toBe(
    '---\ntype: daily\ndate: 2026-11-21\n---\n# Saturday, 21 November 2026\n\n\n\n## Carried over\n\n'));
test('carried lines at token', () =>
  expect(renderTemplate(d, { date: '2026-11-21' }, { carried: ['- [ ] a ^t1111'] }, testFormatter))
    .toContain('## Carried over\n- [ ] a ^t1111'));
test('carried appended when token absent', () =>
  expect(renderTemplate('# {{date}}\n', { date: '2026-11-21' }, { carried: ['- [ ] a'] }, testFormatter))
    .toBe('# 2026-11-21\n- [ ] a\n'));
test('monthly default', () => {
  const out = renderTemplate(DEFAULT_TEMPLATES.monthly, { date: '2026-11-01' }, { tasks: [], projects: [], future: [] }, testFormatter);
  expect(out).toContain('month: 2026-11');
  expect(out).toContain('# November 2026');
  expect(out).toMatch(/## Tasks\n\n\n## Projects\n\n\n## From future log\n/);
});
test('project title and unknown tokens', () =>
  expect(renderTemplate('# {{title}} {{foo}}', { date: '2026-11-21', title: 'Abacus' }, {}, testFormatter)).toBe('# Abacus {{foo}}'));
test('weekday, year and multi-line sections', () =>
  expect(renderTemplate('{{weekday}} {{year}}\n{{tasks}}\nend', { date: '2026-11-21' }, { tasks: ['- a', '- b'] }, testFormatter))
    .toBe('Saturday 2026\n- a\n- b\nend'));
test('future and project defaults', () => {
  expect(DEFAULT_TEMPLATES.future).toBe('---\ntype: future-log\n---\n# Future Log\n');
  expect(renderTemplate(DEFAULT_TEMPLATES.project, { date: '2026-11-21', title: 'Abacus' }, {}, testFormatter))
    .toBe('---\ntype: project\nstatus: active\n---\n# Abacus\n\n## Tasks\n');
});
