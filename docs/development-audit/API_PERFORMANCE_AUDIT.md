# API Performance Audit

**Method:** static inspection of API query patterns. No database, realistic data volume, profiler, or load test was available; latency claims are not made.

## Findings

### A1 — Several aggregate endpoints load unbounded record sets

- **Priority:** P2
- **Status:** Confirmed.
- **Evidence:** `src/app/api/v1/dashboard/summary/route.ts` loads all active records for multiple resource types, ordered by creation time, then aggregates in Node. `src/app/api/v1/parties/overview/route.ts` loads all relevant financial records. `src/app/api/v1/transactions/[id]/action/route.ts` history path loads all transaction-history rows and filters one transaction in memory. Payment-in/out load all invoice/bill rows for allocation.
- **Risk:** query payload, memory, and response work grow with lifetime record count; one transaction history lookup becomes proportional to all business history.
- **Recommendation:** introduce server-side aggregation/indexed lookup or bounded/cursor-based reads with product-compatible totals. Preserve correct all-time accounting when paginating.

### A2 — Generic record list has a fixed 200-row window without visible pagination contract

- **Priority:** P2
- **Status:** Confirmed.
- **Evidence:** generic `GET /api/v1/[resource]` and payment list endpoints use `take: 200`; the generic handler returns only `{ data: rows }` in the inspected path and does not expose a cursor/hasMore value.
- **Risk:** clients can silently miss older records after the first 200; users may interpret partial lists as complete.
- **Recommendation:** document page semantics and return cursor/hasMore; ensure clients request subsequent pages or clearly label capped views.

### A3 — Item read performs purchase-bill scan and per-line catalog synchronization

- **Priority:** P2
- **Status:** Confirmed.
- **Evidence:** generic resource GET for `items` loads all active purchase bills, loops each bill, and calls `syncCatalogPriceFromLines`; that helper can perform per-item queries/writes.
- **Risk:** a read request can become a high-query-count path and mutate catalog prices, with work scaling with historical bills and lines.
- **Recommendation:** move synchronization to bill write/update processing or a bounded background reconciliation; measure query counts before implementation.

### A4 — Generic invoice-number duplicate scan grows with invoice history

- **Priority:** P3
- **Status:** Confirmed.
- **Evidence:** sale invoice creation loads all sale invoices and reservations for a business inside a serialized transaction, then checks titles/payload numbers in application code.
- **Risk:** increasingly long transaction and lock contention as invoice history grows.
- **Recommendation:** after designing uniqueness semantics (including normalized custom numbers and firm scope), maintain a dedicated indexed reservation/number table or normalized indexed key.

## Positive controls observed

- Generic resource lists, payment lists, and party overview party records have a 200-row cap.
- Prisma schema indexes AppRecord on `[businessId, firmId, resource, createdAt]` and memberships on business/user lookup fields.
- Parallel reads are used in party overview.

No benchmark or performance test was run.
