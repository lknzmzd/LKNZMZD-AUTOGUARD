# LKNZMZD AutoGuard v0.1.0

A local-first vehicle ownership and maintenance manager, initially focused on EUR, kilometers and liters.

## Run locally

Requires Python 3 or another local static HTTP server. No build or dependency installation.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open http://localhost:8000 in a modern browser. Use the same origin and browser profile for persistence.

## Included

- Multi-vehicle garage and odometer updates.
- Categorized running expenses and fuel costs; fuel is not counted twice.
- Full-to-full fuel economy, including partial fills between full tanks.
- Date or mileage reminders with completion, reopening and upcoming status.
- Validated JSON backup import and export.
- Responsive dashboard with local browser storage.

## Verification

Run `node core.test.mjs` with Node.js. The deterministic core checks cover validation, money, fuel intervals, reminders and cost totals. Browser interaction is not covered by automated tests yet.

## Limits

Local storage is not encrypted, synced, or a permanent backup. Reminders appear only while using the app; no push notifications. The app does not diagnose vehicles, determine manufacturer schedules or calculate statutory deadlines. Recorded running expenses are not full total cost of ownership; purchase price, depreciation, financing and resale are future features. Enter fuel logs accurately and avoid ambiguous duplicate odometer readings. Currency is EUR only. No account, telemetry or external APIs.

## Roadmap

- v0.2: monthly/category reports, editing, service records and due-reminder UX
- v0.3: ownership cost model and used-car inspection checklist
- v0.4: authenticated sync and opt-in notifications
- v1.0: tested production release, privacy and accessibility reviews
