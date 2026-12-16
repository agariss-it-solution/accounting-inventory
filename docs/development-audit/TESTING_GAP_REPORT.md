# Testing Gap Report

## Inventory result

- No test/spec files or test-runner configuration were found by repository filename scan.
- `package.json` contains no `test` script and no Jest, Vitest, or Playwright dependency.
- No tests were added or run; there is no configured test suite to execute.
- TypeScript, lint, and build status is reported separately below.

## Gaps by risk

### T1 — Financial invariants lack executable regression coverage

- **Priority:** P1
- **Status:** Confirmed gap based on discovered test inventory.
- **Suggested coverage:** invoice line arithmetic, discounts/tax/rounding, payment allocation and advance, returns after prior returns, party balances, stock and dashboard totals.

### T2 — Authorization matrix lacks role-based integration coverage

- **Priority:** P1
- **Status:** Confirmed gap based on discovered test inventory.
- **Suggested coverage:** unauthenticated requests; user outside business; each membership role for read/write/delete; firm IDs from another business; data isolation across businesses.

### T3 — Concurrency behavior has no discovered test coverage

- **Priority:** P1
- **Status:** Confirmed gap; payment race is a potential code risk, not a reproduced defect.
- **Suggested coverage:** concurrent payments against the same invoice/bill; duplicate invoice numbers; simultaneous purchase-return submissions.

### T4 — Legacy UI/API parity is not automatically verified

- **Priority:** P2
- **Status:** Confirmed architecture and no discovered browser test framework.
- **Suggested coverage:** smoke tests for save, reload, search, view/edit, delete, tab navigation, and persistence; explicitly decide whether localStorage or API is source of truth per workflow.

## Checks attempted

| Command | Result |
|---|---|
| `npx tsc --noEmit --pretty false` | No output; process remained silent and was stopped. Inconclusive. |
| `npm run lint` | Failed before lint ran: `next` not recognized. |
| `npm run build` | Failed before build ran: `next` not recognized. |

The only safe next step is to run these checks in a dependency-ready environment. No DB migrations, seeding, or destructive checks were run.
