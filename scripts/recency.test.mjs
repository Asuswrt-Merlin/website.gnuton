import assert from 'node:assert/strict';
import test from 'node:test';
import { DAY_MS, isWithinDays } from '../src/utils/recency.ts';

const NOW = Date.parse('2026-12-11T12:00:00Z');

test('recent dates are within the window', () => {
  assert.equal(isWithinDays(new Date(NOW - 2 * DAY_MS).toISOString(), 60, NOW), true);
});

test('expired dates are outside the window', () => {
  assert.equal(isWithinDays(new Date(NOW - 61 * DAY_MS).toISOString(), 60, NOW), false);
});

test('invalid dates are never within the window', () => {
  assert.equal(isWithinDays('not-a-date', 60, NOW), false);
});

test('future dates are within the window', () => {
  assert.equal(isWithinDays(new Date(NOW + 5 * DAY_MS).toISOString(), 60, NOW), true);
});

test('the boundary is exclusive and just inside is included', () => {
  assert.equal(isWithinDays(new Date(NOW - 60 * DAY_MS).toISOString(), 60, NOW), false);
  assert.equal(
    isWithinDays(new Date(NOW - 60 * DAY_MS + 1).toISOString(), 60, NOW),
    true,
  );
});

test('the injected now controls the result', () => {
  const value = '2026-11-19T00:00:00Z';

  assert.equal(isWithinDays(value, 60, Date.parse('2026-12-11T00:00:00Z')), true);
  assert.equal(isWithinDays(value, 60, Date.parse('2027-06-11T00:00:00Z')), false);
});
