# Implementation backlog and release gates

## P0 – Audit and parity
- [ ] Map every HTML page, modal, form, event handler, keyboard shortcut, empty state, and responsive breakpoint.
- [ ] Capture visual baselines for each screen.
- [ ] Classify current features as implemented, partial, or placeholder.
- [ ] Create data migration mapping from browser storage keys and legacy structures.
- [ ] Confirm all report names and report formulas from source; do not invent missing formulas.

## P1 – Foundation
- [x] Next.js App Router, TypeScript and CSS shell.
- [x] PostgreSQL/Prisma initial schema.
- [x] Database-backed registration/login sessions.
- [x] Business membership access helper.
- [ ] CSRF strategy, rate limits, security headers, password reset, email verification, session management UI.
- [ ] RBAC permission matrix and audit logs.

## P2 – Core master data
- [ ] Parties, party groups, addresses, opening balances and ledgers.
- [ ] Items, categories, units, HSN/SAC, pricing and item images.
- [ ] Stock ledger, adjustments, valuation and low-stock thresholds.

## P3 – Transactions
- [ ] Sale invoice, estimate, proforma, sale order, delivery challan, POS, sale return.
- [ ] Purchase bill, purchase order, purchase return, expenses.
- [ ] Payment-in/out and cash/bank accounts.
- [ ] Atomic transaction posting, numbering, idempotency, reversals and audit trail.

## P4 – Accounting and reports
- [ ] Chart of accounts and double-entry journals.
- [ ] Trial balance, P&L, balance sheet, cash flow.
- [ ] Party/item/stock/expense reports.
- [ ] GST reports; validate against current Indian requirements before filing claims.

## P5 – Utilities and SaaS
- [ ] Import/export, backup/restore, barcode, notifications.
- [ ] WhatsApp Connect, Vyapar Network, Online Store and Marketing: implement only supported integrations; source currently contains placeholder behavior for some of these.
- [ ] Plans, subscriptions, billing and Super Admin.
- [ ] Production deployment, monitoring, backup restore drill and security review.

## Release gate
A module is complete only when UI parity is reviewed, API validation/authorization is tested, DB persistence works, financial effects are atomic, error/empty/loading states work, and automated tests pass.
