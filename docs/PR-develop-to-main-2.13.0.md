# PR: develop → main — Tempo 2.13.0

## Title

**Release 2.13.0: personal best trophies, local-day date filters, screens that refresh after changes**

---

## Description

### Summary

Merges **`develop` → `main`** for **Tempo 2.13.0**. Builds on **2.12.0** already on `main`. Workouts that hold a personal best now show it, date filters use the runner's local day, and screens refresh after the changes that affect them. Also brings the Next.js and minimatch security updates to `main`.

### Added

- **Personal best trophies** on dashboard cards and in the Activities list, with a New Personal Best banner on the Workout overview.
- **`personalBests`** on `GET /workouts` items and `GET /workouts/{id}`; the detail adds `previousTimeS`.

### Changed

- **Frontend refresh rules** live in `frontend/lib/queries.ts`: mutations report what changed through `invalidateAfter(change)`.
- **Frontend unit tests** (Vitest) run in CI with lint.
- **One local calendar module** on the API (`LocalCalendar`), with a matching `frontend/lib/localCalendar.ts`.
- **Docs rewrite** across the README and the docs site.

### Fixed

- **Date filters use the local day** on Activities, the dashboard and the Insights Personal Records ranges. `GET /workouts` and `GET /stats/best-efforts` take an optional `timezoneOffsetMinutes`.
- **52-week chart** week labels and month ticks no longer show a day early west of UTC, and chart links keep the right week across a daylight-saving change.
- **Screens refresh** after crops, edits, deletes, imports, restores, media changes, shoe changes and intervals.icu **Sync now**.

### Security

- **Next.js 16.4.6** and **minimatch 11.0.9** (lint tooling), for the open Dependabot alerts (all medium).

### Upgrade notes

- **From 2.12.0:** no migrations, new backfills or configuration changes. Update the api and frontend image tags together.
- **From 2.11.0 or earlier:** follow the [2.12.0 upgrade notes](PR-develop-to-main-2.12.0.md#upgrade-notes) too, including the one-time `backfill` command.
- **API clients:** without `timezoneOffsetMinutes`, `GET /workouts` and `GET /stats/best-efforts` keep UTC days.
- **Daily driver:** until the iOS app sends the offset ([tempo-ios-app#89](https://github.com/trevordavies095/tempo-ios-app/issues/89)), its date filters and Personal Records ranges can differ from the command center for runs near midnight.

### Version & artifacts

- App version: **2.13.0** (`VERSION`, changelog, README / docs badges, OpenAPI `info.version`, bug report template, install guide `TAG`).
- Production Compose example pins **`ghcr.io/.../api:v2.13.0`** and **`frontend:v2.13.0`** — publish matching images when tagging the release.

### References

- [CHANGELOG.md](../CHANGELOG.md) — section **[2.13.0]**
- PRs on develop: [#296](https://github.com/trevordavies095/tempo/pull/296), [#297](https://github.com/trevordavies095/tempo/pull/297), [#298](https://github.com/trevordavies095/tempo/pull/298), [#299](https://github.com/trevordavies095/tempo/pull/299), [#300](https://github.com/trevordavies095/tempo/pull/300)

### Post-merge checklist

- [ ] Tag **`v2.13.0`** on `main` and publish the GitHub Release (notes from changelog) — release workflow builds/pushes images.
- [ ] Confirm api and frontend container images for **`v2.13.0`** exist for production pulls.
- [ ] Confirm the Next.js and minimatch Dependabot alerts closed.
