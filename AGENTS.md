# AGENTS.md

## Environment

- **Node >= 22.22.0** is required by Astro 7. `.nvmrc` pins `24.22.1`; the current shell
  uses a compatible Node 22 release.
- **pnpm only** (`pnpm-lock.yaml` is the source of truth). The version is pinned in
  `package.json` (`packageManager`) and available through Corepack:
  `corepack enable pnpm`.
- `typescript` is pinned **^6**; `astro check` fails with TS 7 (tsgo). Do not bump it
  without re-testing.

## Commands

- `pnpm dev` — dev server. Background mode:
  ```
  pnpm astro dev --background
  ```
  Manage it with `pnpm astro dev stop | status | logs`.
- `pnpm check` — type-check (`astro check`). Run before and after changes.
- `pnpm build` — static output in `dist/`, regenerate content types + sitemap.
- `pnpm stats` — refresh the GitHub stats and release-note snapshots from the API. CI runs
  it before the build; local builds use the committed snapshots.
- `pnpm test` — run the dependency-free `node:test` suite for the firmware release
  contract and the release-recency/new-indicator helpers.
- `pnpm assets` — regenerate OG image, `favicon.ico` and touch icon (needs Pillow).
- Order: `pnpm test` → `pnpm check` → `pnpm build`.
- To test the GitHub Pages sub-path locally:
  `BASE_PATH=/website.gnuton pnpm build`, then preview with the same env.
  `pnpm preview --port 4322` serves at `/website.gnuton/`.

## Architecture

- **Astro 7 + Bulma 1.0.4** (Sass `@use`), strict TypeScript, SPA navigation via
  `<ClientRouter />`. Navbar/theme JS uses **document-level event delegation** because the
  DOM is re-created on every client-side navigation; cached element refs go stale.
- **Content-driven pages**: project/site copy in `src/data/site.ts`, router data in
  `src/data/routers.ts`, values/credits/help links in `src/data/project.ts`. Components are
  presentational with typed props; pages assemble.
- **Router catalogue**: `src/data/routers.ts` is the single source of truth. Home counters,
  branch groups, firmware page cards and branch counts derive from `routers`,
  `firmwareBranches`, `routersForBranch()` and `branchById()`. Do not hardcode counts.
  The public UI groups routers by WiFi generation (WiFi 7 / 6 / 5); the numeric branch
  IDs are internal and only used to build release download links. The firmware page and
  the home featured grid use `.gm-router-grid`: four cards per row on desktop, two on
  tablet and one on phones.
  Each branch also carries its `issueUrl` and `featureRequestUrl` (see below).
  Each router also has an `assetPrefix` (and optional `assetExclude`) that maps it to its
  firmware image in the GitHub release assets.
  New models carry `newSince: 'YYYY-MM-DD'`, which drives an automatic 90-day “New” corner
  ribbon (`NEW_MODEL_WINDOW_DAYS` in `src/data/routers.ts`). Set it when adding a model;
  omit it for models that predate the current support wave. `badge` is only for manual
  labels, and the automatic ribbon takes precedence when both are present. Both the
  release and model indicators expire on the next build, not exactly at the calendar
  boundary; the daily schedule/release dispatch keeps production fresh.
- **Router search**: `src/components/RouterSearch.astro` filters cards client-side using
  `data-router-*` attributes, updates branch counts and jump links, and uses
  document-level listeners so it survives `<ClientRouter />` navigation.
- **Firmware downloads**: `src/data/firmware.ts` resolves one card per model. Assets from
  a release with a valid `firmware-release.json` manifest are matched by packaging model
  (`asset.model === assetPrefix.replace(/_$/, '')`) and keep every theme variant
  (`default`, `tuf`, `rog`, future keys); legacy assets keep the `assetPrefix` /
  `assetExclude` name match. The resolver prefers the newest stable release with a
  `default` image, then the newest stable with any variant, then the same rule for
  pre-releases. The primary asset is `default`, otherwise the first variant in preference
  order. `RouterCard` shows the version and the primary Download button; `FirmwareModal`
  renders the release date, file name, size, MD5, SHA-256, a theme selector when the model
  has multiple variants, changelog and direct GitHub links in a native `<dialog>`. The
  modal payload is embedded as JSON by each page that renders the cards (`firmware.astro`
  and the home featured grid), and the card link always points at the primary/default
  image so it works without JavaScript. The producer contract is documented in
  `docs/firmware-release-contract.md`.
