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
 * wins.
 *
 * @param {ReadonlyArray<{branch: string, publishedAt: string}>} releases
 * @param {ReadonlySet<string>} branches
 */
export function selectLatestRelease(releases, branches) {
  let latest = null;
  for (const release of releases) {
    if (!branches.has(release.branch)) continue;
    const published = Date.parse(release.publishedAt);
    if (Number.isNaN(published)) continue;
    if (!latest || published > Date.parse(latest.publishedAt)) latest = release;
  }
  return latest;
}
