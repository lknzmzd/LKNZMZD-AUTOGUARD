# LKNZMZD AutoGuard v0.2.0

A local-first vehicle ownership and maintenance manager, initially focused on EUR, kilometers and liters.

## Quick start

No runtime dependencies or account required. Serve the repository with a local HTTP server:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open http://localhost:8000 in a modern browser. Use the same origin and browser profile for persistence.

## Included

- Multi-vehicle garage with editable names and odometers, and confirmed cascading deletion.
- Monthly/category expense analysis and six-month cost trend.
- Maintenance and repair expenses double as service history: optional mileage/workshop, including zero-cost service. Do not log the same service twice.
- Edit and delete expenses, fuel logs, or open reminders. Filter expenses by category and reminders by status.
- Date/mileage deadlines, due and upcoming status, and recurring reminders.
- Completion records preserve the date and recorded mileage. A recurring reminder schedules its next occurrence from today's date and current recorded mileage; month-end dates are clamped to the target month. A completed recurring occurrence cannot be reopened (which would create duplicate schedules). Delete an incorrect occurrence and edit its successor if necessary. One-time reminders remain reopenable.
- Full-to-full fuel economy including partial fills; ambiguous duplicate mileage or contradictory dates suppress estimates.
- Current mileage does not drop when a fuel or service entry is edited or deleted. To correct a mistaken high-water reading, correct higher historical entries and explicitly edit the vehicle.
- Validated JSON backup import/export, with automatic v1 migration and a guard against stale-tab overwrites.

## Upgrade and backup

The existing local storage key is retained. A v1 payload is migrated in memory on load; the next successful save writes schema version 2. v1 backup files can also be imported. Export the existing data before updating. v2 backups are not compatible with v0.1.0; do not downgrade without a v1 backup. The app can export raw unreadable storage for recovery if loading fails.

Backups contain private vehicle records. Store them securely. Data remains specific to the browser profile and web origin. Export before moving from localhost to a custom domain and import on the new origin. Concurrent writes across tabs are discouraged; the stale-tab check is best effort, not a transactional lock.

## Build and static hosting

Node 20+:

```sh
npm run test
npm run build
```

Serve the generated `dist/` directory on a static host using HTTPS. The build copies only runtime files; source tests and documentation are not included. No server, API key, database or production secrets are needed. A Git-connected static host can rebuild from `main` on new commits, using build command `npm run build` and output directory `dist`. Intended custom domain: `autoguard.lknzmzd.com` (not configured by this repository).

## Verification

- `npm test`: original 20 core checks plus 19 upgrade regression tests.
- A browser end-to-end suite is provided in `browser_test.py`:

```sh
python -m pip install playwright
python -m playwright install chromium
python browser_test.py
```

Set `CHROMIUM_PATH` to an installed Chromium executable if needed. The suite uses a temporary local server and synthetic records. It covers v1 import, editable services, monthly totals, recurring reminders, fuel, vehicle isolation, backup, reload, stale writes and mobile overflow. Browser execution was blocked in the upgrade workspace because its Chromium binary was missing; it must still be run on an environment with Chromium before considering the UI verified.

## Limits

Local storage is not encrypted, synced, or a permanent backup. Reminders appear only while using the app; no push notifications. The app does not diagnose vehicles, determine manufacturer schedules or calculate statutory deadlines. Recorded running expenses are not full total cost of ownership; purchase price, depreciation, financing and resale are future features. Fuel economy depends on complete and accurate logs. Currency is EUR only. No account, telemetry or external APIs.

## Roadmap

- v0.3: ownership cost model, cost per kilometer and vehicle comparison.
- v0.4: used-car inspection checklist, document management.
- Later: authenticated sync, opt-in notifications, multilingual support.
- v1.0: tested production release, privacy and accessibility reviews.
