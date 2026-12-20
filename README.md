# LKNZMZD AutoGuard v0.3.0

A local-first vehicle ownership and maintenance manager, initially focused on EUR, kilometers and liters.

## Quick start

No runtime dependencies or account required. Serve the repository with a local HTTP server:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open http://localhost:8000 in a modern browser. Use the same origin and browser profile for persistence.

## Included

### v0.3 — Vehicle financial intelligence

Open the **Finance** tab and save an optional ownership profile for each vehicle: purchase date, purchase price, purchase mileage, valuation date, valuation mileage and estimated net resale value. Profile changes preserve the garage and existing log records.

- Cost estimate = recorded fuel and expense entries from purchase through valuation (inclusive) + purchase price − estimated sale value.
- Service entries are counted exactly once. Use **Finance interest & fees** for actual interest and financing fees; never include loan principal or vehicle purchase price in expenses.
- Distance uses the two profile mileage readings, not the latest odometer. If dated fuel/service entries contradict those readings, cost per km is withheld. A zero-distance period has no per-km figure.
- Monthly and annualized rates normalize elapsed days using a 365.25-day year; periods shorter than 30 days are not annualized. These are historical averages, not future forecasts or calendar-year bills.
- Repair-to-purchase-price ratio and maintenance+repair share of recorded spending clarify past investment.
- Garage comparison shows each vehicle's separate reporting window, not a scored ranking. Missing logs understate actual spending; market appreciation can create a negative cost estimate.
- Forward **Keep or replace?** comparison uses the same user-selected 1–120-month horizon. Keep cost = current net sale value − future net sale value + expected monthly spending × months + one-time future costs. Replace cost = replacement purchase price − future net sale value + expected monthly spending × months + one-time future costs. Past purchase price and repairs are sunk costs; excluded. Separately shows purchase price minus sale proceeds (not another subtraction in modeled cost). No forecast, live valuation, inflation, discounting, financing cash-flow schedule, loan balance, opportunity interest, or reliability prediction is included. Scenario inputs are temporary; only ownership profiles persist.

### Existing features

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

The existing local storage key is retained. A v1 or v2 payload is migrated in memory on load; the next successful save writes schema version 3. v1 and v2 backup files can also be imported. Vehicle IDs, service metadata, expenses, fuel and reminder recurrence/completion are preserved, and no financial estimate is invented. Export the existing data before updating. v3 backups are not compatible with v0.1 or v0.2; do not downgrade without a matching older backup. The app can export raw unreadable storage for recovery if loading fails.

Backups contain private vehicle records. Store them securely. Data remains specific to the browser profile and web origin. Export before moving from localhost to a custom domain and import on the new origin. Concurrent writes across tabs are discouraged; the stale-tab check is best effort, not a transactional lock.

## Build and static hosting

Node 20+:

```sh
npm run test
npm run build
```

Serve the generated `dist/` directory on a static host using HTTPS. The build copies only runtime files; source tests and documentation are not included. No server, API key, database or production secrets are needed. A Git-connected static host can rebuild from `main` on new commits, using build command `npm run build` and output directory `dist`. Intended custom domain: `autoguard.lknzmzd.com` (not configured by this repository).

## Verification

- `npm test`: original 20 core checks, 19 previous upgrade regression tests, 24 financial and migration checks, and one lightweight DOM event-handler smoke test. The smoke test exercises the actual app against a simulated DOM and storage; it is not a browser or layout test.
- A browser end-to-end suite is provided in `browser_test.py`:

```sh
python -m pip install playwright
python -m playwright install chromium
python browser_test.py
```

Set `CHROMIUM_PATH` to an installed Chromium executable if needed. The suite uses a temporary local server and synthetic records. It covers v1 import, editable services, monthly totals, recurring reminders, fuel, vehicle isolation, backup, reload, stale writes, financial profile persistence, scenario recalculation, comparison, and mobile overflow. Browser execution was blocked in the upgrade workspace because its Chromium binary was missing; it must still be run on an environment with Chromium before considering the UI verified.

## Limits

Local storage is not encrypted, synced, or a permanent backup. Reminders appear only while using the app; no push notifications. The app does not diagnose vehicles, determine manufacturer schedules or calculate statutory deadlines. Historical ownership estimates depend on complete user-entered expense logs and a dated user-estimated resale value; they are not appraisals or financial advice. Financing costs only enter the estimates if recorded as interest and fees. Fuel economy depends on complete and accurate logs. Currency is EUR only. No account, telemetry or external APIs.

## Roadmap

- v0.4: used-car purchase comparison, inspection checklists and document management.
- Later: authenticated sync, opt-in notifications, multilingual support.
- v1.0: tested production release, privacy and accessibility reviews.
