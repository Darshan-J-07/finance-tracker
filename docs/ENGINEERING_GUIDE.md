# Finance Tracker engineering guide

The app summarizes a personal INR ledger on a single browser profile. An HTML form invokes `script.js`, which validates records through `ledger.mjs`, saves a versioned object in `localStorage`, and redraws DOM totals and Chart.js canvases. A transaction has an ID, type, category, integer amount, note and display date. There is no backend schema, identity provider, or server authorization.

Start at the submit listener. Follow `saveTransaction`, `summarize`, and `buildTransactionItem`. Then follow `readStoredData` to see how numeric rupee records migrate when read. Inspect how a failed storage read prevents automatic replacement of the original stored data.

## Interview questions

1. **Why use integer paise?** Binary floating point can represent common decimal amounts approximately. Integer paise keep validation and addition exact.
2. **What amount is accepted?** A positive decimal input with up to two fractional digits whose paise amount fits a safe integer.
3. **Where are zero and negative values rejected?** The form sets a positive minimum. The ledger validates again before writing any transaction.
4. **How does the parser handle unsupported formats?** Malformed values, scientific notation and excess precision return no valid amount.
5. **How are large combined totals handled?** Each entry uses a safe number. Aggregation converts each to BigInt, which can sum beyond one safe integer.
6. **Why aren’t BigInts stored directly?** JSON does not serialize BigInt values by default. The ledger persists safe integer paise for each individual entry.
7. **Where does numeric approximation remain?** Only chart inputs and percentage displays convert amounts to numbers. Printed ledger totals use exact formatting.
8. **How do edits preserve identity?** The matching ID is replaced with validated changes while the original ID and date are retained.
9. **What does deletion cost?** Filtering visits each entry, taking O(n) time and O(n) worst-case output space.
10. **What does summarization cost?** O(n) time and O(n) space for the running balance series, plus a fixed number of category buckets.
11. **How do category totals treat income?** Income changes the running balance. The category buckets aggregate expenses.
12. **How does the chart represent debt?** The running-balance series keeps negative values, and its axis can render below zero.
13. **How are budgets applied?** An expense category’s total is compared with its target, with the progress bar capped visually at 100%.
14. **How is the savings feature derived?** It compares a positive current balance with the configured savings target.
15. **What happens on a malformed storage record?** The app reports a read error, preserves the original stored value and allows temporary work for that session.
16. **Why version the storage object?** Older numeric values represent rupees. Version 2 distinguishes stored paise for budgets and savings.
17. **How are notes rendered safely?** DOM text APIs render the literal note and date, and IDs are assigned through dataset.
18. **What is the privacy boundary?** Storage belongs to the browser origin. Other scripts on that origin can read it.
19. **Why use a static deployment?** The assignment has no shared accounts or backend requirements, so a static host is sufficient.
20. **What is tested without a browser?** The Node suite calls parser, migration, mutation and total functions with data fixtures.
21. **What would you do for a much larger ledger?** Measure rendering first, then consider pagination and IndexedDB for asynchronous storage.

## Learning checklist

- [ ] Explain paise parsing with 0.10 and 0.20.
- [ ] Demonstrate an edit, reload, deletion and category calculation.
- [ ] Explain browser storage privacy, schema migration and chart precision.

Guide prepared with Codex assistance. Be explicit about which contributions you originally implemented and which you reviewed or developed with assistance.
