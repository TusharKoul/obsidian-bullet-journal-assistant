import { DEFAULT_SETTINGS, mergeSettings, readControl, resolveTemplatePath, writeControl } from '../../src/plugin/settingsModel';

test('defaults when nothing saved', () => expect(mergeSettings(undefined)).toEqual(DEFAULT_SETTINGS));
test('keeps saved values and fills new keys', () => {
  const s = mergeSettings({ dailyFolder: 'Days', templateOverrides: { daily: 'T/day.md' }, revisitDelayDays: 'x' });
  expect(s.dailyFolder).toBe('Days');
  expect(s.templateOverrides).toEqual({ ...DEFAULT_SETTINGS.templateOverrides, daily: 'T/day.md' });
  expect(s.revisitDelayDays).toBe(7);
});
test('ignores wrong-typed list and override entries', () => {
  const s = mergeSettings({ projectsTasksHeadings: 1, projectTasksHeadings: ['A', 2], templateOverrides: { monthly: 5 }, startDate: '2026-01-02' });
  expect(s.projectTasksHeadings).toEqual(DEFAULT_SETTINGS.projectTasksHeadings);
  expect(s.templateOverrides.monthly).toBe('');
  expect(s.startDate).toBe('2026-01-02');
});
test('defaults are not shared between merges', () => {
  const a = mergeSettings(undefined);
  a.templateOverrides.daily = 'x';
  a.projectTasksHeadings.push('y');
  expect(DEFAULT_SETTINGS.templateOverrides.daily).toBe('');
  expect(DEFAULT_SETTINGS.projectTasksHeadings).toEqual(['Tasks', 'Todos']);
});
test('resolveTemplatePath', () => {
  expect(resolveTemplatePath('', 'Journal/Templates')).toBeNull();
  expect(resolveTemplatePath('Daily', 'Journal/Templates')).toBe('Journal/Templates/Daily.md');
  expect(resolveTemplatePath('X/y.md', 'Journal/Templates')).toBe('X/y.md');
});
test('a saved startDate that is not an ISO date is dropped', () => {
  expect(mergeSettings({ startDate: '21/11/2026' }).startDate).toBeNull();
  expect(mergeSettings({ startDate: '2026-02-30' }).startDate).toBeNull();
});
test('settings rows show stored values as text, except toggles', () => {
  const s = mergeSettings({ templateOverrides: { monthly: 'T/month.md' }, completionSync: false });
  expect(readControl(s, 'projectTasksHeadings')).toBe('Tasks, Todos');
  expect(readControl(s, 'revisitDelayDays')).toBe('7');
  expect(readControl(s, 'templateOverrides.monthly')).toBe('T/month.md');
  expect(readControl(s, 'startDate')).toBe('');
  expect(readControl(s, 'completionSync')).toBe(false);
});
test('settings rows store entered text in the shape each setting has', () => {
  const s = mergeSettings({ dailyFolder: 'Days' });
  writeControl(s, 'monthlyFolder', ' Months ');
  writeControl(s, 'dailyFolder', '  ');
  writeControl(s, 'importDateFormats', 'YYYY-MM-DD, , D MMM YYYY ');
  writeControl(s, 'revisitDelayDays', ' 14 ');
  writeControl(s, 'templateOverrides.project', ' P ');
  writeControl(s, 'autoMonthlyReview', false);
  expect(s).toEqual({
    ...DEFAULT_SETTINGS,
    monthlyFolder: 'Months',
    importDateFormats: ['YYYY-MM-DD', 'D MMM YYYY'],
    revisitDelayDays: 14,
    templateOverrides: { daily: '', monthly: '', future: '', project: 'P' },
    autoMonthlyReview: false,
  });
});
