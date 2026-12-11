import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DAY_MS,
  RELEASE_WINDOW_DAYS,
  selectNewReleaseTags,
} from '../../src/utils/recency.ts';

const NOW = Date.parse('2026-12-11T12:00:00Z');
const daysAgo = (days) => new Date(NOW - days * DAY_MS).toISOString();
const key = (branch, tag) => `${branch}:${tag}`;

const release = (tag, publishedAt, branch = '3006', prerelease = false) => ({
  tag,
  publishedAt,
  branch,
  prerelease,
});

test('latest stable and latest pre-release per branch are selected', () => {
  const tags = selectNewReleaseTags(
    [
      release('3006.102.9_1-gnuton1', daysAgo(10)),
      release('3006.102.8_1-gnuton1', daysAgo(20)),
      release('3006.102.10_1-gnuton1_beta1', daysAgo(5), '3006', true),
      release('3006.102.9_1-gnuton1_beta1', daysAgo(15), '3006', true),
      release('3004.388.10_1-gnuton1', daysAgo(12), '3004'),
      release('3004.388.10_1-gnuton1_beta1', daysAgo(8), '3004', true),
      release('386.14_2', daysAgo(30), '386'),
    ],
    NOW,
  );

  assert.deepEqual(
    [...tags].sort(),
    [
      key('3004', '3004.388.10_1-gnuton1'),
      key('3004', '3004.388.10_1-gnuton1_beta1'),
      key('3006', '3006.102.10_1-gnuton1_beta1'),
      key('3006', '3006.102.9_1-gnuton1'),
      key('386', '386.14_2'),
    ].sort(),
  );
});

test('legacy branch is ignored', () => {
  const tags = selectNewReleaseTags(
    [
      release('384.19', daysAgo(1), 'legacy'),
      release('386.14_2', daysAgo(30), '386'),
    ],
    NOW,
  );

  assert.equal(tags.has(key('legacy', '384.19')), false);
  assert.equal(tags.has(key('386', '386.14_2')), true);
});

test('equal publishedAt tie-breaks natural tag order for _10 vs _9', () => {
  const publishedAt = daysAgo(3);
  const tags = selectNewReleaseTags(
    [
      release('3006.102.9_9-gnuton1', publishedAt),
      release('3006.102.9_10-gnuton1', publishedAt),
    ],
    NOW,
  );

  assert.equal(tags.has(key('3006', '3006.102.9_10-gnuton1')), true);
  assert.equal(tags.has(key('3006', '3006.102.9_9-gnuton1')), false);
});

test('equal publishedAt tie-breaks natural tag order for 102.10 vs 102.9', () => {
  const publishedAt = daysAgo(3);
  const tags = selectNewReleaseTags(
    [
      release('3006.102.10_1-gnuton1', publishedAt),
      release('3006.102.9_1-gnuton1', publishedAt),
    ],
    NOW,
  );

  assert.equal(tags.has(key('3006', '3006.102.10_1-gnuton1')), true);
  assert.equal(tags.has(key('3006', '3006.102.9_1-gnuton1')), false);
});

test('same tag in two branches only marks the intended branch', () => {
  const tags = selectNewReleaseTags(
    [
      release('shared-tag', daysAgo(10), '3006'),
      release('shared-tag', daysAgo(90), '3004'),
      release('3004.388.10_1-gnuton1', daysAgo(5), '3004'),
    ],
    NOW,
  );

  assert.equal(tags.has(key('3006', 'shared-tag')), true);
  assert.equal(tags.has(key('3004', 'shared-tag')), false);
  assert.equal(tags.has(key('3004', '3004.388.10_1-gnuton1')), true);
});

test('the 60-day boundary excludes exactly at the window and includes just inside', () => {
  const boundary = selectNewReleaseTags(
    [release('3006.boundary', daysAgo(RELEASE_WINDOW_DAYS))],
    NOW,
  );
  const inside = selectNewReleaseTags(
    [release('3006.inside', new Date(NOW - RELEASE_WINDOW_DAYS * DAY_MS + 1).toISOString())],
    NOW,
  );

  assert.equal(boundary.has(key('3006', '3006.boundary')), false);
  assert.equal(inside.has(key('3006', '3006.inside')), true);
});

test('a pre-release older than the latest stable is still selected within the window', () => {
  const tags = selectNewReleaseTags(
    [
      release('3006.102.10_1-gnuton1', daysAgo(2)),
      release('3006.102.10_1-gnuton1_beta1', daysAgo(40), '3006', true),
    ],
    NOW,
  );

  assert.equal(tags.has(key('3006', '3006.102.10_1-gnuton1')), true);
  assert.equal(tags.has(key('3006', '3006.102.10_1-gnuton1_beta1')), true);
});

test('duplicate tags keep only the latest occurrence', () => {
  const tags = selectNewReleaseTags(
    [
      release('3006.102.9_1-gnuton1', daysAgo(20)),
      release('3006.102.9_1-gnuton1', daysAgo(5)),
    ],
    NOW,
  );

  assert.deepEqual([...tags], [key('3006', '3006.102.9_1-gnuton1')]);
});

test('an invalid date first in a channel is skipped and a later valid release wins', () => {
  const tags = selectNewReleaseTags(
    [
      release('3006.invalid', 'not-a-date'),
      release('3006.102.9_1-gnuton1', daysAgo(10)),
      release('3006.102.10_1-gnuton1_beta1_broken', '2026-13-40T99:00:00Z', '3006', true),
      release('3006.102.10_1-gnuton1_beta1', daysAgo(7), '3006', true),
    ],
    NOW,
  );

  assert.deepEqual([...tags].sort(), [
    key('3006', '3006.102.10_1-gnuton1_beta1'),
    key('3006', '3006.102.9_1-gnuton1'),
  ]);
});
