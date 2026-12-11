# Router data reference

File: `src/data/routers.ts`

## RouterModel fields

| Field | Required | Meaning |
| --- | --- | --- |
| `id` | yes | Stable, kebab-case identifier, unique across the file. |
| `name` | yes | Primary marketing name, including revision when relevant (`RT-AX82U v2`). |
| `aliases` | no | Other names for the same hardware (`GT-BE25000`, `RT-AX95Q v1`). |
| `branch` | yes | `3006`, `3004` or `386`. |
| `image` | yes | Filename inside `public/images/routers/`. Reuse for identical shells. |
| `assetPrefix` | yes | Prefix of the model's GitHub release image, e.g. `RT-AX82U_V2_`. Aliases can differ from the card name (`RT-BE58M` uses `RT-BE58U_`). |
| `assetExclude` | no | Asset-name fragments for alternate images to skip, e.g. `['_V2_']` or `['NO-DSL']`. |
| `asusUrl` | yes | Official ASUS product or store page. |
| `newSince` | for new models | ISO date (`YYYY-MM-DD`) when the model became a new catalogue entry / newly supported model. Drives the automatic 90-day “New” ribbon (`NEW_MODEL_WINDOW_DAYS`). Set it when adding a model; omit it for models that predate the current support wave (e.g. GT-BE98). The ribbon expires on the next build, not exactly at the calendar boundary. |
| `badge` | no | Manual short label only. Do not use it for `New`: set `newSince` instead. When both are present, the automatic ribbon takes precedence. |
| `note` | no | Short firmware or hardware warning shown on the card and included in search. |
| `featured` | no | Show on the home page. Keep the featured list to six cards. |

## Branches

| ID | Anchor | Generation | Models |
| --- | --- | --- | --- |
| `3006` | `/firmware#wifi-7` | WiFi 7 | GT-BE98 / GT-BE25000, RT-BE58M (RT-BE58U v1), RT-BE82U, RT-BE82M |
| `3004` | `/firmware#wifi-6` | WiFi 6 / WiFi 6E | DSL-AX82U, RT-AX82U, RT-AX92U, TUF-AX5400, TUF-AX3000, RT-AX58U, RT-AX5400, ZenWiFi XT8, ZenWiFi ET8 |
| `386` | `/firmware#wifi-5` | WiFi 5 / DSL | DSL-AC68U |

The website shows the WiFi generation label, not the numeric branch. Keep the numeric value
in the data because it drives the GitHub release filters.

A new branch requires more than an entry: update `firmwareBranches`, the branch anchors in
`RouterCard.astro`, the stats/copy on the home page and the firmware page, and this table.

## Things that derive automatically

- `routers.length` — home-page “supported builds” counter and the search total.
- `new Set(routers.map((router) => router.image)).size` — home-page “router families”
  counter (deduplicates shared images for revisions).
- `routersForBranch(version)` — counts and model grids per WiFi generation.
- `branchById(version)` — the WiFi generation label and release links for a model.
- `isNewModel(router)` — automatic New ribbon for a recent `newSince`; it takes precedence
  over a manual `badge`.

Do not hardcode new counts in pages.
