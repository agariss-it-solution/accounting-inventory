# Recommended Next Actions

Priorities follow the findings in the audit reports. Items are ordered to reduce financial/security risk while preserving existing completed modules.

1. **P1 — Restore a dependency-ready validation environment.** Run TypeScript, lint, and production build with the repository's pinned dependencies; record Node/npm versions and fix any actual failures before feature work.
2. **P1 — Define the persistence source of truth for each workflow.** README says the legacy UI still uses localStorage and is not connected to the APIs. Agree on a workflow-by-workflow migration and parity plan.
3. **P1 — Make payment allocation concurrency-safe.** Move balance reads and writes into a properly serialized/locked transaction or ledger-based design; add concurrent payment tests before release.
4. **P1 — Add financial regression tests.** Cover totals, tax/discount/rounding, partial payments, advances, returns, and ledger/dashboard reconciliation.
5. **P1 — Approve and test the authorization matrix.** Specify permissions by OWNER/ADMIN/MANAGER/STAFF and test business/firm isolation on every write path.
6. **P2 — Introduce pagination and query bounds for all-list/history endpoints.** Preserve accurate aggregate totals while avoiding lifetime full scans.
7. **P2 — Define firm-level payment and balance behavior.** Confirm whether allocations can cross firms; then align queries and tests to the approved rule.
8. **P2 — Add login/registration abuse controls.** Verify rate limits at the application or trusted deployment edge and add monitoring.
9. **P2 — Strengthen financial record validation.** Add resource-level payload schemas and explicit currency precision rules before accepting writes.
10. **P2 — Review member directory visibility and read-side writes.** Confirm email visibility policy; move item catalog reconciliation out of the item GET path after behavior is documented.

## Guardrails for follow-up work

- Keep Dashboard, Parties, Items, Sale, and Purchase & Expense behavior unchanged until a scoped migration issue and parity checks exist.
- Do not run migrations, seed scripts, or destructive database commands as part of audit remediation.
- Treat potential findings as hypotheses until reproduced with focused tests or runtime evidence.
- No application code or database changes were made during this audit.
