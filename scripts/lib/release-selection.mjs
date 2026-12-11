/**
 * Release selection helpers for the GitHub snapshot refresh.
 *
 * The website banner must surface the newest release of the current firmware
 * lines whether it is stable or a pre-release. The script keeps the per-branch
 * firmware card selection separate (`latestFor`), so a pre-release here only
 * affects the home-page banner and the release snapshot metadata.
 */

/**
 * Pick the newest published release across the given current-line branches.
 * Invalid dates are ignored; a release from a legacy or unknown branch never
 * wins. Equal timestamps tie-break by natural tag order (`_10` after `_9`,
 * `102.10` after `102.9`) so the result is deterministic.
 *
 * @param {ReadonlyArray<{tag: string, branch: string, publishedAt: string}>} releases
 * @param {ReadonlySet<string>} branches
 */
export function selectLatestRelease(releases, branches) {
  const tags = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
  let latest = null;
  for (const release of releases) {
    if (!branches.has(release.branch)) continue;
    const published = Date.parse(release.publishedAt);
    if (Number.isNaN(published)) continue;
    const latestPublished = latest ? Date.parse(latest.publishedAt) : Number.NaN;
    if (
      !latest ||
      published > latestPublished ||
      (published === latestPublished && tags.compare(release.tag, latest.tag) > 0)
    ) {
      latest = release;
    }
  }
  return latest;
}
