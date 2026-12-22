# Agariss Bill Deskdatabase inventory

**Scope:** documented only. No Prisma schema or database changes were made in Batch 1. Source inspected: `prisma/schema.prisma`. There is no checked-in `prisma/migrations/` directory or `prisma/seed.ts` in the inspected project, despite package scripts for migration and seeding.

## Existing schema

| Enum/model | Fields and relations | Current indexes/constraints | Tenant ownership / status |
|---|---|---|---|
| `MembershipRole` | `OWNER`, `ADMIN`, `MANAGER`, `STAFF` | Enum only | Roles exist as labels; no permission matrix or enforcement per capability. |
| `RecordStatus` | `ACTIVE`, `ARCHIVED` | Enum only | Used by generic records. |
| `User` | id, name, unique email, passwordHash, createdAt, updatedAt; has Memberships and Sessions | unique email | Global user identity. |
| `Session` | id, unique tokenHash, userId, expiresAt, createdAt; belongs to User with cascade delete | unique tokenHash; `(userId, expiresAt)` | User-scoped session. No revokedAt/device/rotation metadata. |
| `Business` | id, name, optional legalName/GSTIN, createdAt/updatedAt; memberships, firms, records | primary key only | Tenant root. No business settings/profile relation. |
| `Membership` | id, userId, businessId, role, createdAt; belongs to User and Business with cascade delete | unique `(userId,businessId)`; index `businessId` | Tenant membership relationship. Role is coarse. |
| `Firm` | id, businessId, name, optional GSTIN/stateCode, createdAt; belongs to Business | index `businessId` | Firm scoped under a business. No firm financial-year/numbering/settings relations. |
| `AppRecord` | id, businessId, optional firmId, resource, title, status, JSON payload, createdAt/updatedAt; belongs to Business | composite `(businessId,firmId,resource,createdAt)` | Business-owned generic record. `firmId` is not a Prisma relation/FK to `Firm`; payload has no normalized business meaning. |

The `DATABASE_URL` datasource is PostgreSQL; Prisma Client generator is `prisma-client-js`. No monetary or quantity columns exist in the current schema.

## Existing relationships

```text
User 1 ── * Session
User 1 ── * Membership * ── 1 Business
Business 1 ── * Firm
Business 1 ── * AppRecord
```

The `AppRecord.firmId` string has no foreign key. Generic APIs validate a selected firm on create but cannot rely on referential integrity. The database itself has no policy/RLS preventing cross-tenant reads; tenant checks live in application code.

## Missing normalized models

| Domain | Required models / relationships |
|---|---|
| Parties | PartyGroup, Party, addresses/contact methods, opening ledger balances, party tax/credit settings; Business → Parties and optional firm scope. |
| Items | Item, ItemCategory, Unit, unit conversion, price/discount tiers, HSN/SAC/tax snapshots, image metadata. |
| Sales | Invoice, InvoiceLine, document sequence, Estimate/Quotation, ProformaInvoice, SaleOrder/Line, DeliveryChallan/Line, POS session if needed, SaleReturn/CreditNote and return lines. Documents link to Business/Firm, Party and Item; lines snapshot item description, unit, quantity, price, discount and tax. |
| Purchases/expenses | PurchaseBill/Line, PurchaseOrder/Line, PurchaseReturn/DebitNote/Line, Expense, ExpenseCategory, ExpenseLine. Link to supplier, item and account. |
| Payments/cash | Payment, PaymentAllocation (many-to-many payment/document), CashAccount/BankAccount, CashTransaction, transfer and opening balance. Link to firm, party/document/account. |
| Inventory | StockMovement ledger, StockAdjustment and lines, warehouse/location/bin, movement source document and reversal link. Item stock should be derived/reconciled from posted movements. |
| Accounting | Account/ChartOfAccounts, JournalEntry/JournalLine, posting period/financial year, source-document link, reversal/idempotency reference. Journal lines need debit/credit and account, party, tax and firm dimensions. |
| Tax | TaxRate/TaxComponent or versioned tax rules, document tax lines, GST return aggregate/version and supporting source references. TCS/TDS where actually supported. |
| SaaS/admin | SubscriptionPlan, Subscription, Payment/Invoice for subscription, usage/limit counters, platform admin role, Permission/Role mapping, AuditLog, invitation/reset/verification tokens. |
| Settings/storage | BusinessSettings, FirmSettings, invoice numbering/series, financial year, preferences, backup/export job, attachment/object-storage metadata, share token with expiry/revocation. |

## Index and constraint gaps

Current indexes cover session lookup, membership lookup, firm-by-business and generic record listing only. Before implementing domain tables, plan and verify:

- Tenant-leading foreign-key indexes on every business-owned and firm-owned table; use composite tenant/resource keys where identifiers are externally addressable.
- Unique document numbers scoped by `(businessId, firmId, financialYearId, documentType, sequence)` with concurrency-safe allocation.
- Unique business-scoped category names, item codes/barcodes where source semantics require uniqueness, and normalized party search indexes (name, phone, GSTIN).
- Date/status/party indexes for document and payment lists; source document identifiers for allocations and returns.
- Stock movement indexes by business/firm/item/date and source document; balance queries must not rely on an unbounded full scan.
- Journal indexes by business/firm/account/date and source; constraints ensuring valid balanced posted entries belong to one tenant.
- Unique idempotency keys for retried post operations, audit event indexes, and cascade/restrict behavior reviewed for financial records.

## Financial, stock and accounting relationships absent

No invoice or payment lines, tax snapshots, posting records, journal, ledger, stock movement or source-document relations exist. The existing generic JSON can be archived for migration analysis but cannot safely act as a financial ledger. Preserve historical snapshots, use PostgreSQL Decimal for money/quantities, post related document/payment/stock/journal records in one transaction, and reverse posted records instead of destructive deletion.
