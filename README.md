# Finance Tracker

Finance Tracker is a browser-based INR ledger for recording income and expenses, tracking spending against category budgets, and visualizing a savings target. It began as a second-trimester web development assignment.

- Add, edit and delete transactions, with totals and running balance calculated in integer paise.
- Review category spending, income versus expense, and signed balance trends.
- Keep transactions, budgets and settings in local browser storage.

## Run locally

From the repository directory, run `python -m http.server 8000` with Python 3 or serve the files using an existing static server. Open `http://localhost:8000`. The app uses browser modules and expects an HTTP origin. Chart.js and fonts load from public CDNs. Transactions remain usable when the chart library is unavailable.

Run `node --test tests/ledger.test.mjs` with Node 22 or newer. Local verification passed 12 tests covering decimals, amount limits, transaction edits and deletes, totals, categories, legacy data and empty ledgers. The app is deployed as static HTML, CSS and JavaScript, with no compilation step. The existing [GitHub Pages site](https://darshan-j-07.github.io/finance-tracker/) is publicly reachable.

## Screenshots

- [Dashboard with sample transactions](docs/screenshots/dashboard-with-transactions.png)
- [Mobile transaction history](docs/screenshots/mobile-transaction-history.png)

## Architecture and data

```mermaid
flowchart LR
  DOM[DOM forms and charts] --> Ledger[Validation and ledger calculations]
  Ledger --> DOM
  DOM <--> Storage[(Browser localStorage)]
```

`ledger.mjs` validates inputs, migrates legacy rupee amounts and aggregates integer paise. `script.js` connects the ledger to the DOM, browser storage and Chart.js. User notes are rendered as text. Totals use BigInt to avoid aggregate overflow and chart inputs use numbers for visualization.

Data is scoped to one origin and browser profile. There is no server, account, bank connection, backup, or cross-device synchronization. A budget or savings target represents a comparison with the current ledger. Browser data may be lost when site storage is cleared.

Read the [engineering guide](docs/ENGINEERING_GUIDE.md) for code walkthroughs and interview preparation.

## Attribution

Original assignment and app by Darshan. Codex assisted with the ledger, browser and storage hardening, tests and documentation.