- **GitHub stats and changelog**: `scripts/fetch-github-stats.mjs` (`pnpm stats`) refreshes
  both `src/data/github-stats.json` (read through `src/data/stats.ts`) and
  `src/data/github-releases.json` (read through `src/data/releases.ts`). The committed
  snapshots are the offline fallback; the daily Pages run reconciles them. The release
  snapshot carries every published tag from both repositories (3006, plus 3004/386) and
  the 384/388 archive, deduplicated by tag with the earliest publication date. For current
  firmware lines it reads `firmware-release.json` first, validates repository, tag, branch,
  asset names and sizes, attaches `model`/`variant`/`md5`/`sha256`, keeps every theme
  variant and cross-checks the manifest SHA-256 against the GitHub API asset digest.
  Releases without a valid manifest fall back to the `.md5` companion asset for the newest
  stable and pre-release of each branch. `releaseDownloads` sums both repositories from the
  deduplicated set. A `firmware-release` repository dispatch passes
  `FIRMWARE_REPOSITORY`/`FIRMWARE_TAG`; the refresh warns if the API has not caught up and
  writes a run summary. It powers `/changelog`, the per-release notes pages and the
  firmware download dialog.
- **Release banner**: `src/components/ReleaseBanner.astro` shows the newest current-line
  release, stable or pre-release, for 60 days (`RELEASE_WINDOW_DAYS` in
  `src/utils/recency.ts`) and links to its `/changelog/<branch>/<tag>/` page (falling back
  to GitHub only if the tag is missing from the snapshot). Pre-releases get the
  “New pre-release” label; stable builds keep “New release”. Dismissals are stored per
  release tag in `localStorage`, so a new tag shows the banner again. Release notes are
  rendered from the stored Markdown with `marked`; the `Date:`/`Release:` preamble is
  removed because the page header already shows the published date and tag.
- **Changelog “New” markers**: `src/data/releases.ts` selects the latest stable and the
  latest pre-release of each current line within the same 60-day window
  (`selectNewReleaseTags` in `src/utils/recency.ts`). Both channels are marked
  independently — a newer stable does not suppress the latest pre-release marker. The
  index shows a New pill per selected release plus a new-count meta line and legend; each
  per-release page shows the same New pill. The selection never marks the legacy archive.
- **Source repositories**: the Code menu links to `site.repo3006`, `site.repo3004`
  (the `...-3004.gnuton` repository) and `site.repo386` (the 386 tree in the 3004
  repository). Keep the `site.ts` constants in sync when repositories move. Issue
  reporting follows the split: `site.bugReport3006` /
  `site.featureRequest3006` target the WiFi 7 repository, while the 3004 constants
  serve WiFi 6 and WiFi 5. The support page exposes both through
  `firmwareBranches[].issueUrl` / `featureRequestUrl`; do not add a single global
  issue link.
- **Guides**: Content Collections via `src/content.config.ts`, files in
  `src/content/guides/`. Import `z` from `astro/zod`, **not** `astro:content` (deprecated in
  Astro 7). Routes: `/guides` and `/guides/[slug]`.
- **Developer docs**: `/dev-docs` and `/dev-docs/[slug]` are the canonical home for the
  shared architecture docs in `src/data/dev-docs/` (six Markdown pages). `src/data/devDocs.ts`
  renders them with `marked`; `DevDocsMermaid.astro` lazy-loads the Mermaid chunk only on
  these pages and re-renders on theme changes/SPA navigation. File links point to the 3006
  repository; the 3004 tree shares most of `release/src/router`. Edit docs with
  `.opencode/skills/anti-slop/SKILL.md` and check paths and claims against the 3006 source.
  There is no sync script or snapshot job for these docs; normal site PRs deploy changes.
- **Routes**: `/`, `/features`, `/firmware`, `/changelog`, `/changelog/[branch]/[slug]`,
  `/about`, `/guides`, `/guides/[slug]`, `/dev-docs`, `/dev-docs/[slug]`, `/support`,
  `/rss.xml`, `/robots.txt`, `404.astro`.
- **Images**: router PNGs live in `public/images/routers/` and must keep real alpha
  transparency. Reuse images for aliases/revisions that are physically identical.

## Base path and URLs

- Deployment injects `SITE_URL` and `BASE_PATH` (GitHub Pages project sites), resolved
  from the Pages API with a default-project fallback. Local builds default to a root base
  path. Preview builds also set `PUBLIC_IS_PREVIEW=true`, which adds `noindex` to every
  page and shows a “Preview build” banner.
- **All internal links/assets must go through `withBase()`** from `src/utils/url.ts`.
  Do not write `/about` or `/images/...` directly in components. Use `withoutBase()` for
  active-link checks.
- Markdown internal links must be **relative** (`../../firmware/`), because Markdown is not
  rewritten with the base path.
