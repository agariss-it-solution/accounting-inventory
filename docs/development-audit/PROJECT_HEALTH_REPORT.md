# Project Health Report

**Scope:** read-only Stage 1 audit of the repository currently named VyaparFlow. The attached audit title says GarmentOS; this report describes the inspected repository, not a presumed GarmentOS application. Completed Dashboard, Parties, Items, Sale, and Purchase & Expense modules were not edited.

## Executive assessment

The repository is a mixed migration state, not a complete PostgreSQL-backed application. The README identifies `/` as a fidelity-oriented legacy interface which still uses browser `localStorage`; a separate Next.js/Prisma/PostgreSQL foundation provides authentication and APIs. This means the browser UI and API data are not one unified persistence path. Treat the backend as a foundation until end-to-end migration and runtime validation are completed.

**Overall: AMBER — static review only; runtime readiness not established.** No source or database changes were made. The required TypeScript, lint, and production-build checks could not be completed in this environment (details below).

## Repository and architecture

- Next.js 15 / React 19 / TypeScript application, Prisma 6 with PostgreSQL schema.
- Legacy interface is mounted by `src/components/LegacyVyaparFlow.tsx`; README says legacy data behavior still uses `localStorage`.
- API foundation uses session cookies, business memberships, and generic JSON `AppRecord` records.
- Prisma schema has explicit User, Session, Business, Membership, Firm, and AppRecord models; business data lives in a generic JSON payload.
- README setup requires Node.js 20.9+, npm, and PostgreSQL for API features.

## Health snapshot

| Area | Status | Evidence / limitation |
|---|---|---|
| Project identity and architecture | Confirmed | README describes Agariss Bill Deskmigration bridge and localStorage/API split. |
| Schema integrity | Inspected, not runtime-validated | Prisma schema reviewed; no schema or DB command run. |
| Authentication and business scoping | Partially confirmed | Cookie/session and membership checks found in shared auth and routes; role enforcement needs review. |
| Financial calculations | Static review only | Party ledger, payment allocation, dashboard aggregation inspected; no accounting fixtures or runtime tests found. |
| API performance | Static review only | Generic API applies a 200-row limit, while several aggregate/history endpoints load unbounded records. |
| Automated tests | Not present in discovered inventory | No test/spec files or test script/config were found in the repository scan. |
| Build/type/lint | Not verified | `npm run lint` and `npm run build` fail because `next` is not recognized; `npx tsc --noEmit --pretty false` produced no output and was stopped. |

## Check results

- `npx tsc --noEmit --pretty false` — stopped after it remained silent; no result. No implicit package download was allowed to continue.
- `npm run lint` — failed before linting: `'next' is not recognized as an internal or external command`.
- `npm run build` — failed before building: `'next' is not recognized as an internal or external command`.
- Database migrations, seed scripts, and data mutations were not run.

## Findings

- **P1, confirmed:** legacy UI and API persistence remain split; README explicitly says the legacy UI is not connected to the APIs. See [Development Risk Register](DEVELOPMENT_RISK_REGISTER.md#r1-legacy-ui-and-api-data-can-diverge).
- **P1, potential:** payment allocation is computed from records read before the transaction, which may allow concurrent payment requests to allocate against stale invoice/bill balances. Requires runtime/concurrency verification.
- **P2, confirmed:** some API aggregations and history endpoints load all matching records and process them in application memory; growth-related latency/memory risk. See [API Performance Audit](API_PERFORMANCE_AUDIT.md).
- **P2, confirmed:** membership role is stored, but inspected shared authorization checks membership only; role-sensitive behavior is not enforced in those paths. Confirm intended product policy before remediation.
- **P2, potential:** create/update record and history/catalog side effects are not consistently committed together; failures can leave partial state.

## Change log

Only this audit directory and its eight Markdown reports were created. No application code, migrations, schema, environment files, seed data, or user data were changed.
