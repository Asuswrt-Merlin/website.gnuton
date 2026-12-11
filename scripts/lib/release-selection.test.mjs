import assert from 'node:assert/strict';
import test from 'node:test';
import { selectLatestRelease } from './release-selection.mjs';

const BRANCHES = new Set(['3006', '3004', '386']);

const release = (tag, publishedAt, branch = '3006') => ({
  tag,
  publishedAt,
  branch,
});

test('newest pre-release wins over an older stable', () => {
  const latest = selectLatestRelease(
    [
      release('3006.102.9_1-gnuton1', '2026-11-10T00:00:00Z'),
      release('3006.102.10_1-gnuton1_beta1', '2026-11-20T00:00:00Z'),
    ],
    BRANCHES,
  );

  assert.equal(latest?.tag, '3006.102.10_1-gnuton1_beta1');
});

test('newer stable wins over an older pre-release', () => {
  const latest = selectLatestRelease(
    [
      release('3006.102.10_1-gnuton1_beta1', '2026-11-10T00:00:00Z'),
      release('3006.102.10_1-gnuton1', '2026-11-20T00:00:00Z'),
    ],
    BRANCHES,
  );

  assert.equal(latest?.tag, '3006.102.10_1-gnuton1');
});

test('legacy and unknown branches are ignored', () => {
  const latest = selectLatestRelease(
    [
      release('386.14_2', '2026-12-01T00:00:00Z', 'legacy'),
      release('384.19', '2026-12-02T00:00:00Z', 'legacy'),
      release('unknown-build', '2026-12-03T00:00:00Z', 'unknown'),
      release('3004.388.10_1-gnuton1', '2026-11-01T00:00:00Z', '3004'),
    ],
    BRANCHES,
  );

  assert.equal(latest?.tag, '3004.388.10_1-gnuton1');
});

test('invalid publishedAt is ignored', () => {
  const latest = selectLatestRelease(
    [
      release('3006.broken', 'not-a-date'),
      release('3006.102.9_1-gnuton1', '2026-11-10T00:00:00Z'),
    ],
    BRANCHES,
  );

  assert.equal(latest?.tag, '3006.102.9_1-gnuton1');
  assert.equal(selectLatestRelease([release('3006.broken', 'not-a-date')], BRANCHES), null);
});

test('newest across 3006 and 3004 wins', () => {
  const latest = selectLatestRelease(
    [
      release('3006.102.9_1-gnuton1', '2026-11-01T00:00:00Z', '3006'),
      release('3004.388.10_1-gnuton1', '2026-11-15T00:00:00Z', '3004'),
      release('386.14_2', '2026-10-01T00:00:00Z', '386'),
    ],
    BRANCHES,
  );

  assert.equal(latest?.tag, '3004.388.10_1-gnuton1');
});

test('equal timestamps tie-break natural tag order for _10 vs _9', () => {
  const publishedAt = '2026-11-20T00:00:00Z';
  const latest = selectLatestRelease(
    [
      release('3006.102.9_9-gnuton1', publishedAt),
      release('3006.102.9_10-gnuton1', publishedAt),
    ],
    BRANCHES,
  );

  assert.equal(latest?.tag, '3006.102.9_10-gnuton1');
});

test('equal timestamps tie-break natural tag order for 102.10 vs 102.9', () => {
  const publishedAt = '2026-11-20T00:00:00Z';
  const latest = selectLatestRelease(
    [
      release('3006.102.10_1-gnuton1', publishedAt),
      release('3006.102.9_1-gnuton1', publishedAt),
    ],
    BRANCHES,
  );

  assert.equal(latest?.tag, '3006.102.10_1-gnuton1');
});