- Canonical URLs use `Astro.url.pathname` + `Astro.site`; RSS and robots use
  `withBase()`/`absoluteUrl()`. Sitemap handles the base path through the Astro config.
- Public URL helpers: `withBase`, `withoutBase`, `absoluteUrl`.

## Styling (Bulma via Sass)

- Single entry: `src/assets/styles/main.scss`. Tokens flow two ways: the `@use 'bulma/sass'
  with (...)` block and the `--gm-*` custom properties. Project classes are prefixed `gm-`.
- **Never override Bulma classes or use `!important`** — use a `gm-` class or token.
  Bulma's dark-theme `is-outlined` button resolves to a near-black colour, so the project
  uses its own `gm-button-outline` class.
- **Theming**: `data-theme` on `<html>`; `[data-theme='light']` flips every `--gm-*` token.
  First visit follows `prefers-color-scheme`, the navbar toggle persists to `localStorage`,
  and the theme is re-applied after SPA navigation. BaseLayout's inline script prevents a
  flash before paint. Don't hardcode colours.
- **Sass gotchas (Bulma 1.0.4 + Dart Sass 1.106)**:
  - `@use ... with`: commas separate variable/value pairs → font stack must be parenthesised.
  - Only some variables are configurable; adjust tokens in CSS instead.
  - Bulma 1.x removed `columns is-variable` — use `style="--column-gap: …"`.
  - `astro.config.mjs` silences Bulma's legacy `if()` Sass deprecations — keep.

## Routers and images

- To add support, use the skill at `.opencode/skills/add-router-model/SKILL.md` (or read
  `references/router-data.md` and `references/image-sources.md`).
- Image helper:
  `python3 .opencode/skills/add-router-model/scripts/prepare-router-image.py <source> <output>`.
- Preferred source: `http://nw-dlcdnet.asus.com/plugin/productIcons/<MODEL>.png` (HTTP).
  Fallback: ASUS product-page gallery (`dlcdnwebimgs.asus.com/gain/<uuid>/`).
- The script rejects images without transparent pixels, crops margins and only downscales.
  Never commit flattened JPGs or hotlink ASUS images.
- Keep the featured home-page list to six cards (`featured: true`).

## Deployment

- `.github/workflows/pages.yml` is the single Pages pipeline:
  - `🧪 Check & build` runs for every push except `gh-pages`, every pull request except
    `closed`, the daily `schedule`, and `repository_dispatch` with type
    `firmware-release`. It resolves the Pages origin/base path, refreshes the GitHub stats
    and release-note snapshots with `pnpm stats` (`GITHUB_TOKEN`, plus
    `FIRMWARE_REPOSITORY`/`FIRMWARE_TAG` from the dispatch payload), runs `pnpm check` +
    `pnpm build`, uploads `dist`, and on non-PR events uploads the refreshed
    `github-stats.json`/`github-releases.json` as the one-day `data-snapshots` artifact.
    The build job has read-only permissions.
  - `🚀 Deploy to GitHub Pages` (`needs: build`) runs on `main` pushes, manual runs, the
    daily schedule and firmware dispatches, downloads `dist`, and pushes it to `gh-pages`
    with `JamesIves/github-pages-deploy-action`. It uses `clean-exclude` for `pr-preview/`
    and `CNAME` plus `force: false` so production deploys never delete previews, a
    custom-domain file, or rewrite the whole branch.
  - `💾 Commit data snapshot` (`needs: build`) runs on `repository_dispatch` and `schedule`
    only. It checks out the default branch, downloads the `data-snapshots` artifact into
    `src/data`, does nothing when the JSON is unchanged, otherwise commits as
    `github-actions[bot]` with `[skip ci]`, rebases onto the default branch and pushes
    with the `SNAPSHOT_TOKEN` secret (a repository-admin token that can bypass the
    `main-protection` ruleset, because `GITHUB_TOKEN` cannot bypass rulesets and org
    policy blocks Actions-created PRs). It uses the `data-snapshot` concurrency group.
  - `👀 Publish PR preview` (`needs: build`) runs for same-repository pull requests at
    `/<repo>/pr-preview/pr-<number>/` with `PUBLIC_IS_PREVIEW=true` (adds `noindex` and a
    preview banner) and uses `rossjrw/pr-preview-action` to deploy and comment a sticky link.
  - `🧹 Remove PR preview` (`needs: build`, `always()`) runs when a same-repository PR
    closes and removes the preview.
- The deploy, preview and cleanup jobs share the `gh-pages` concurrency group. Do not run
  two writers to `gh-pages` concurrently. The snapshot job is independent and uses the
  `data-snapshot` group. The build job uses `ci-${{ github.ref }}` and cancels superseded
  non-`main` builds.
