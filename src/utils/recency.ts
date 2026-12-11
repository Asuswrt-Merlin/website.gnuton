/**
 * Recency windows shared by the release banner, the changelog markers and the
 * new-model ribbon.
 *
 * This module is dependency-free on purpose: the Node test suite imports it
 * directly, and both the banner and the release data need the same window.
 */

export const DAY_MS = 86_400_000;
export const RELEASE_WINDOW_DAYS = 60;

export function isWithinDays(value: string, days: number, now = Date.now()): boolean {
  const timestamp = Date.parse(value);
  return !Number.isNaN(timestamp) && now - timestamp < days * DAY_MS;
}

export interface ReleaseRecencyItem {
  tag: string;
  publishedAt: string;
  branch: string;
  prerelease: boolean;
}

/**
 * Deterministic natural ordering for tags: numeric segments compare by value,
 * so `_10` sorts after `_9` and `102.10` after `102.9`.
 */
export const TAG_COLLATOR = new Intl.Collator('en', {
  numeric: true,
  sensitivity: 'base',
});

export function compareTags(first: string, second: string): number {
  return TAG_COLLATOR.compare(first, second);
}

/**
 * Select the newest stable and the newest pre-release of every current-line
 * branch (legacy builds never qualify). Both channels are marked
 * independently: a newer stable does not hide the latest pre-release.
 *
 * Equal publication timestamps tie-break by natural tag order so the result is
 * deterministic. Invalid dates are skipped before the channel comparison, so a
 * broken first entry cannot win a channel.
 *
 * The returned Set is keyed by `${branch}:${tag}` so the same tag published in
 * two different firmware lines cannot mark the wrong branch.
 */
export function selectNewReleaseTags(
  releases: readonly ReleaseRecencyItem[],
  now = Date.now(),
  windowDays = RELEASE_WINDOW_DAYS,
): Set<string> {
  const latest = new Map<string, ReleaseRecencyItem>();

  for (const release of releases) {
    if (release.branch === 'legacy') continue;
    const published = Date.parse(release.publishedAt);
    if (Number.isNaN(published)) continue;

    const key = `${release.branch}:${release.prerelease ? 'pre' : 'stable'}`;
    const current = latest.get(key);
    const currentPublished = current ? Date.parse(current.publishedAt) : Number.NaN;

    if (
      !current ||
      published > currentPublished ||
      (published === currentPublished && compareTags(release.tag, current.tag) > 0)
    ) {
      latest.set(key, release);
    }
  }

  const tags = new Set<string>();
  for (const release of latest.values()) {
    if (isWithinDays(release.publishedAt, windowDays, now)) {
      tags.add(`${release.branch}:${release.tag}`);
    }
  }
  return tags;
}
