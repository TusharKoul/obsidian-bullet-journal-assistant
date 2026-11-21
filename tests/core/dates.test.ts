import { addDays, addMonths, isIsoDate, monthOf } from '../../src/core/dates';
import { testFormatter } from '../support/momentFormatter';

test('addDays crosses month, year and leap day', () => {
  expect(addDays('2026-11-28', 7)).toBe('2026-12-05');
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
});
test('month helpers', () => {
  expect(monthOf('2026-11-21')).toBe('2026-11');
  expect(addMonths('2026-12', 1)).toBe('2027-01');
  expect(addMonths('2026-01', -1)).toBe('2025-12');
});
test('isIsoDate rejects impossible dates', () => {
  expect(isIsoDate('2026-11-21')).toBe(true);
  expect(isIsoDate('2026-02-30')).toBe(false);
  expect(isIsoDate('21-11-2026')).toBe(false);
});
test('testFormatter formats and strictly parses', () => {
  expect(testFormatter.format('2026-11-21', 'dddd, D MMMM YYYY')).toBe('Saturday, 21 November 2026');
  expect(testFormatter.parse('21.11.2026', 'DD.MM.YYYY')).toBe('2026-11-21');
  expect(testFormatter.parse('notes', 'YYYY-MM-DD')).toBeNull();
});