- Artifact uploads must set `include-hidden-files: true`; `dist/.nojekyll` must survive or
  GitHub Pages can run Jekyll and drop the `_astro/` assets.
- GitHub Pages must be enabled with **Source: Deploy from a branch**, branch `gh-pages`,
  folder `/ (root)`. Do not switch it back to "GitHub Actions": PR previews live in
  subdirectories of the same branch.
- Fork PRs still run the read-only check/build job; preview and cleanup are skipped because
  the preview action needs a write token.
- The Pages origin/base path is resolved from the GitHub Pages API by the build job, with a
  fallback to the default project URL before Pages is enabled. Custom domains follow
  automatically.
- `docs/ci-pipeline.md` is the canonical trigger/job map. Update it when triggers or jobs
  change; the build and cleanup jobs write it into their run summaries.

## SEO / content rules

- Site URL is injected at build time; keep `astro.config.mjs` env-based. `site.url` in
  `src/data/site.ts` is a local fallback only.
- `robots.txt` and the RSS feed are generated routes, not public files.
- Keep factual firmware claims in sync with the upstream README: supported models, branch
  numbers, release links, Repeater/AiMesh note. Do not invent model support or version
  numbers.
- Flashing is risky: keep the warnings on the home, firmware and guide pages.
- Social share image is `public/og-image.png` (generated by `pnpm assets`).

## Verification

Before finishing:

1. `pnpm test`
2. `pnpm check`
3. `pnpm build` (and, for deployment-sensitive changes,
   `BASE_PATH=/website.gnuton pnpm build` + preview). To exercise the PR preview path:
   `SITE_URL=https://asuswrt-merlin.github.io BASE_PATH=/website.gnuton/pr-preview/pr-1 PUBLIC_IS_PREVIEW=true pnpm build`,
   then preview at `/website.gnuton/pr-preview/pr-1/`.
4. Browser pass: both themes, mobile width, keyboard navigation, mobile menu.
5. Search changes: filter by model, alias and WiFi generation; test Clear, Escape and the
   no-results state.
6. Router changes: check the PNG loads, the card shows the latest version and the automatic
   NEW ribbon for a model with a recent `newSince`, the download dialog shows the release
   date, MD5, SHA-256, changelog and working download/GitHub buttons, and the model appears
   under the right `/firmware#wifi-*` anchor. For a release
   with multiple themes, select each variant and confirm the file, size, both checksums and
   download URL change; the card link must stay on `default`.
7. Firmware contract changes: run `pnpm test` (unit fixtures cover valid and
   invalid manifests, schema/repository/branch checks and legacy `.md5` parsing). For a
   live refresh run `FIRMWARE_TAG=... GITHUB_TOKEN=... pnpm stats` and check the run
   summary for the trigger, manifest coverage and any API-not-caught-up warning. Exercise
   the variant UI by injecting a synthetic release into `src/data/github-releases.json`,
   building, and checking the dialog payload and default card link; remove the fixture
   before committing. Legacy releases and the 386 card must still resolve through `.md5`.
8. Changelog changes: check the banner link opens the matching notes page, every branch
   section anchor works, legacy releases still render, and top-menu Changelog is active on
   both the index and detail pages. Verify a release with no body shows the fallback note.
9. Developer docs changes: read `.opencode/skills/anti-slop/SKILL.md` before editing prose;
   check every changed file path and code claim against the 3006 source tree; verify all
   Mermaid diagrams render in both themes, TOC anchors resolve, the Mermaid chunk is not
   loaded on other pages, and a `BASE_PATH` build plus SPA navigation to/from `/dev-docs/`
   keeps links and diagrams working.
10. Workflow changes: validate with
   `docker run --rm -v "$PWD:/repo" -w /repo rhysd/actionlint:latest`, then exercise a
   branch push (`🧪` only), a same-repo PR (`🧪 → 👀`), close (`🧹`), and merge (`🧪 → 🚀`).
   For dispatch changes, send a `firmware-release` dry run and confirm
   `🧪 → 🚀 → 💾`, the snapshot artifact, the `[skip ci]` commit and that
   `gh-pages/.nojekyll` survives the artifact handoff.

## Documentation

- Firmware release contract: `docs/firmware-release-contract.md`
- Developer docs: `src/data/dev-docs/` (anti-slop skill: `.opencode/skills/anti-slop/SKILL.md`)
- Firmware source (3006): https://github.com/Asuswrt-Merlin/asuswrt-merlin.ng-3006.gnuton
- Astro: https://docs.astro.build
- Bulma: https://bulma.io/documentation/
- Content collections: https://docs.astro.build/en/guides/content-collections/
- GitHub Pages deployment: https://docs.github.com/en/pages
