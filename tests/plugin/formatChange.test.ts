import { FormatChangeTracker } from '../../src/plugin/formatChange';

test('nothing edited settles to null', () => expect(new FormatChangeTracker().settle('YYYY-MM-DD')).toBeNull());

test('keeps the format from before the first edit through intermediate values', () => {
  const t = new FormatChangeTracker();
  t.edit('YYYY-MM-DD');
  t.edit('YYYY-MM-D');
  t.edit('YYYY-MM-DD (');
  expect(t.settle('YYYY-MM-DD (dddd)')).toEqual({ from: 'YYYY-MM-DD', to: 'YYYY-MM-DD (dddd)' });
});

test('editing back to the original settles to null', () => {
  const t = new FormatChangeTracker();
  t.edit('YYYY-MM-DD');
  expect(t.settle('YYYY-MM-DD')).toBeNull();
});

test('settling clears the pending change', () => {
  const t = new FormatChangeTracker();
  t.edit('YYYY-MM-DD');
  t.settle('YYYY-MM-DD (dddd)');
  expect(t.settle('YYYY-MM-DD (dddd)')).toBeNull();
  t.edit('YYYY-MM-DD (dddd)');
  expect(t.settle('YYYY/MM/YYYY-MM-DD')).toEqual({ from: 'YYYY-MM-DD (dddd)', to: 'YYYY/MM/YYYY-MM-DD' });
});
