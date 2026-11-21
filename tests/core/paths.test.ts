import { dailyNotePath, monthlyLogPath, parseDailyPath } from '../../src/core/paths';
import { testFormatter } from '../support/momentFormatter';

test('daily path', () => expect(dailyNotePath('2026-11-21', 'Journal/Daily', 'YYYY-MM-DD', testFormatter)).toBe('Journal/Daily/2026-11-21.md'));
test('format may contain folders', () => expect(dailyNotePath('2026-11-21', 'J', 'YYYY/MM/YYYY-MM-DD', testFormatter)).toBe('J/2026/11/2026-11-21.md'));
test('parseDailyPath', () => {
  expect(parseDailyPath('Journal/Daily/2026-11-21.md', 'Journal/Daily', 'YYYY-MM-DD', testFormatter)).toBe('2026-11-21');
  expect(parseDailyPath('Journal/Daily/notes.md', 'Journal/Daily', 'YYYY-MM-DD', testFormatter)).toBeNull();
  expect(parseDailyPath('Other/2026-11-21.md', 'Journal/Daily', 'YYYY-MM-DD', testFormatter)).toBeNull();
});
test('parseDailyPath with folders in the format', () => {
  expect(parseDailyPath('J/2026/11/2026-11-21.md', 'J', 'YYYY/MM/YYYY-MM-DD', testFormatter)).toBe('2026-11-21');
  expect(parseDailyPath('Journal/Daily2026-11-21.md', 'Journal/Daily', 'YYYY-MM-DD', testFormatter)).toBeNull();
  expect(parseDailyPath('Journal/Daily/2026-11-21.txt', 'Journal/Daily', 'YYYY-MM-DD', testFormatter)).toBeNull();
});
test('empty or trailing-slash folder', () => {
  expect(dailyNotePath('2026-11-21', '', 'YYYY-MM-DD', testFormatter)).toBe('2026-11-21.md');
  expect(dailyNotePath('2026-11-21', 'Journal/Daily/', 'YYYY-MM-DD', testFormatter)).toBe('Journal/Daily/2026-11-21.md');
  expect(parseDailyPath('2026-11-21.md', '', 'YYYY-MM-DD', testFormatter)).toBe('2026-11-21');
});
test('monthly path', () => expect(monthlyLogPath('2026-11', 'Journal/Monthly')).toBe('Journal/Monthly/2026-11.md'));
