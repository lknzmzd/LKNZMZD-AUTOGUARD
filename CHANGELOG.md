# Changelog

## 0.3.0 — Vehicle Financial Intelligence

- Add dated purchase and estimated resale profiles and schema v3 migration from v1/v2.
- Calculate recorded ownership cost plus estimated depreciation, cost/km, monthly and annualized averages.
- Add repair investment analysis, financing interest/fee category and garage comparison.
- Add forward, same-horizon keep-versus-replace scenarios excluding sunk costs.
- Preserve financial profiles when renaming vehicles or editing mileage; reject invalid valuations and withhold misleading ratios.
- Extend automated regression tests and browser test coverage.

## 0.2.0 — Maintenance & Expense Intelligence

- Add date-filtered cost reports, category breakdown, six-month trend and maintenance attention.
- Record service mileage and workshop directly on maintenance/repair expenses.
- Add editing, filters and confirmed vehicle deletion.
- Schedule recurring date/mileage reminders after completion, preserving completed occurrences.
- Keep current recorded mileage when historical logs change; suppress ambiguous consumption estimates.
- Add v1-to-v2 migration and stale-tab protection.
- Package a static deployable build and provide regression and browser test suites.

## 0.1.0

- Initial multi-vehicle garage, expenses, fuel, reminders, local storage and backup.
