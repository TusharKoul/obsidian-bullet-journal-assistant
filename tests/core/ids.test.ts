import { createIdSource, generateId, isGeneratedId } from '../../src/core/ids';

test('fresh id is t + 4 base36', () => expect(generateId(new Set())).toMatch(/^t[0-9a-z]{4}$/));
test('constant rng gives t0000', () => expect(generateId(new Set(), () => 0)).toBe('t0000'));
test('grows to 5 chars after 20 colliding attempts', () =>
  expect(generateId(new Set(['t0000']), () => 0)).toBe('t00000'));
test('id source never repeats within a batch', () => {
  const next = createIdSource(new Set());
  expect(next()).not.toBe(next());
});
test('isGeneratedId', () => {
  expect(isGeneratedId('t7f3a')).toBe(true);
  expect(isGeneratedId('t7f3a123')).toBe(false);
  expect(isGeneratedId('abc-1')).toBe(false);
});
