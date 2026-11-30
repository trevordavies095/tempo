# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [2.13.0] - 2026-11-30

### Added
- **Personal best trophies** - A Workout that holds an all-time best effort (a first effort at a distance included) shows a trophy on its dashboard card and in the Activities list. Its Workout overview has a New Personal Best banner with each distance, time, and how much faster it was. Both go away once every best it holds has been beaten.
- **`personalBests` on Workouts** - `GET /workouts` items and `GET /workouts/{id}` list the all-time best efforts each Workout holds now (`distance`, `distanceM`, `timeS`; empty when none), so every client shows the same trophies. The detail adds `previousTimeS`, the best among Workouts that started earlier (null for a first effort). The command center uses it in place of its own matching, so the banner also counts an earlier run the same day. No migration.

### Fixed
- **Date filters use your local day** - The Activities and dashboard date filters, and the Insights Personal Records ranges (This year, custom), cut days at UTC midnight, so an evening run west of UTC (for example 9 pm in New York) was filtered as the next day. `GET /workouts` and `GET /stats/best-efforts` now take the same optional `timezoneOffsetMinutes` as the other stats endpoints, and the command center sends it. With an offset, best-effort `workoutDate` / `previousWorkoutDate` are local dates too. Without one, both endpoints keep UTC days, so existing clients see no change. **Daily driver:** the iOS app keeps UTC days on these two endpoints until it sends the offset ([tempo-ios-app#89](https://github.com/trevordavies095/tempo-ios-app/issues/89)).
- **52-week chart dates** - Week labels and month ticks on the dashboard 52-week chart showed a day early west of UTC, because API dates (`yyyy-MM-dd`) were read as UTC midnight. The dashboard's default 7-day workout list also used UTC dates. Week numbers in the chart link no longer slip by a week across a daylight-saving change.
- **Screens refresh after changes** - After a crop, the Workout overview's time series and Similar runs now refresh, and Insights refreshes after any Workout edit, crop, delete or import. Before, they stayed stale until reload or a refetch on focus. A Tempo export restore now refreshes every cached screen, including the heart-rate zones on Settings (which loaded once and ignored the refresh). Media uploads and deletes refresh thumbnails on the dashboard and Activities. Renaming or retiring a shoe updates open Workouts. After **Sync now** on the intervals.icu card imports runs, the dashboard and lists show them.

### Changed
- **Frontend refreshes by what changed** - `frontend/lib/queries.ts` holds every server read's key and fetch, and `invalidateAfter(change)` maps each change (Workout edited, cropped, deleted, imported, recalculated, shoes, zones, restore) to the reads it affects. Mutations report what happened instead of listing keys. This replaces `lib/queryUtils.ts`, 15 hand-written invalidation calls and four copies of the Similar runs query.
- **Frontend unit tests** - Vitest (`npm test` in `frontend/`), run in CI with lint. The first tests cover the refresh rules and local-date parsing.
- **One local calendar module** - Stats endpoints, the Workouts date filter and best efforts share one `LocalCalendar` for local days, Monday-start weeks and their UTC windows, in place of 16 inline offset conversions and an unused `TimezoneHelper`. The command center has a matching `lib/localCalendar.ts` for parsing and formatting `yyyy-MM-dd` and the browser offset, replacing five copies.
- **Docs rewrite** - The README and the install, deployment, user guide, developer and troubleshooting pages are rewritten, most of them much shorter.

### Security
- **Dependency updates (#298)** - Next.js 16.4.1 → 16.4.6 and the `minimatch` used by the frontend's lint tooling 10.2.6 → 11.0.9, for the open Dependabot alerts (all medium).

## [2.12.0] - 2026-11-19

### Added
- **Backfills off the default start path (#218, Phase B)** - Normal API starts no longer run backfills. After migrations, one query checks `CompletedBackfills` and logs `Startup backfills: all 7 complete; none run`. A library with no workouts records them all complete. A library with workouts and unrecorded backfills (an install that skipped versions, or a restore cut short) logs a warning naming them and the catch-up command. New host command `dotnet Tempo.Api.dll backfill [--force]` (like `reset-password`) applies migrations, runs every backfill not yet recorded (or all with `--force`), and exits 0 when all are recorded, 1 otherwise. A Tempo ZIP restore now repairs restored workouts *before* the job reports **Completed** instead of afterwards in the background, even if the restore was cancelled partway. A backfill that did work runs once more right away, so a single command, restore, or `run` start records it. `Tempo:Backfills:OnStartup` defaults to `skip`; `run` / `force` remain as one-shot background opt-ins for hosts without `exec`. **Upgrade note:** Tempo 2.11.0 and earlier run every backfill on every start. Installs that already ran #218 Phase A are recorded complete and see no change. Installs upgrading straight from 2.11.0 or earlier get the warning on first start: run `docker compose exec api dotnet Tempo.Api.dll backfill` once (or set `TEMPO_BACKFILLS_ON_STARTUP=run` for one start). Production Compose now defaults `TEMPO_BACKFILLS_ON_STARTUP` to `skip`.
- **Backfills stop running on every start (#218, Phase A)** - One background runner replaces the seven startup backfill workers and runs them one at a time instead of all at once. When a pass finds nothing to do (`0 of 0`), the backfill is recorded in a new `CompletedBackfills` table (name, version, time), and later starts skip it: `Startup backfills: all 7 complete; none run`. Each backfill has a version, so changing one makes it run again. `Tempo:Backfills:OnStartup` gains `force` (run all, recorded or not); `run` now means "run what isn't recorded complete"; `skip` is unchanged. A Tempo ZIP restore that imports workouts clears the records and runs every backfill immediately, in every mode, so older exports are repaired without a restart (previously only best efforts ran on restore; the rest waited for the next start). A failed backfill isn't recorded and runs again next start. **Upgrade note:** the first start after upgrading runs all seven once (each `0 of 0` on a current library) and records them; later restarts run none. A migration adds the `CompletedBackfills` table. Phase B (taking the backfills off the default start path) is a later release.
- **Startup backfill contract (#217)** - New `Tempo:Backfills:OnStartup` = `run` (default) | `skip` (`TEMPO_BACKFILLS_ON_STARTUP` in production Compose `.env`). Startup logs one line naming the seven backfills, or that they are skipped. `skip` registers none of the startup-only workers; the best-effort worker skips its startup pass but still runs after a Tempo ZIP restore. Unknown values fail startup. `/ready` still never waits on backfills. Docs: an upgrade runbook replaces the four-step "Updating" section (back up, matching api/frontend tags, no restart during an import job, since restart marks it `interrupted` and deletes its archive, then wait for each backfill to log `0 of 0` / `N of N`).
- **`GET /stats/weekly` optional `referenceDate`** - Same `yyyy-MM-dd` week-selection semantics as `GET /stats/weekly-recap` and `GET /stats/relative-effort`: the Monday–Sunday week containing the date (local calendar under `timezoneOffsetMinutes`) is the current week and the week before it the previous week, so clients can load daily distances for a past week. Omitting the param preserves today's behavior and response. Invalid dates return `400 { error }`. Response shape unchanged.
- **Insights page (#278, #285, #286)** - The command center has a new **Insights** page (nav link after Activities). A summary row shows total runs, running since, and all-time records set this year. Personal Records has a range picker (all time, this year, custom) with the previous best each record beat. Weather Extremes and Data Coverage sit beside and below it.
- **Weekly Recap card on the dashboard (#277, #284)** - Replaces the This Week card. It shows Distance, Runs, Time and Elevation for the week, each with an arrow against the trailing three-week average, plus year-to-date distance. Arrows match the iOS app, and are hidden while the current week has no runs yet instead of showing four red down arrows.
- **Activities date filter (#275)** - Filter Activities by date with presets or a custom range.
- **Laps or Splits on the Workout overview (#275)** - The table reads "Laps" when every row is a device lap, otherwise "Splits". On structured workouts, non-active laps get a tag: Warm-up, Rest, Recovery, Interval, Cool-down, Other.

### Changed
- **Login behind a reverse proxy (#220)** - The API now honors `X-Forwarded-Proto` / `X-Forwarded-For` from trusted peers only (loopback and private ranges by default, one hop; override with `Tempo:Proxy:TrustedNetworks`), so `Request.IsHttps` and client IPs reflect the edge proxy. Session cookies stay `Secure` in Production by default. New `Cookie:Secure` (`TEMPO_COOKIE_SECURE` in production Compose `.env`) forces the flag; `false` is an explicit opt-out for plain HTTP on a trusted LAN and logs a startup warning. Login logs a warning when a `Secure` cookie is sent over plain HTTP to a non-localhost host, which the browser will drop. Invalid `Cookie:Secure` or trusted-network values fail startup. Logout now clears the cookie with the same options as login. New docs page: [Reverse Proxy and Login Cookies](docs/deployment/reverse-proxy.md).
- **Docs: daily driver scope rule** - CONTEXT.md now says units, default shoe and shoe create/edit/retire live on both the command center and the daily driver, while configuration that recalculates or needs a desk (zones, thresholds editing, crop, ZIP import/export, recalculations, password, API keys, intervals.icu, shoe delete) stays on the command center; adds a **Similar runs** glossary entry.
- **Route comparison matches iOS Similar Runs (#279, #280)** - Time and pace differences read from the viewed run's side ("This run −1:12 faster"), the Trend word uses the same slope rule as iOS, and the pace axis plots faster paces higher.
- **Frontend lint in CI (#282)** - `npm run lint` is clean and now runs on pull requests.

### Fixed
- **Device names for every Garmin** - FIT workouts from a Garmin other than the seven Tempo knew by name (Forerunner 945/945 LTE/955/965, Fenix 7S/7/7X) showed only `Garmin`. Device and manufacturer names now come from the product tables in the `Garmin.FIT.Sdk` package (bumped to 21.221.0), about 500 Garmin products and 250 manufacturers, so each package bump adds new watches. Regional and case-size variants share one name (`Forerunner 945` for the Asia model, `Fenix 8` for 43 and 47 mm), keeping the sizes Garmin sells as separate models (`Forerunner 265S`, `Fenix 7X`). A Garmin product ID the SDK doesn't know yet shows as `Garmin (product 4536)` instead of `Garmin`. Manufacturer codes above 255 are no longer guessed to be Garmin, so Coros, Zwift and Strava files are no longer labelled `Garmin`; Stryd files (code 95) now read `Stryd`, and code 94 is Sound of Motion, not Stryd. A new **device name** backfill renames existing FIT workouts whose device is only a brand (`Garmin`, `Coros`, ...) or `Product N`, using the device info already stored with the workout; any other name is left alone. **Upgrade note:** after upgrading, the startup log warns that 1 of 8 backfills has not completed; run `docker compose exec api dotnet Tempo.Api.dll backfill` once.
- **Crop keeps the cropped route and splits** - Cropping a workout imported from a GPX, FIT, or HealthKit file no longer puts the full uncropped route and distance splits back. Crop ran a split recalculation afterwards that re-read the original track from the stored file. Workouts cropped before this fix still show the full route and splits; cropping one again with 0 seconds trimmed from each end restores the cropped route and splits. **Known gap:** recalculating splits (per workout, or for all workouts after a unit change) on a cropped workout imported from a file still restores the full route, because that path also re-reads the stored file.
- **Re-importing a summary-only workout fills heart-rate metrics** - When a duplicate import upgrades a workout (for example a Strava CSV row, then its FIT file), time in zones, Relative Effort and best efforts are now recomputed, including when the FIT file only changes average heart rate or duration. Before, only splits were rebuilt. Workouts already upgraded this way are not repaired yet.
- **One Relative Effort rule for every recalculation** - Import, crop, the single and bulk Relative Effort recalculations, and zone updates now share one rule: without saved heart-rate zones Relative Effort is left as it is; with zones it is replaced, and cleared when the workout has no heart-rate data. A settings row created only by unit preference, default shoe or import unit preference (all zones 0) now counts as no zones, so it no longer overwrites Relative Effort with 0, and the single-workout recalculation answers "zones not configured" for it. Before, import, bulk recalculation and zone updates kept the old value instead of clearing it. The bulk recalculation and zone update only include workouts with heart-rate data, so for them the rule should change nothing in practice. They still save once at the end; a workout whose recalculation fails is now reverted, so its half-computed values are not saved with the rest.
- **Best efforts no longer depend on Relative Effort** - On import, duplicate upgrade and crop, best efforts are updated even when the Relative Effort step fails.
- **Crop no longer reports failure after cropping** - If recomputing heart-rate metrics fails after the crop is saved, the crop endpoint logs it and returns the cropped workout instead of an error, so a retry does not crop twice.
- **Last EF `First`/`FirstOrDefault` warnings (#236 follow-up)** - The weekly recap aggregate (`GET /stats/weekly-recap`, dashboard) and the similar-routes route lookup no longer log `The query uses the 'First'/'FirstOrDefault' operator without 'OrderBy'…`. Both return at most one row and now say so with `SingleOrDefault`. Integration tests now fail on this warning instead of letting it reach production logs.
- **One-row settings tables (#236)** - `UserSettings` and `IntervalsIcuConnections` are now one row each, enforced by Postgres (unique index on a constant). **Upgrade note:** the migration keeps the most recently updated row in each table and deletes any extras; startup logs a warning with the count before it does. Every read goes through one ordered helper, so EF no longer logs `The query uses the 'First'/'FirstOrDefault' operator without 'OrderBy'…` on page loads or intervals.icu sync ticks. Settings writes that create the row (zones, unit preference, thresholds, default shoe, import unit preference, intervals.icu connect) retry once when a concurrent request inserted it first, updating that row instead of failing. `PUT /settings/default-shoe` now validates the shoe before creating a settings row.
- **Faster similar routes (#274)** - `GET /workouts/{id}/similar-routes` loads only the columns it needs and filters candidates by distance in SQL, instead of loading every candidate's raw import files.
- **52-week chart no longer flashes km (#281)** - The dashboard chart waits for the unit preference before drawing.

## [2.11.0] - 2026-11-01

### Added
- **Best efforts by date range and PR history** - `GET /stats/best-efforts` accepts `from` / `to` (inclusive, UTC `yyyy-MM-dd`) for the fastest effort per distance among workouts in that range, with distances that have no effort left out. `since` returns, per distance, the latest effort on or after `since` that beat every earlier-dated effort. Each row includes `previousTimeS`, `previousWorkoutId`, and `previousWorkoutDate` for the best it beat. All three are null without `since` and on a first effort at a distance. With `from` + `since`, the previous best only counts efforts from `from` on (season bests). History follows workout dates, so importing an old archive or deleting or cropping a workout can't produce a false PR. A malformed date or `from` > `to` returns `400 { error }`. With no parameters the endpoint returns the same rows as before; ties go to the earliest workout.
- **Threshold pace and HR (Settings → Training Configuration)** - New `GET` / `PUT /settings/thresholds` with `thresholdPaceS` (s/km, 120–900) and `thresholdHeartRateBpm` (60–230), both nullable; `PUT` replaces both, and out-of-range values return `400 { error }`. The response also includes a read-only `suggestedThresholdPaceS` and its `suggestedFrom` (`5K` / `10K` effort, time, date, workout), worked out with Daniels–Gilbert from best 5K/10K efforts in the last 90 days, including segments inside longer runs. A migration adds the two columns to `UserSettings`; Tempo ZIP export and restore carry them.
- **Observed max HR** - `GET` / `PUT /settings/heart-rate-zones` (and `POST …/update-with-recalc`) add `observedMaxHeartRateBpm`: the highest workout max HR in the last 12 months, ignoring readings above 230. It is shown next to the zones card and never feeds the zones.
- **Device lap intensity, trigger, and step index** - FIT imports now keep each lap's `intensity` (`active`, `rest`, `warmup`, `cooldown`, `recovery`, `interval`, `other`), `trigger` (`manual`, `distance`, `time`, `position_start`, `session_end`, …), and structured-workout `stepIndex`. `GET /workouts/{id}` splits always include all three (JSON `null` on distance splits and on HealthKit, Strava CSV, and GPX workouts). A migration adds three nullable columns to `WorkoutSplits`. Existing FIT workouts are filled once by a startup backfill that reparses the stored FIT file and updates device laps in place (other lap values are untouched); cropped workouts, lap-count mismatches, and workouts without a stored FIT file stay null. Tempo ZIP export/import carries the fields; older exports restore them as null. Stored FIT lap JSON now records `trigger` in snake_case instead of PascalCase. Additive; existing clients ignore unknown fields.
- **Weekly recap: HR zone time, moving time, longest run, runs by type** - `GET /stats/weekly-recap` `metrics` adds `zoneSecondsZ1`…`zoneSecondsZ5` (the week's seconds in each HR zone, summed from each workout's stored `heartRateZoneTimes`; null for a week with no HR series, trailing average over weeks with a value), `movingTimeS` (moving time, falling back to elapsed), `longestRunDistanceM` and `longestRunDurationS` (independent maxima; 0 for a week with no runs), each with current / previous / trailing 3-week average / delta, plus current-week `runsByType` counts keyed by run type (`Unspecified` for untyped runs). Each week is now one aggregate query. Additive; existing clients ignore unknown fields.
- **New run types** - Tag and filter runs as `Recovery`, `Walk-Run`, `Threshold`, `Intervals`, `Hills`, or `Fartlek`, alongside `Easy Run`, `Long Run`, `Workout`, and `Race`. `Threshold` covers tempo/threshold sessions (named to avoid clashing with the product). `PATCH /workouts/{id}` and the `GET /workouts` `runType` filter now publish the full set as an OpenAPI enum, and the PATCH body is documented. Existing values and workouts are unchanged; imports still default to `Easy Run`.
- **Settings → Account → API key** - Generate, show, copy, and revoke your Tempo API key from the browser instead of `curl`. New `POST /auth/api-keys/{id}/reveal` (session only) returns the full key; `GET /auth/api-keys` items include `canReveal`. New keys are stored hashed (authentication) and AES-GCM encrypted with a key derived from `JWT:SecretKey` (reveal). Keys created before this release keep working but cannot be shown; rotating `JWT:SecretKey` has the same effect.
- **`GET /workouts/{id}/similar-routes` heart-rate fields** - Each match may include `avgHeartRateBpm`, `avgHeartRateDifferenceBpm` (match − subject; negative = lower HR than the subject; null when either side lacks HR), plus `name` and `runType`. Additive; existing clients ignore unknown fields.
- **`GET /stats/relative-effort` optional `referenceDate`** - Same `yyyy-MM-dd` week-selection semantics as `GET /stats/weekly-recap` so clients can load relative-effort stats for a historical Monday–Sunday week; omitting the param preserves today’s behavior. Invalid dates return `400`.
- **OpenAPI response schemas for coach/CLI integration endpoints** - Documented `200` (and error) response bodies in `docs/openapi.json` for `GET /workouts`, `/workouts/{id}`, `/workouts/{id}/time-series`, `/workouts/{id}/similar-routes`, `/stats/weekly-recap`, `/stats/relative-effort`, `/stats/best-efforts`, `/shoes`, `/settings/heart-rate-zones`, `/settings/unit-preference`, and `/auth/me`. Handlers return named DTOs wired via `.Produces<T>`; payloads are unchanged. CI continues to keep the committed OpenAPI file in sync with Swashbuckle generation.

### Changed
- **Best efforts are stored per workout** - The single `BestEfforts` record table is replaced by `WorkoutBestEfforts` (one row per workout and distance it covers, removed with the workout). Import, crop, and delete keep the rows current, and `POST /stats/best-efforts/recalculate` rebuilds every workout. **Upgrade note:** the migration copies existing records over so all-time bests stay correct, then a startup backfill computes every workout (progress logged every 200). Date-range and `since` results only cover workouts the backfill has reached. Tempo ZIP export no longer writes `best-efforts.json`, restore ignores it in older archives, and `bestEfforts` is removed from import-job statistics.
- **`maxHeartRateBpm` is always resolved** - On the heart-rate-zones endpoints, `maxHeartRateBpm` is now never null: 220 − age (age-based), the Karvonen max, the top of zone 5 (custom), or 190 with no settings. Clients that treated null as "not Karvonen" should read the zone method instead.
- **Time in HR zones is stored per workout** - `heartRateZoneTimes` on `GET /workouts/{id}` (and crop's detail-shaped payload) now reads zone seconds saved on the workout, computed alongside Relative Effort from the HR series on import, crop, and Relative Effort recalculation. Changing zones in Settings updates historical zone times only when you recalculate, the same as Relative Effort. Existing workouts are filled once by a startup backfill using the current zones. The response shape is unchanged; the stored values are not part of the Tempo ZIP export.
- **Weekly recap easy-run HR includes Recovery** - `GET /stats/weekly-recap` `easyRunAvgHeartRateBpm` now averages `Easy Run` and `Recovery` runs (still duration-weighted); `Walk-Run` and other types stay excluded. Weeks with no Recovery runs are unchanged.
- **One active API key per user** - `POST /auth/api-keys` returns **409** while you have an active key; revoke it first. **Upgrade note:** the migration revokes all but each user's newest active key. Any client still using an older key gets **401** after upgrading; generate or copy the current key from Settings and update the client.
- **API key docs no longer say "read-only"** - API keys authenticate every protected route, including writes, except password change and key management.
- **OpenAPI / API docs: time-series and cadence** - Document that `GET /workouts/{id}` does not embed time-series (use `GET /workouts/{id}/time-series`); clarify `avgCadenceRpm` / `maxCadenceRpm` / `cadenceRpm` as steps/min (both feet) despite the `*Rpm` names.
- **Experimental `:feat-ai-coach` images are retiring** - Tempo no longer publishes GHCR images from the `feat/ai-coach` branch. Coaching will live in a separate product; do not deploy or pin `:feat-ai-coach` for new installs.

### Removed
- **Leftover in-Tempo coach schema on startup** - If a database still has `Coach*` tables or coach rows in `__EFMigrationsHistory` (from a prior `:feat-ai-coach` image), API startup drops those tables and deletes the matching history rows. **Switching off `:feat-ai-coach` discards in-Tempo coach data.** Workouts, UserSettings, shoes, and other core Tempo data are unchanged. There is no opt-out.

### Security
- **Frontend: Next.js 16.4.1**
  - Raised `next` and `eslint-config-next` to **>=16.4.1** (lockfile resolves 16.4.1)
  - Addresses [GHSA-673q-mjm6-r5xr](https://github.com/advisories/GHSA-673q-mjm6-r5xr) (unauthenticated RCE in `use cache` functions returning typed arrays), [GHSA-2464-fhr4-w9xw](https://github.com/advisories/GHSA-2464-fhr4-w9xw) (unauthenticated RCE in the Image Optimization API with SVG files), and [GHSA-p3m5-59mp-jv5r](https://github.com/advisories/GHSA-p3m5-59mp-jv5r) (App Router Server Actions DoS)
- **Frontend: `sharp` 0.35.5** (transitive via `next`) for [GHSA-wq5f-xc86-pv6w](https://github.com/advisories/GHSA-wq5f-xc86-pv6w) (vulnerable bundled librsvg)
- **Frontend: `source-map-js` 1.2.2** (transitive via Tailwind / PostCSS) for [GHSA-68fv-2mgg-jv7q](https://github.com/advisories/GHSA-68fv-2mgg-jv7q) (event-loop DoS)

## [2.10.1] - 2026-10-01

### Fixed
- **intervals.icu sync queue stuck pending** - `IntervalsIcuSyncQueue.BeginTick` clears `_pending` when a tick starts, so a completed Sync now can wake again. `RunTickAsync` calls `BeginTick` before any await; the worker calls `EndTick` if the tick fails before `BeginTick`.

### Security
- **Frontend: Next.js 16.3.8**
  - Raised `next` and `eslint-config-next` to **>=16.3.8** (lockfile resolves 16.3.8)
  - Addresses [GHSA-vcvr-r3jv-pc5j](https://github.com/advisories/GHSA-vcvr-r3jv-pc5j) (RCE in `next/og` ImageResponse; patched in 16.3.6+)
- **Frontend: `brace-expansion` overrides**
  - Pins `brace-expansion@1` to **1.1.21** and `brace-expansion@2` to **2.1.7** ([GHSA-q2hr-2g5m-vwhr](https://github.com/advisories/GHSA-q2hr-2g5m-vwhr))
- **Frontend: `ajv` override**
  - Pins `ajv` to **^6.14.0** (lockfile resolves 6.15.0) for [GHSA-2g4f-4pwh-qvx6](https://github.com/advisories/GHSA-2g4f-4pwh-qvx6) (ReDoS with `$data`)

## [2.10.0] - 2026-09-30

### Added
- **intervals.icu integration (Settings → Integrations)** - Authenticated `GET/PUT/DELETE /settings/intervals-icu`, `POST /settings/intervals-icu/enable`, and `POST /settings/intervals-icu/sync`. Probes intervals.icu as athlete `0` before save; personal API key stored AES-GCM encrypted (never returned on GET). `IntervalsIcuSyncWorker` runs on a configurable poll interval (default 15 minutes, `IntervalsIcu:PollIntervalMinutes`) and coalesced Sync now wakes; each tick lists with `oldest` = max(connect−2d, lastSuccess−2d, today−14d), skips non-running types, non FIT/GPX `file_type`, and activities that already have an `intervals_icu` identity, then fetches files and persists through `WorkoutIntake`. 401 or decrypt failure disables sync and keeps the ciphertext; transient list/file errors stay enabled. Disconnect removes the connection row only (Workouts and external identities stay). Command-center Integrations card: connect, replace key, re-enable, disconnect, sync now.
- **Workout external identities** - `WorkoutExternalIdentities` links a Workout to an upstream `(source, externalId)` for intake idempotency; not `Workout.Source` (ingest provenance). Unique `(Source, ExternalId)` and `(WorkoutId, Source)`; cascade delete with the Workout. `WorkoutIntakeOverlay.ExternalIdentity`: lookup before geometry (`skipped` on pair match); on a start/distance/elapsed stats-key duplicate, attach a row when this Workout has none for that source without renaming `Workout.Source` (if the pair is owned elsewhere, skip the owner). Invalid overlay is ignored; parallel duplicate posts race to one Workout. First source token: `intervals_icu` (intervals.icu sync). HealthKit remains on `HealthKitUuid`.
- **Generic workout intake (`DecodedWorkout` + `PersistAsync`)** - GPX/FIT file adapters and HealthKit decode produce `DecodedWorkout`; `PersistAsync` is the single persist pipeline (geometry, duplicate policy, default shoe, weather, relative effort, best efforts). HTTP file import, HealthKit POST, Strava bulk, and intervals.icu sync are thin callers of that pipeline.
- **Support snapshot (`GET /version`)** - Public identity dump (no authentication, no Postgres, no secrets). Returns `version`, `buildDate`, `gitCommit`, `logProfile`, `environment`, `apiImage`, `frontendImage`, and a frozen plain-text `snapshot` block for copy-paste; undetermined fields are `unknown`. Command-center Settings → System Information renders the snapshot with Copy; the client prefers API `snapshot` and formats locally when absent.
- **FIT session RPE → Workout** - New FIT imports (intervals.icu sync, command-center FIT, Strava-bulk original FIT) fill `Workout.Rpe` (1–10) from session `workout_rpe` (Borg CR10 × 10) when the column is null. Existing rows are unchanged; Feel, Garmin Connect-only ratings, and intervals.icu `icu_rpe` are not sources. Crop leaves RPE alone.
- **Named logging profiles (`standard` | `debug`)** - `Tempo:Logging:Profile` / `Tempo__Logging__Profile` (Compose `.env`: `TEMPO_LOGGING_PROFILE`, default `standard`). Startup logs `Logging profile: …`. `standard` keeps Tempo Information, quiets EF SQL and per-request spam (5xx only); `debug` restores SQL and non-probe request traces (not Serilog Debug). Successful `/health` and `/ready` request lines stay quiet. Unknown profile fails startup. Official Compose Postgres uses `log_checkpoints=off` (not driven by the API profile).
- **Command center `GET /health`** - Next Route Handler returns `{ "status": "healthy" }` with no API or Postgres call. Development and production Compose frontend healthchecks probe it with Node `fetch` (`http://127.0.0.1:3000/health`). Public `/health` is the command-center pulse; API verify stays `/api/ready` (liveness `/api/health`).
- **Liveness `/health` and readiness `/ready`** - `GET /health` stays a cheap process pulse (`{ "status": "healthy" }`). `GET /ready` returns `200` with `{ "status": "ready", "checks": { "database": "ok" } }` when Postgres answers within 2s, otherwise `503` / `not_ready` / `fail` (no secrets in the body). Development and production Compose API healthchecks use `/ready`. Verify a deploy with `/api/ready` (public) or in-container `curl -f http://localhost:5001/ready`.
- **Host-only `reset-password` command** - `dotnet Tempo.Api.dll reset-password` (Docker: `compose exec -it api …`). Optional `--username` (sole account is the default), TTY prompt or `--password-stdin`. Same password policy and BCrypt 12 as register/change-password; bumps `SessionVersion` so outstanding JWTs die. Not an HTTP route.

### Security
- **Production Compose requires secrets from `.env`** - `JWT_SECRET_KEY` and `POSTGRES_PASSWORD` have no defaults (copy `.env.example`). Existing Postgres volumes must set the password already in the cluster; editing `.env` alone does not rotate it.
- **Production Compose publish surface** - command center on `127.0.0.1:3004` only; Postgres and API unpublished by default (opt-in commented `127.0.0.1:5001`). CORS / LAN origins removed from the file. One reverse-proxy upstream; merge prior `/api`→`:5001` splits or uncomment loopback API. Backups use `docker compose … exec postgres` and `$POSTGRES_PASSWORD` (not `tempo-postgres` container names).
- **Break-glass recovery is host-only** - no public reset form, email, or second-user registration. Forgotten passphrase is `reset-password` on the API process, not SQL hashing or a volume wipe.

### Fixed
- **Startup backfill idle on Postgres** - Timer and device-lap candidate scans use jsonb paths (`->>'timerTimeBackfill'`, `->>'lapsBackfill'`) instead of compact `LIKE`/`Contains` on `RawFitData::text`, so stamped leftovers are not rewritten every API restart. Timer no longer keeps moving-time-only rows (no FIT JSON) in the candidate set. Corrupt or non-object FIT is stamped `unparseable` once (no invented timer time or device laps). Split-HR leftovers whose HR samples do not overlap any split window are stamped `no_overlap` on Workout (not a fake BPM) and leave the set. Cadence and route-preview idle behavior is unchanged. Workers still run on every boot; a converted library logs `0 of 0` for all five.

### Changed
- **API:** rejects SQLite connection strings (`Data Source=`) and a missing or empty `ConnectionStrings:DefaultConnection` at startup. Tests and OpenAPI generation require PostgreSQL 16.

### Migration
- **Database:** applies `AddWorkoutExternalIdentities` (`WorkoutExternalIdentities` with unique `(Source, ExternalId)` and `(WorkoutId, Source)`, cascade delete to `Workouts`), `AddIntervalsIcuConnection` (`IntervalsIcuConnections` with encrypted API key and sync metadata; not exported in a Tempo ZIP), and `AddWorkoutSplitHeartRateBackfill` (nullable `SplitHeartRateBackfill` on `Workouts`). Run migrations or rely on automatic migration on startup. Tempo export omits the split-HR backfill cursor and the intervals.icu connection; a restore may run one split-HR pass on no-overlap leftovers. Reconnect intervals.icu under Settings → Integrations after restore or after changing `JWT__SecretKey`.

## [2.9.0] - 2026-09-15

### Added
- **Time in HR zones on Workout overview** - live `heartRateZoneTimes` on detail GET (and crop’s detail-shaped payload): five `{ zone, timeS }` or JSON null from HR `WorkoutTimeSeries` + current Settings zones (same buckets as Relative Effort). Command center Additional Details shows a stacked bar and five Zone rows with duration and % under Heart Rate. Not on list GET; not stored; no avg-HR fallback.
- **Workout timer clock (`TimerTimeS`)** - nullable FIT `total_timer_time` column alongside elapsed `DurationS` and moving `MovingTimeS`. New FIT intake copies timer into `TimerTimeS` (not into `DurationS`). Stored `AvgPaceS` uses timer → moving → elapsed (seconds/km). GET list/detail include `timerTimeS`. Command center: when timer differs from elapsed, overview/cards/activities table show timer as Duration; overview keeps an elapsed subtitle and shows Moving Time in Additional Details only when it differs from the hero. Startup `TimerTimeBackfillWorker` fills existing FIT rows from session JSON (else reparses file bytes) and rewrites moving-only pace; crop nulls timer/moving and paces from remaining elapsed. Tempo export/import round-trips `timerTimeS` as a copy (old ZIPs missing the field restore null; next boot’s worker repairs FIT-backed rows).
- **Cadence chart on Workout overview** - elapsed-time cadence from WorkoutTimeSeries (tooltip **spm**); omitted when no samples; stored zeros are not plotted so stops do not pin the Y axis.
- **Power chart on Workout overview** - elapsed-time power from WorkoutTimeSeries (tooltip **W**); omitted when no samples; stored zeros are not plotted so stops do not pin the Y axis.
- **WorkoutSplit kinds and elapsed bounds** - `Kind` (`distance` | `device_lap`), wall `StartElapsedS` / `EndElapsedS`, and optional `StartDistanceM`; unique `(WorkoutId, Kind, Idx)`. GET detail / crop / list `splitsCount` use the display list (`device_lap` if any, else `distance`). Tempo export dumps all kinds; restore copies rows (old ZIPs fill kind/bounds like migrate).
- **FIT device laps on import** - FIT `LapMesg` (any manufacturer) copied into `device_lap` when 2+ kept laps exist (distance > 0 or timer > 0); leftover metres stay their own row; lap `durationS` is timer time; Highlight uses wall elapsed bounds. One session wrapper does not replace km/mile splits. Stored FIT JSON includes a `laps` array for later backfill.
- **Startup FIT device-lap backfill** - `DeviceLapBackfillWorker` / `DeviceLapBackfillService` copies FIT laps into `device_lap` for existing workouts (JSON `laps` or reparsed file bytes). Idempotent via top-level `lapsBackfill` markers (`applied` | `skipped_single` | `skipped_empty` | `skipped_crop` | `absent`); skips when session elapsed differs from `DurationS` by more than 1s (cropped). Does not rewrite distance splits or geometry.
- **HealthKit optional laps** - schema v1 additive `laps` (`endedAt`, `distanceM`, `durationS` timer, optional `avgHeartRateBpm`); same keep/2+ persist as FIT. Repeat UUID POST attaches laps (`updated`) when the Workout has none yet, without rewriting geometry; otherwise still `skipped`.

### Fixed
- **FIT cadence startup backfill on Postgres** - candidate selection no longer runs text `LIKE`/`Contains` on `RawFitData` (`jsonb`), which caused `22P02` and aborted the worker before any rewrite. Postgres now scans the marker via `::text`; SQLite tests keep the string filter.
- **FIT cadence as steps/min** - FIT record and session avg/max cadence are stored as steps/min (both feet; ×2 from FIT strides/min). Workout overview labels cadence **spm**. API JSON keys stay `cadenceRpm` / `avgCadenceRpm` / `maxCadenceRpm`; the number is steps/min. GPX and HealthKit cadence are unchanged. On upgrade, a startup backfill re-parses FIT workouts that still have raw file bytes and unmarked FIT JSON; FIT rows with JSON only (no file) may keep the old strides/min scale.

### Changed
- **API:** replace vendored FIT SDK source under `api/Libraries/FitSDK/` with the official `Garmin.FIT.Sdk` NuGet package (21.214.0).
- **Split write paths** - unit-preference recalc replaces `distance` rows only (`device_lap` preserved); crop deletes all kinds then writes new `distance` for the remaining slice; intake duplicate update still wipes all kinds before rewriting `distance` and FIT `device_lap` when present.
- **Local `dotnet-ef` tool** - pinned to 10.0.0 in `.config/dotnet-tools.json` to match EF Core 10; run `dotnet tool restore` before `dotnet ef`.

### Security
- **API: `SQLitePCLRaw.bundle_e_sqlite3` 2.1.12** - test/SQLite host package pin from the build-cleanup pass.

## [2.8.1] - 2026-09-14

### Added
- **Per-split average heart rate** - `WorkoutSplit.AvgHeartRateBpm` (nullable); time-weighted from `WorkoutTimeSeries` heart rate (by distance when present, else elapsed). Not derived from the workout-level average. Written on import/intake, crop, and split recalculation.
- **`avgHeartRateBpm` on workout split payloads** - included on `GET /workouts/{id}` and crop responses (`null` when that split window has no HR samples).
- **Startup backfill** - `SplitHeartRateBackfillWorker` / `SplitHeartRateBackfillService` fills existing splits that have HR series and no split avg yet (idempotent; processes one workout at a time to avoid OOM on dense series).
- **Command center splits table** - Workout overview shows **Avg HR (bpm)** when any split has a value (`—` for nulls).

### Fixed
- **Split ordering** - workout detail and crop split arrays (and query loading) order by `idx` so km/mile splits stay in stable order.

### Security
- **Frontend: Next.js 16.3.4**
  - Raised `next` and `eslint-config-next` to **>=16.3.4** (lockfile resolves 16.3.4)
  - Addresses [GHSA-p293-qw3h-jr36](https://github.com/vercel/next.js/security/advisories/GHSA-p293-qw3h-jr36) (Windows-hosted unauthenticated RCE / CVE-2026-75604) and [GHSA-2xp9-vwfh-vxw4](https://github.com/vercel/next.js/security/advisories/GHSA-2xp9-vwfh-vxw4) (AVIF image optimization RCE)
- **Frontend: `@humanfs/node` override**
  - Pins `@humanfs/node` >= 0.16.8 (ESLint transitive; [GHSA-p498-v437-472g](https://github.com/advisories/GHSA-p498-v437-472g))

### Changed
- **Frontend:** set `agentRules: false` in `next.config.ts` so Next.js 16.3+ does not auto-write `AGENTS.md` / `CLAUDE.md`

### Migration
- **Database:** applies `AddAvgHeartRateToWorkoutSplit` (nullable `AvgHeartRateBpm` on `WorkoutSplits`). Run migrations or rely on automatic migration on startup; `SplitHeartRateBackfillWorker` stamps historical rows in the background.

## [2.8.0] - 2026-08-31

### Added
- **HealthKit import (tempo-ios)** - `POST /workouts/import/healthkit` accepts a versioned HealthKit JSON document (outdoor GPS or indoor distance/summary) and persists through the same workout intake pipeline as file import. Indoor runs without GPS still get splits/time series from the distance stream.
- **HealthKit UUID** - Optional unique `healthKitUuid` on workouts for idempotent iOS imports. `GET /workouts/healthkit-uuids` returns stored UUIDs so tempo-ios can badge already-imported runs without paging the feed.
- **CARTO basemaps API key** - Optional `CartoBasemaps:ApiKey` / `CartoBasemaps__ApiKey` on the API (Docker: `CARTO_BASEMAPS_API_KEY` in `.env`). Authenticated `GET /settings/carto-basemaps` exposes the key to the command center; workout maps append `?key=` to CARTO raster tile URLs.
- **`includeRaw` on workout detail** - `GET /workouts/{id}` omits raw GPX/FIT/Strava/HealthKit JSON by default (`rawGpxData`, `rawFitData`, `rawStravaData`, `rawHealthKitData` are JSON `null`). Pass `includeRaw=true` to include the blobs. Clients that do not read these fields need no change; clients that do should schedule adoption of the query parameter.
- **Route previews on the workout list** - `GET /workouts` item `route` is a ≤ 100-point GeoJSON LineString (Douglas-Peucker). Field name and shape are unchanged. A startup backfill fills `WorkoutRoutes.PreviewGeoJson`; until a row is backfilled the list falls back to the full route.
- **List `media` field** - each list item includes `media: [{ id, mimeType }, ...]` ordered by `createdAt` (empty array when none) so feed clients can render galleries without per-workout follow-up requests.
- **List `splitsCount`** - SQL `COUNT` of split rows on each list item; split rows themselves are not loaded.

### Changed
- **Crop, duplicate-update, and split/route recalculation** that rewrite `RouteGeoJson` also recompute `PreviewGeoJson` in the same save. Tempo export restore still writes routes without a preview; backfill covers those rows.

### Security
- **Frontend: Next.js 16.2.11**
  - Raised `next` and `eslint-config-next` to **>=16.2.11** (lockfile resolves 16.2.11)
  - Addresses Next.js advisories patched in 16.2.11 (Server Action DoS, rewrite/custom-server SSRF, Turbopack middleware bypass, cache confusion, image optimizer SVG DoS, Server Function disclosure, unbounded Edge Server Action payloads)
- **Frontend: transitive dependency overrides**
  - Pins `postcss` >= 8.5.23, `nanoid` >= 3.3.18, `js-yaml` >= 4.3.1, `brace-expansion` 1.1.18 / 2.1.4, `sharp` >= 0.35.0, and `@babel/core` >= 7.29.6
- **API: Microsoft.OpenApi / Swashbuckle**
  - Bumped `Microsoft.OpenApi` to 2.7.5 and `Swashbuckle.AspNetCore` (and CLI) to 10.2.3 (addresses [GHSA-v5pm-xwqc-g5wc](https://github.com/advisories/GHSA-v5pm-xwqc-g5wc); stays on OpenAPI.NET 2.x)

### Migration
- **Database:** applies `AddWorkoutRawHealthKitData` (`RawHealthKitData` JSONB + GIN on `Workouts`), `AddWorkoutHealthKitUuid` (unique nullable `HealthKitUuid` on `Workouts`), and `AddWorkoutRoutePreviewGeoJson` (nullable `PreviewGeoJson` on `WorkoutRoutes`; `RoutePreviewBackfillWorker` backfills remaining nulls in batches). Run migrations or rely on automatic migration on startup.

## [2.7.0] - 2026-08-19

### Added
- **First-run onboarding**
  - Hard-gated wizard after registration: optional Tempo export restore, essential units/HR zones (optional default shoe), optional Strava archive
  - `User.OnboardingCompleted` on `GET /auth/me`; `POST /auth/onboarding/complete` (idempotent); existing users backfilled completed on upgrade
- **Import jobs** for Strava bulk and Tempo export restore
  - Command center uploads ZIPs in **512 KiB** chunks, then polls job progress; cancel and refresh resume are supported
  - At most one active import job across Strava bulk and Tempo restore (onboarding or Settings → Migrate / restore)
  - Tempo export restore uses the same rails (`kind: tempo_export`) with nested statistics on the job document
- **Shoe retirement**
  - `IsRetired` on shoes; retire/restore from Settings; retired shoes stay on historical workouts but are hidden from active assignment defaults
- **Command-center appearance**
  - System / Dark / Light in Settings (this browser only, `tempo-appearance` in `localStorage`; default System). Not UserSettings and not synced to iOS
- **WorkoutTimeSeries on Workout overview**
  - Heart rate, pace (from speed), and elevation charts when samples exist; empty state when they do not
  - Shared **Highlight** across map, splits, and charts

### Changed
- **Import page** is GPX/FIT (and `.fit.gz`) file upload only; Strava bulk and Tempo restore live under Settings → Data Management → **Migrate / restore** (also offered during onboarding)
- **Breaking (API clients):** `POST /workouts/import/bulk` and `POST /workouts/import/export` return **202** with an import job document instead of a blocking **200** summary. Poll `GET /workouts/import/jobs/{id}` until `completed` or `failed`.
- **Single-file import** now uses the same duplicate rule as Strava bulk: incomplete FIT/GPX JSON (or missing raw bytes) can update an existing Workout; complete duplicates are skipped. Distance, duration, and elevation are not rewritten on those updates.
- **Strava bulk import** per-file persist uses the same Workout intake pipeline as single-file import (ZIP extract, `activities.csv`, non-run skip, and media copy unchanged).
- **Track geometry** + **Workout intake**: elevation, route, splits, and time series derive from `TrackPoint`s; `POST /workouts/import` and Strava bulk share one persist pipeline (HTTP JSON unchanged)
- **Crop** rebuilds route, splits, time series, and elevation from remaining TrackPoints through track geometry (not device session distance).
- **WebUI visual identity**
  - Dark-first command center: Geist, T mark, black + volt yellow tokens; hand-rolled kit (`PageShell`, `Card`, `Button`, `Dialog`, `EmptyState`, `Tabs`)
  - Control plane and Workout overview reskinned without IA changes
- **Maps**
  - Carto Dark Matter in Dark appearance and Voyager in Light; polyline and highlight from identity tokens (OSM + CARTO attribution)

### Migration
- **Database:** applies `AddShoeIsRetired` (`IsRetired` on `Shoes`), `AddImportJobs` / `AddImportJobCancelAndChunks` / `AddImportJobResultJson` (`ImportJobs` table and related columns), and `AddUserOnboardingCompleted` (`OnboardingCompleted` on `Users`, existing users backfilled `true`). Run migrations or rely on automatic migration on startup.

## [2.6.0] - 2026-05-13

### Added
- **Weekly recap stats**
  - `GET /stats/weekly-recap` returns compact week-over-week aggregates (runs, distance, time, elevation, relative effort, and related metrics) for dashboards and tooling; optional `referenceDate` selects the week in the user’s timezone (`timezoneOffsetMinutes`)
- **RPE (Rate of Perceived Exertion) on workouts**
  - Optional **1–10** value stored per workout; included in workout payloads and updatable via `PATCH /workouts/{id}` with `rpe` (integer or `null` to clear)
  - Workout detail UI to view and edit RPE

### Changed
- **Frontend:** Next.js and `eslint-config-next` raised to **>=16.2.6** (aligned ESLint flat config where applicable)

### Migration
- **Database:** applies `AddRpeToWorkout` — adds nullable `Rpe` on `Workouts`. Run migrations or rely on automatic migration on startup.

## [2.5.0] - 2026-05-10

### Added
- **Change password (authenticated session)**
  - `POST /auth/change-password` updates the password and re-issues the httpOnly JWT cookie for the current browser
  - Settings UI for changing password with validation aligned to the server policy
- **Session invalidation on password change**
  - `Users.SessionVersion` and JWT `sess_ver` claim; changing the password bumps the version and signs out other outstanding sessions
  - JWT validation loads the user and rejects tokens when the session version no longer matches (or the user was removed)

### Security
- **Stronger password policy (registration and password change)**
  - Length-focused rules with blocks for common passwords, risky repetition, and username substrings (when the username is long enough); documents BCrypt’s 72-byte input limit
- **Frontend: PostCSS override**
  - Dependency resolution pins `postcss` to >= 8.5.10 (addresses [GHSA-qx2v-qp2m-jg93](https://github.com/advisories/GHSA-qx2v-qp2m-jg93))

### Migration
- **Database:** applies `AddUserSessionVersion` — adds `SessionVersion` to `Users` (default `0`). Run migrations or rely on automatic migration on startup.

## [2.4.0] - 2026-05-09

### Added
- **API keys for automation and CLI**
  - Issue, list, and revoke keys under `/auth/api-keys` (full JWT session required to manage keys; use `Authorization: Bearer tmp_…` for machine access elsewhere)
  - API keys authenticate the same Bearer scheme as JWTs; management stays session-only via `JwtSessionOnly` policy
- **Workout heart-rate time series**
  - `GET /workouts/{id}/time-series` returns paginated heart-rate samples (`elapsedSeconds`, `heartRateBpm`) from stored time series
- **Committed OpenAPI contract**
  - Canonical HTTP contract at `docs/openapi.json`; CI verifies it stays in sync after API or Swagger changes (Swashbuckle CLI, `dotnet tool restore`)

### Changed
- **.NET 10**
  - API targets .NET 10; Docker images use `mcr.microsoft.com/dotnet/sdk:10.0` and `aspnet:10.0`; CI uses the 10.0 SDK
- **Documentation**
  - README: regenerate OpenAPI, Development vs Testing note for `dotnet swagger tofile`, API key workflow for operators

### Migration
- **Database:** applies `AddApiKeysTable` — run migrations (or rely on automatic migration on startup) before using API keys.

## [2.3.2] - 2026-04-08

### Changed
- **Frontend dependency updates**
  - Upgraded `next` from 16.1.5 to 16.1.7
  - Upgraded `eslint-config-next` to 16.1.7 (aligned with Next.js)
  - Routine bumps: `picomatch`, `minimatch` (frontend dependency tree), and dev dependency `flatted`

## [2.3.1] - 2026-01-28

### Security
- **Next.js security upgrade**
  - Upgraded `next` and `eslint-config-next` from 16.0.10 to 16.1.5
  - Addresses CVE-2026-23864 in the frontend dependency chain
  - Ensures all frontend builds use the patched Next.js version

## [2.3.0] - 2026-01-25

### Added
- **Running insights endpoint**
  - New `GET /stats/insights` endpoint providing comprehensive running insights
  - Data coverage metadata showing availability of weather, heart rate, elevation, calories, cadence, and power data
  - Weather extremes tracking: coldest, hottest, windiest, most humid, wettest, most epic (thunderstorms), foggiest, and snowiest runs
  - Unit-aware responses respecting user's metric/imperial preferences
  - Wind direction displayed as cardinal directions (N, NE, E, etc.) in addition to degrees
  - Minimum threshold enforcement (5+ workouts required) with helpful messages for insufficient data
  - Graceful degradation when data is unavailable (returns null instead of errors)
- **Unit conversion service**
  - New `UnitConversionService` for temperature, wind speed, and wind direction conversions
  - Automatic unit conversion based on user preferences (metric/imperial)
  - Temperature conversion: Celsius ↔ Fahrenheit
  - Wind speed conversion: m/s ↔ mph
  - Wind direction: degrees to cardinal direction mapping
- **Weekly stats enhancements**
  - Previous week data now included in weekly stats endpoint
  - Previous week daily totals for comparison
  - Week labels with date ranges for both current and previous weeks
  - Backward compatible response format (both camelCase and snake_case)

### Security
- **Log injection prevention**
  - New `LogSanitizer` utility to prevent log injection attacks
  - Sanitizes user input before logging by removing newline and control characters
  - Applied to all user-provided data in log statements (usernames, filenames, shoe names, etc.)
  - Prevents malicious input from forging log entries or breaking log parsing
- **Path traversal protection**
  - Enhanced bulk import service with path traversal attack prevention
  - Validates all extracted ZIP file paths to ensure they stay within the destination directory
  - Prevents directory traversal attacks (e.g., `../` sequences) in ZIP extraction
  - Applied to activity files, media files, and all ZIP entry paths
- **Workflow permissions**
  - Added explicit least-privilege permissions to GitHub Actions test workflow
  - Explicitly scoped to `contents: read` for repository checkout
  - Prevents workflows from inheriting overly broad repository permissions
  - Reduces attack surface if workflow is compromised

### Fixed
- **Weather service logging**
  - Removed full Open-Meteo API URL from logs (contained sensitive location coordinates)
  - Prevents location data from being stored in external log files
  - Maintains useful logging information without exposing private data
- **Weather code mapping**
  - Made `MapWeatherCodeToCondition` method public for use in insights service
  - Enables weather condition string mapping in insights endpoint

### Changed
- **Insights service integration**
  - Registered `InsightsService` in dependency injection container
  - Integrated insights endpoint into stats endpoints group
  - Added comprehensive XML documentation for insights endpoint

### Technical
- New `InsightsService` with data analysis and weather extreme calculation
- New `InsightsThresholds` constants for configurable minimum data requirements
- New `InsightsResponse` and related models for structured insights data
- Enhanced `BulkImportService` with path validation and sanitization
- Updated authentication, shoes, and workouts endpoints with log sanitization
- Improved error handling and logging throughout the application

## [2.2.0] - 2026-01-21

### Added
- **Route matching and comparison**
  - New `RouteMatchingService` for finding similar routes across workouts
  - Find workouts that follow similar paths based on route geometry comparison
  - Route comparison tab in workout detail view showing similar routes
  - Similar routes section displaying matches with similarity scores, distance differences, and time comparisons
  - Automatic route matching when viewing workout details
  - GIN index on `WorkoutRoutes.RouteGeoJson` for efficient route queries
  - Configurable similarity thresholds (start/end proximity, distance similarity, route similarity)
- **Remember Me authentication**
  - "Remember me" checkbox on login page for extended session duration
  - JWT tokens with 30-day expiration when "Remember me" is enabled (vs. 7 days default)
  - Configurable via `JWT:RememberMeExpirationDays` setting (default: 30 days)
  - Enhanced authentication context with remember me support
- **Tabler Icons integration**
  - Replaced all custom SVG icons with Tabler Icons (`@tabler/icons-react`)
  - Consistent icon styling across the application
  - Improved icon accessibility and maintainability
  - Icons used in: ActivitiesTable, BestEffortsChart, MediaUpload, TempoExportImport, UnitPreferenceSection, and more

### Fixed
- **Identical split times bug**
  - Fixed split recalculation producing identical times across all splits
  - Enhanced `FitParserService` to store track points with timestamps in `RawFitData`
  - Improved `SplitRecalculationService` with better timestamp extraction from raw data
  - Enhanced `BulkImportService` to update duplicate workouts with complete track point data
  - Re-importing workouts now properly updates split data with accurate timestamps
  
  **Important for affected users:** If you experienced the identical split times issue (where all splits showed the same or nearly the same pace), you may need to re-import affected workouts to fix the split data. Workouts imported after this fix will automatically have correct split calculations. For existing workouts, re-importing the original workout files (GPX, FIT, or CSV) will update the stored data with complete track point information, enabling accurate split recalculation. The bulk import feature will automatically update duplicate workouts when re-importing.
- **Pace calculation precision**
  - Changed `Workout.AvgPaceS` and `WorkoutSplit.PaceS` from `int` to `double` for fractional second precision
  - Prevents rounding errors that made splits appear more similar than they were
  - Improved pace formatting with proper rounding in frontend
  - Database migration automatically converts existing data
- **Weather service date parsing**
  - Fixed date parsing issues in `WeatherService` using culture-aware parsing
  - Added `DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal` for consistent UTC handling
  - Improved reliability when fetching weather data from Open-Meteo API
- **Stats endpoint date parsing**
  - Fixed date parsing in stats endpoints using culture-aware parsing
  - Consistent date handling across all stats queries
- **Test reliability improvements**
  - Sequential test execution to prevent database state conflicts
  - Fixed authentication race conditions in test setup using `SemaphoreSlim`
  - Fixed flaky JWT expiration tests with proper token generation
  - Enhanced test logging with detailed verbosity in CI
  - Increased JWT clock skew tolerance from 0 to 5 minutes for better reliability

### Changed
- **FIT parser enhancements**
  - `RawFitData` now includes complete track point data (lat, lon, elevation, time, heart rate, cadence, power, temperature)
  - Enables accurate split recalculation for FIT files
  - Backward compatible with existing FIT files (metadata-only format still supported)
- **Pace formatting improvements**
  - Improved pace rounding in `formatPace` function
  - Better handling of pace conversion between metric and imperial units
  - More accurate pace display with proper second rounding
- **Authentication error handling**
  - Global 401 error handler in `AuthContext` for automatic logout on authentication failures
  - Improved error handling for expired tokens and authentication errors
  - Better user experience when sessions expire

### Technical
- Database migration: `ChangePaceFieldsToDouble` - converts pace fields from integer to double precision
- Database migration: `AddGinIndexToWorkoutRouteGeoJson` - adds GIN index for efficient route queries
- Updated `RouteMatchingService` with configurable similarity thresholds and efficient route comparison algorithms
- Enhanced test infrastructure with sequential execution configuration
- Updated `TestHttpClientFactory` with thread-safe user creation
- Improved JWT validation with configurable clock skew tolerance
- Updated frontend dependencies: `@tabler/icons-react` added

### Migration Notes

**Identical Split Times Bug Fix:**
If you experienced the identical split times issue where all splits showed the same or nearly the same pace when using "Recalculate Splits", you may need to re-import affected workouts to fix the split data. This issue affected workouts imported before version 2.2.0.

**To fix affected workouts:**
1. Re-import the original workout files (GPX, FIT, or CSV) for workouts with incorrect split data
2. The bulk import feature will automatically detect duplicates and update them with complete track point information
3. After re-importing, split recalculation will work correctly with accurate timestamps

**Note:** New workouts imported after upgrading to 2.2.0 will automatically have correct split calculations and do not need to be re-imported.

## [2.1.1] - 2026-01-01

### Added
- **Automated testing suite**
  - Comprehensive test infrastructure with 29 test files covering unit and integration tests
  - CI integration with automated test execution and coverage reporting
  - 45% code coverage threshold enforced in CI (will be gradually increased)
  - Test infrastructure for authenticated requests, test data seeding, and database management
  - Full test coverage for core workflows: authentication, workouts, imports/exports, and statistics
  - Unit tests for all major services (parsers, export, import, media, calculations)
  - Integration tests for all API endpoints
  - GitHub Actions workflow for automated testing on push/PR to main and develop branches
  - Coverage reports generated and uploaded as artifacts

### Technical
- Added xUnit test framework with FluentAssertions and Moq
- Created test infrastructure: TempoWebApplicationFactory, TestHttpClientFactory, TestDataSeeder
- Support for SQLite in-memory database for fast test execution
- Test collections for proper test isolation
- Coverage configuration with appropriate exclusions (Program.cs, Migrations, FitSDK)
- Solution file (Tempo.sln) for managing API and test projects together

## [2.1.0] - 2025-12-14

### Added
- **Enhanced FIT file support with sensor data extraction**
  - Extract heart rate, cadence, power, and temperature from FIT RecordMesg messages
  - Create time-series records from FIT files with sensor data for detailed analysis
  - Backward compatible with FIT files that don't contain sensor data
  - Automatically calculate aggregate metrics (max/avg cadence, max/avg power) from time-series data
- **Additional FIT metrics extraction**
  - Extract speed, grade, and vertical speed from FIT files
  - Store speed, grade, and vertical speed in time-series records for detailed analysis
  - Enhanced speed calculation with fallback to standard speed when enhanced speed is unavailable
  - Validated and clamped grade values to prevent invalid data (range: -100% to 100%)
- **GPX TrackPointExtension support**
  - Extract heart rate, cadence, power, and temperature from GPX TrackPointExtension elements
  - Support for Garmin's TrackPointExtension namespace (`http://www.garmin.com/xmlschemas/TrackPointExtension/v1`)
  - Automatically calculate aggregate metrics from GPX sensor data
  - Enables full sensor data support for GPX files exported from Garmin devices
- **Enhanced time-series data**
  - Time-series records now support cadence (rpm), power (watts), and temperature (°C)
  - Speed, grade, and vertical speed metrics available in time-series for FIT files
  - Improved data validation to prevent NaN and Infinity values in time-series records
  - Better handling of missing or invalid sensor data

### Fixed
- **Version display in Docker builds**
  - Fixed System Information always showing version 1.0.0 for edge-tagged Docker images
  - Updated `docker-build.yml` workflow to pass `APP_VERSION`, `BUILD_DATE`, and `GIT_COMMIT` build arguments
  - Added VERSION file to Docker images as fallback mechanism
  - Edge images now correctly display the actual version (e.g., 2.0.1, 2.1.0)
- **Speed metric preservation**
  - Fixed `MaxSpeedMps` and `AvgSpeedMps` being overwritten during import
  - Preserve speed values from original data sources (Strava CSV, GPX calculated data)
  - Improved speed calculation consistency between GPX and FIT imports
- **Data validation improvements**
  - Added validation to reject negative and Infinity distance values in time-series
  - Prevent Infinity values from being clamped to valid grades
  - Improved NaN value handling in FIT record processing
  - Enhanced time-series validation logic for better data quality

### Changed
- **Improved FIT file processing**
  - Better handling of DateTime ambiguity in FIT time series
  - Enhanced validation logic for FIT time-series data
  - More robust error handling for FIT files with missing or incomplete data

### Technical
- Updated `WorkoutTimeSeries` model with new fields: `SpeedMps`, `GradePercent`, `VerticalSpeedMps`
- Enhanced `FitParserService` to extract additional metrics from FIT RecordMesg
- Enhanced `GpxParserService` to parse TrackPointExtension elements
- Updated `BulkImportService` and `WorkoutsEndpoints` to handle new sensor data fields
- Improved aggregate metric calculations from time-series data

## [2.0.1] - 2025-12-11

### Security
- **Fixed React Server Components vulnerabilities**
  - Updated React from 19.2.1 to 19.2.3 to address security vulnerabilities
  - Fixed CVE-2025-55184 and CVE-2025-67779: Denial of Service (High - CVSS 7.5)
  - Fixed CVE-2025-55183: Source Code Exposure (Medium - CVSS 5.3)
  - Updated Next.js to latest 16.x version with security patches
  - All users should update immediately by running `npm install` in the frontend directory

## [2.0.0] - 2025-12-06

### Changed
- **API endpoint restructuring for mobile development**
  - Extracted stats endpoints to separate `/stats` group for better organization
  - Moved recalculation actions from `/settings` to `/workouts` for logical grouping
  - Created new `StatsEndpoints.cs` with 8 stats endpoints
  - Improved API organization for mobile app development

### Breaking Changes
- **Endpoint URL changes** (functionality remains identical):
  - Stats endpoints moved: `/workouts/stats/*` → `/stats/*`
    - `/workouts/stats/weekly` → `/stats/weekly`
    - `/workouts/stats/yearly` → `/stats/yearly`
    - `/workouts/stats/relative-effort` → `/stats/relative-effort`
    - `/workouts/stats/yearly-weekly` → `/stats/yearly-weekly`
    - `/workouts/stats/available-periods` → `/stats/available-periods`
    - `/workouts/stats/available-years` → `/stats/available-years`
    - `/workouts/stats/best-efforts` → `/stats/best-efforts`
    - `/workouts/stats/best-efforts/recalculate` → `/stats/best-efforts/recalculate`
  - Recalculation endpoints moved: `/settings/recalculate-*` → `/workouts/recalculate-*`
    - `/settings/recalculate-relative-effort/count` → `/workouts/recalculate-relative-effort/count`
    - `/settings/recalculate-relative-effort` → `/workouts/recalculate-relative-effort`
    - `/settings/recalculate-splits/count` → `/workouts/recalculate-splits/count`
    - `/settings/recalculate-splits` → `/workouts/recalculate-splits`
- **Frontend updated**: All frontend API calls have been updated to use new paths
- **API consumers**: Mobile apps or other API clients must update to new endpoint paths

### Technical
- New `StatsEndpoints.cs` file with dedicated stats endpoint group
- Updated `WorkoutsEndpoints.cs` to include recalculation actions
- Updated `SettingsEndpoints.cs` to contain only configuration endpoints
- Updated API reference documentation
- Updated Bruno test collection with new endpoint paths

## [1.4.0] - 2025-12-04

### Added
- **Best efforts tracking and visualization**
  - Track personal best efforts across common distances
  - New Best Efforts chart on the dashboard for visualizing performance over time
  - Backend support for storing and querying best effort records
- **Shoe tracking**
  - Manage running shoes, including name, brand, and initial mileage
  - Assign shoes to workouts and automatically track cumulative mileage
  - Shoe selection integrated into workout import flow and workout editing
  - Settings page section for creating, updating, and deactivating shoes
- **Complete data export functionality**
  - Export all Tempo data (workouts, routes, splits, time series, media metadata, settings) to a portable archive
  - Includes a manifest file and JSON representations of all core entities
  - Designed for backup, migration, and offline analysis use cases
- **Tempo export import functionality**
  - Import a Tempo export archive into another Tempo instance
  - Validates manifest structure, raw file references, and shoe references
  - Supports merging data into an existing installation while avoiding duplicates
- **Settings layout improvements**
  - Reorganized settings screen into logical sections (units, heart rate zones, export/import, shoes, etc.)
  - New UI components for export/import and shoe management

## [1.3.0] - 2025-11-30

### Added
- **JWT-based authentication system** - Complete authentication system for securing the application
  - User registration (single-user deployment pattern - registration locked after first user)
  - Login/logout functionality with JWT tokens stored in httpOnly cookies
  - Password hashing using BCrypt for secure password storage
  - Authentication endpoints: `/auth/register`, `/auth/login`, `/auth/logout`, `/auth/me`, `/auth/registration-available`
  - Frontend authentication context and AuthGuard component for protected routes
  - Login/registration pages with improved UX (password confirmation, form validation)
  - All workout and settings endpoints now require authentication (except `/health` and `/version`)
  - JWT secret key validation on startup (prevents deployment with default placeholder)
  - Serializable database transactions to prevent race conditions during registration
- **Comprehensive documentation site** - Full MkDocs documentation deployed to GitHub Pages
  - Complete documentation covering getting started, user guides, developer docs, deployment, and troubleshooting
  - Automated deployment workflow for GitHub Pages
  - Material for MkDocs theme with search, navigation, and code highlighting
  - Guides for installation, configuration, API reference, security best practices, and more
- Bruno API testing collection - Comprehensive interactive API testing collection with 30+ test requests covering all endpoints
  - Organized by endpoint groups (Workouts, Settings, Version, Health, Authentication)
  - Environment configuration for local development
  - Enables API testing and exploration without requiring the frontend
  - Test files for all CRUD operations, imports, stats, media, configuration, and authentication endpoints
  - Updated to handle authentication with JWT tokens

### Changed
- Refactored API endpoints from inline lambdas to private static methods with XML documentation
  - Improves code organization and maintainability
  - Enables better Swagger documentation integration
  - All endpoint behavior remains unchanged (backward compatible)
- Enhanced API documentation with XML comments
  - Enabled XML documentation generation in project
  - Configured Swagger to include XML comments for improved API docs
  - Added comprehensive parameter and return type documentation
- **Security improvements**
  - JWT secret key must be configured in production (startup fails with default placeholder)
  - Username trimming consistency between registration and login
  - JWT expiration configuration consistency fixes
  - Added credentials to media API calls for authenticated requests

### Fixed
- Minor frontend component updates (RelativeEffortGraph, WorkoutMap)
- Fixed username trimming mismatch between Register and Login endpoints
- Fixed JWT expiration inconsistency in Login endpoint
- Fixed JWT secret key validation bypass in docker-compose.prod.yml
- Fixed race condition in user registration using serializable transactions

## [1.2.0] - 2025-01-27

### Added
- Workout crop/trim functionality - Users can now crop workouts by removing time from the beginning and/or end
  - Interactive dialog with time input fields for start and end trim values
  - Preview of new duration and distance before applying changes
  - Automatically recalculates all derived data (splits, pace, elevation, heart rate stats, relative effort)
  - Preserves original raw data for audit trail
  - Updates route coordinates, time series data, and workout aggregates
  - Accessible from workout detail page via crop button
- Activity name editing - Users can now edit workout activity names through inline editing
  - Click on the activity name in the workout detail header to edit
  - Inline editing with keyboard shortcuts (Enter to save, Escape to cancel)
  - Name field supports up to 200 characters
  - Changes are automatically saved and reflected across all views

## [1.1.2] - 2025-11-27

### Fixed
- Fixed database migration errors causing container startup failures
- Made all migrations idempotent to prevent "already exists" errors
- Enhanced DatabaseMigrationHelper to detect existing tables and columns
- Prevents migration conflicts when database state doesn't match migration history

## [1.1.1] - 2025-11-27

### Fixed
- Bug fixes (patch release)

## [1.1.0] - 2025-11-26

### Changed
- API refactor - comprehensive code refactoring to reduce duplication and complexity (~800+ lines eliminated, new utilities/services created)
- Frontend refactor - reduce code duplication and improve maintainability (764 lines removed, new hooks/components extracted)

### Fixed
- Recalculate splits when unit preference changes (fixes #18)
- Invalidate cache after Relative Effort recalculation

## [1.0.0] - 2025-11-26

### Added
- Initial release of Tempo running tracker
- Support for importing GPX, FIT, and Strava CSV workout files
- Workout analytics with distance, pace, elevation, and heart rate tracking
- Interactive maps with route visualization
- Media support for photos and videos attached to workouts
- Weather data integration for workout conditions
- Bulk import functionality for Strava exports
- Heart rate zone calculations (Age-based, Karvonen, Custom)
- Relative effort calculations
- Weekly and yearly statistics dashboards

