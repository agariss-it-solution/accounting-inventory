# Agariss Bill DeskAPI inventory

Inspected under `src/app/api/v1`. There are six route-handler files implementing nine method/endpoint combinations when generic resources are counted by method. All domain records currently flow through generic JSON `AppRecord`; there are no page-specific transaction/report APIs.

## Existing APIs

| Method and endpoint | Purpose / request fields | Response | Authentication and authorization | Models / status |
|---|---|---|---|---|
| `POST /api/v1/auth/register` | `{name,email,password,businessName}`; validates name/email/business name and password min 10 chars. Creates user, owner membership, business and Main Firm. | `201 {data:{id,name,email}}`; creates HTTP-only session cookie. | Public registration. Email uniqueness checked; password hashed with bcrypt cost 12. | `User`, `Membership`, `Business`, `Firm`, `Session`. Implemented foundation; no verification, email flow, rate limit or registration transaction explicitly wrapping subsequent session creation. |
| `POST /api/v1/auth/login` | `{email,password}`. | `200 {data:{id,name,email}}`; creates session cookie. Invalid credentials `401`. | Public login. Password compared with bcrypt. | `User`, `Session`. Implemented foundation; no throttling/lockout/password reset. |
| `POST /api/v1/auth/logout` | No body. | `{data:{success:true}}`; removes session cookie and matching DB session if present. | No explicit authentication gate; safe/idempotent logout behavior. | `Session`. Implemented. |
| `GET /api/v1/auth/me` | No parameters. | `{data:{id,name,email}}`, or `401 {error:"Unauthenticated"}`. | Requires valid unexpired session cookie. | `Session`, `User`. Implemented. |
| `GET /api/v1/businesses` | No parameters. | `{data:[business fields, firms, role]}` for user's memberships. | Requires valid current user. Membership query is by current user. | `Membership`, `Business`, `Firm`. Implemented; no business create/switch/update route. |
| `GET /api/v1/{resource}?businessId=…&firmId=…` | Supported resource slugs: `parties`, `items`, `item-categories`, `stock-adjustments`, `sale-invoices`, `estimates`, `proforma-invoices`, `payment-in`, `sale-orders`, `delivery-challans`, `sale-returns`, `purchase-bills`, `payment-out`, `expenses`, `purchase-orders`, `purchase-returns`, `cashbook`, `payment-transactions`. Requires `businessId`; `firmId` optional. | `200 {data:[AppRecord...]}` (up to 200 newest). Errors 401/403/404. | Requires session and membership for business. GET filters by supplied firmId but does not verify that firmId belongs to that business. | `AppRecord`; generic JSON CRUD only. |
| `POST /api/v1/{resource}` | `{businessId,firmId?,title,payload,status?}`; `payload` is arbitrary JSON object; status `ACTIVE` or `ARCHIVED`. | `201 {data:AppRecord}`; validation `400`, unauthorized `403`, unknown resource `404`. | Requires membership. If firmId supplied, verifies firm belongs to business. | `AppRecord`, `Firm`, `Business`. Implemented generic create; no resource-specific constraints or financial side effects. |
| `PATCH /api/v1/{resource}/{id}` | `{businessId,title?,payload?,status?}`. | `200 {data:AppRecord}`; errors 400/403/404. | `requireBusinessAccess` and row lookup by id+resource+businessId. | `AppRecord`. Implemented generic update. |
| `DELETE /api/v1/{resource}/{id}?businessId=…` | Query requires `businessId`. | `200 {data:{success:true}}`; sets status to `ARCHIVED`. | Requires membership; row lookup by id+resource+businessId. | `AppRecord`. Implemented archive, not hard delete. |

The generic resource APIs have no pagination cursor/total, search or sorting. A single-record `GET` is absent. API JSON errors are not globally normalized; routes return their own shapes. No CSRF token, request rate limiting, audit log, fine-grained role authorization, idempotency key, or API version compatibility tests were found.

## Required APIs absent

These are required by the legacy page workflows but no corresponding route handlers exist. Any slug below is only a generic AppRecord route today.

| API family required | Needed operations |
|---|---|
| Firms/business settings | Business create/update/switch; firm list/create/update/archive; business profile, GST, invoice, numbering, financial year and preferences CRUD. |
| Parties | Party and group CRUD/detail/search; opening-balance journal; statement and outstanding balance queries; authorized contact/share actions. |
| Items/inventory | Item, category and unit CRUD; item image upload; stock on hand/valuation; low-stock; adjustment and movement history. |
| Sales documents | Invoice/estimate/proforma/order/challan/POS/return CRUD and detail; line-item validation; numbering; conversion; print/PDF; share. |
| Purchases and expenses | Purchase bill/order/return and expense/category CRUD; detail, conversion and reversal. |
| Payments and cash | Payment-in/out creation and allocation; cash/bank accounts; transfer/adjustment; payment mode history and balances. |
| Accounting | Chart of accounts, journal entries/lines, posting/reversal, trial-balance and ledger queries. |
| Reports | Tenant/firm scoped report APIs for all 42 entries listed in `PAGE_INVENTORY.md`; period/filter/export, with independently validated formulas. |
| GST/TCS/TDS | Detailed tax ledger and return aggregation; schema/version handling and validation by a compliance reviewer before filing claims. |
| Sharing and backup | Versioned business backup/export, restore validation/commit, temporary share tokens, revocation and audit events. |
| Import/export/barcode | CSV/XLSX import preview/commit with per-row errors; scoped export. Barcode generation itself may be client-side after an authorized item query. |
| Integrations | WhatsApp connection, message delivery/webhooks, network/online-store/marketing provider flows; provider credentials and consent. |
| SaaS | Plan/catalog, subscription/usage/limits, checkout/webhooks, platform admin/user/business management, suspension and audit. |

## API security observations

- Business ownership is checked from a signed session and `Membership`, rather than trusting a business identifier alone.
- `AppRecord.firmId` is an unrelational optional string; POST validates its business, while GET does not validate the supplied firm selector.
- Dynamic record resource values are allowlisted and inputs use Zod.
- Registration creates the user/business/membership graph in a nested create, but session creation is a separate call.
- Browser-based legacy actions do not call these APIs; they continue to read/write local storage.
