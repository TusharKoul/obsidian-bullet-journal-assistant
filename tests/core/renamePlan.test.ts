import { planDailyRenames } from '../../src/core/renamePlan';
import { testFormatter } from '../support/momentFormatter';

const plan = (paths: string[], from: string, to: string) => planDailyRenames(paths, 'J', from, to, testFormatter);
const NEW = 'YYYY-MM-DD (dddd)';

test('renames to the new format', () =>
  expect(plan(['J/2026-11-17.md', 'J/2026-11-19.md'], 'YYYY-MM-DD', NEW)).toEqual({
    renames: [
      { from: 'J/2026-11-17.md', to: 'J/2026-11-17 (Tuesday).md' },
      { from: 'J/2026-11-19.md', to: 'J/2026-11-19 (Thursday).md' },
    ],
    conflicts: [],
  }));

test('ignores non-matching files', () =>
  expect(plan(['J/2026-11-17.md', 'J/notes.md', 'J/2026-11-18 (Wednesday).md'], 'YYYY-MM-DD', NEW)).toEqual({
    renames: [{ from: 'J/2026-11-17.md', to: 'J/2026-11-17 (Tuesday).md' }],
    conflicts: [],
  }));

test('same format is a no-op', () =>
  expect(plan(['J/2026-11-17.md'], 'YYYY-MM-DD', 'YYYY-MM-DD')).toEqual({ renames: [], conflicts: [] }));

test('existing target is a conflict', () =>
  expect(plan(['J/2026-11-17.md', 'J/2026-11-17 (Tuesday).md'], 'YYYY-MM-DD', NEW)).toEqual({
    renames: [],
    conflicts: [{ from: 'J/2026-11-17.md', to: 'J/2026-11-17 (Tuesday).md' }],
  }));

test('swap is a conflict', () =>
  expect(plan(['J/11-05-2026.md', 'J/05-11-2026.md'], 'MM-DD-YYYY', 'DD-MM-YYYY')).toEqual({
    renames: [],
    conflicts: [
      { from: 'J/11-05-2026.md', to: 'J/05-11-2026.md' },
      { from: 'J/05-11-2026.md', to: 'J/11-05-2026.md' },
    ],
  }));

test('shared target is a conflict', () =>
  expect(plan(['J/2026-11-17.md', 'J/2026-11-19.md'], 'YYYY-MM-DD', 'YYYY-MM')).toEqual({
    renames: [],
    conflicts: [
      { from: 'J/2026-11-17.md', to: 'J/2026-11.md' },
      { from: 'J/2026-11-19.md', to: 'J/2026-11.md' },
    ],
  }));

test('new format with folders', () =>
  expect(plan(['J/2026-11-17.md'], 'YYYY-MM-DD', 'YYYY/MM/YYYY-MM-DD')).toEqual({
    renames: [{ from: 'J/2026-11-17.md', to: 'J/2026/11/2026-11-17.md' }],
    conflicts: [],
  }));
