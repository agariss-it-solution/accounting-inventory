# Agariss Bill Deskmaster development tracker — 12 batches

**UI lock:** active. The original HTML/CSS/JavaScript is the sole visual reference. No redesign or generic replacement of the original root experience is accepted.

**Batch 1 was marked “audit in progress” at kickoff as instructed.** All six requested audit artifacts have now been authored from the checked-in source. The source/shell/API/schema/storage audit is complete; screenshot capture is deferred because browser automation stopped when it could not verify the open browser URL. Batch 1 is ready for user review. Batch 2 will not begin until the user approves.

Feature completion requires implementation plus verification. An existing page, route, model or checklist entry alone does not count as complete.

| Batch | Scope and individual tasks | Status |
|---|---|---|
| 1. Complete project audit and UI lock | [x] Inspect project, APIs, auth, DB, pages, original HTML/CSS/JS. [x] Page inventory. [x] API inventory. [x] Database inventory. [x] localStorage analysis. [x] UI baseline and lock. [x] 12-batch tracker. [ ] Capture browser screenshots when browser URL can be verified. | Audit complete; ready for approval |
| 2. Security and tenant foundation | [ ] Decide root/legacy auth transition while retaining same UI. [ ] Session/account lifecycle, password reset/verification and rate limits. [ ] CSRF/security headers. [ ] Role and permission matrix. [ ] Business/firm switching with server-verified membership. [ ] Audit logging. [ ] Tenant-isolation tests. | Awaiting approval |
| 3. Parties and party ledger | [ ] Normalize parties/groups/addresses/contact and opening balances. [ ] Implement same-form CRUD, search and filters. [ ] Party statement/outstanding calculations. [ ] WhatsApp/share actions gated on provider readiness. [ ] Verify import mapping and UI parity. | Not started |
| 4. Items and stock | [ ] Normalize items/categories/units/conversions/wholesale pricing. [ ] Preserve item editor and settings. [ ] Image storage. [ ] Opening stock and immutable stock-movement ledger. [ ] Adjustments, low-stock and valuation. [ ] Verify barcode/stock workflows. | Not started |
| 5. Sales documents and POS | [ ] Invoice/line schemas, server money/tax rules and numbering. [ ] Estimate/quotation and proforma. [ ] Sale orders and delivery challans. [ ] Returns/credit notes and reversals. [ ] Payment-in allocation. [ ] POS, receipt and print/PDF. [ ] Atomic stock/accounting effects and tests. | Not started |
| 6. Purchases and expenses | [ ] Purchase bills/lines and tax snapshots. [ ] Purchase orders/conversion. [ ] Purchase return/debit notes and reversals. [ ] Payment-out allocations. [ ] Expense/category workflows. [ ] Atomic stock/accounting effects and tests. | Not started |
| 7. Cash, payments and accounting | [ ] Cash/bank accounts, opening balances and transfers. [ ] Payment-mode transaction history. [ ] Chart of accounts and journal entries/lines. [ ] Posting/reversal and period controls. [ ] Reconcile cash, party and ledger balances. [ ] Validate double-entry invariants. | Not started |
| 8. Reports and tax | [ ] Implement the 42 named reports using posted records. [ ] Date/firm/search/export filters. [ ] Validate profit, cash flow, trial balance and balance sheet. [ ] Validate GST/TCS/TDS with a qualified reviewer. [ ] Document unsupported statutory outputs. [ ] Add report tests. | Not started |
| 9. Business settings and SaaS | [ ] Business/firm profile, GST, numbering and financial-year settings. [ ] Plans/limits/subscriptions. [ ] Payment-provider architecture and webhook validation. [ ] Protected Super Admin dashboard and platform admin roles. [ ] Usage/suspension/activation and audit. | Not started |
| 10. Import, export and backup | [ ] Versioned CSV/XLSX import preview/validation/commit. [ ] Per-row error reporting. [ ] Tenant-scoped export. [ ] Secure backup, storage, restore validation and audit. [ ] Data migration from all legacy storage keys without destroying originals. [ ] Restore drill. | Not started |
| 11. Sharing and external integrations | [ ] Define provider scope/credentials for WhatsApp, Vyapar Network, online store and marketing. [ ] Secure share tokens/revocation/audit. [ ] Implement only configured providers. [ ] Error, disconnected and credential-awaiting states in existing UI. [ ] Integration tests. | Not started |
| 12. Acceptance, deployment and operations | [ ] Automated auth/tenant/CRUD/financial/stock/report/role tests. [ ] Lint, typecheck and clean production build. [ ] Windows setup and deployment docs. [ ] Monitoring/backup/restore/security review. [ ] UI screenshot parity across original pages and breakpoints. [ ] Fresh-install acceptance sign-off. | Not started |

## Approval gate

Batch 1 is ready for review. Do not begin Batch 2 until the user explicitly approves the next batch. Keep all later statuses open until their actual workflows are implemented and verified.

## Critical audit findings

- Legacy records remain in browser localStorage and are not tenant-isolated or connected to PostgreSQL APIs.
- Legacy auth stores the entered username/password in the browser; a `Demo Login` flow and a sample party fallback are present. The local session marker is not a server-authenticated session.
- Next.js server authentication is separate from the root legacy auth gate; the root experience has not been migrated to the protected server session.
- Most `/workspace/*` pages and `/dashboard` render the generic alternate AppShell/RecordWorkspace UI, not the original page-specific layout. The root page is the legacy shell.
- Generic `AppRecord` JSON routes are not accounting APIs. No normalized invoice, payment, stock movement or ledger schema exists; financial reports calculate from browser values and include approximations/empty TCS/TDS reports.
- `AppRecord.firmId` is not a foreign key, and generic GET does not check that a supplied firm belongs to the selected business.
- Prisma migrations and `prisma/seed.ts` are absent from the checked-in project even though the package has migration/seed commands; `db:seed` points to a missing file.
- WhatsApp, Google profile, network/store/marketing and some share actions display connection UI/toasts without configured providers or verified external workflows.
- The requested `reference/VyaparFlow_Reference.html` location is absent in this checkout; the available reference is at `public/reference/VyaparFlow_Reference.html`.
- Browser screenshot capture was attempted but stopped because the automation could not verify the active Chrome URL. No UI or business data was changed during this audit.
