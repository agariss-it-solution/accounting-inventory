# Financial Logic Audit

**Method:** static inspection of party ledger, payment-in/payment-out allocation, dashboard aggregation, generic record validation, and transaction actions. No live data, test fixtures, or accounting reconciliation was available. This is not an accounting certification.

## Logic observed

- Party balance uses opening balance plus sale invoice due, less sale return due/total; purchase bills reduce the signed balance, purchase returns increase it; unapplied advances affect balances.
- Payment-in allocates oldest outstanding sale invoices first; payment-out allocates oldest outstanding purchase bills first.
- Allocation updates and payment/history creation are grouped in a Prisma transaction.
- Purchase-return API validates submitted quantities against the source bill and existing active returns.
- Sale-return transaction action checks quantities against the original sale and prior returns, then computes discounted/taxed return total.
- Dashboard aggregates active records in memory and calculates totals, due amounts, stock value, and date-bucket sales.

## Findings

### F1 — Payment allocations are based on a pre-transaction snapshot

- **Priority:** P1
- **Status:** Potential; code path confirmed, concurrent outcome not runtime-tested.
- **Evidence:** payment-in and payment-out load invoice/bill rows and compute `updates` before entering `db.$transaction`; updates write whole JSON payloads. No row lock or optimistic version check is visible in those handlers.
- **Risk:** two concurrent payments can both observe the same due and overwrite each other's `paid`/`due` values or over-allocate. This may produce inaccurate receivables/payables under concurrent use.
- **Recommendation:** move selection, balance calculation, and writes into a serialized/locked transaction or use a concurrency-safe ledger model; add concurrent allocation tests before changing behavior.

### F2 — Monetary values use JavaScript floating-point numbers in inspected logic

- **Priority:** P2
- **Status:** Confirmed representation; material rounding impact not quantified.
- **Evidence:** payment schemas coerce amounts to JS `number`; party ledger and dashboard use `Number(...)`; sale-return totals are computed with numeric arithmetic. The Prisma schema stores business payloads as JSON.
- **Risk:** decimal currency arithmetic can accumulate binary floating-point rounding error.
- **Recommendation:** define currency precision and rounding policy; validate representative edge cases; consider integer minor units or a decimal strategy during a separately planned migration.

### F3 — Payment allocation scope may cross firm boundaries

- **Priority:** P2
- **Status:** Confirmed query shape; intended multi-firm accounting policy needs verification.
- **Evidence:** payment handlers accept and validate optional `firmId`, but invoice/bill allocation queries filter by `businessId`, resource, and status, not by `firmId`.
- **Risk:** a payment entered for one firm may be allocated to an outstanding transaction of another firm under the same business.
- **Recommendation:** establish whether balances are business-wide or firm-specific; if firm-specific, add firm scoping and tests.

### F4 — Generic payload permits broad financial shape variation

- **Priority:** P2
- **Status:** Confirmed architecture; inconsistent payload risk needs broader endpoint review.
- **Evidence:** `AppRecord.payload` is JSON; generic record schema validates the top-level object and some line-item quantities but does not provide resource-specific money/date schemas in the inspected handler.
- **Risk:** malformed or inconsistent totals/due/paid fields can enter the ledger and affect derived balances.
- **Recommendation:** define typed schemas per financial resource and validate invariants (non-negative amounts, total = lines/tax/discount, due/paid consistency) at write boundaries.

## Reconciliation cases to test

- Partial payment, exact settlement, overpayment advance, multiple invoices, duplicate party names, renamed parties, returns after partial payment, canceled/archived rows, firm separation, currency rounding, repeated concurrent payments.
- Compare dashboard, party ledger, and transaction details against the same controlled fixture.

No financial code or stored records were changed.
