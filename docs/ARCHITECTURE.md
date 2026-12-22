# Agariss Bill Deskarchitecture

## Target architecture
- Web UI: Next.js App Router, React, TypeScript.
- Server: Next.js Route Handlers on Node.js runtime; REST under `/api/v1`.
- Database: PostgreSQL, accessed through Prisma.
- Deployment: one modular monolith initially; do not split microservices prematurely.
- Future desktop: Tauri client may consume the same REST APIs; do not embed the old HTML application in a WebView as a shortcut.

## Tenant hierarchy
User -> Membership -> Business -> Firms -> firm-specific records.
The authenticated server session determines the user. Every business-owned API operation must verify Membership server-side. A client-supplied businessId is only a selector, never proof of authorization.

## Financial data rules
- Use PostgreSQL Decimal for money and quantities where appropriate.
- Store historical line-item price/tax snapshots.
- Post invoice, line items, stock movements, payment, and journal entries in one database transaction.
- Use reversal/credit/debit note workflows for posted financial documents; do not hard-delete.
- Use unique document sequence keys scoped by business, firm, financial year, and document type.
- Do not calculate statutory GST returns from approximations. Validate applicable Indian rules with a qualified accounting/compliance reviewer.

## Current code boundary
The starter's AppRecord JSON payload exists only to provide initial CRUD plumbing. Replace it module-by-module with normalized Prisma models and transactional services before production.
