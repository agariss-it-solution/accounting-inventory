# Agariss Bill Desk- Functional Modules

This catalogue describes the current application's functional areas for a tester. It lists the screens, principal data, and relationships between modules. It is a scope reference, not a set of test cases or a statement that every feature is complete.

## 1. Identity and business access

**Screens:** `/signup`, `/login`; the root route `/` directs a signed-in user to `/dashboard` and others to `/login`.

**Functions:** Account registration, login, logout, session handling, and access to businesses connected to the user. Registration creates an initial business and firm. Workspace pages require authentication. Business membership and subscription state affect what a user can access or edit.

**Main data:** User, session, business, firm, membership, role.

**Connections:** All other modules use the selected business and its records. The platform administration area has separate privileges.

## 2. Dashboard and navigation

**Screen:** `/dashboard`.

**Functions:** Business overview, summary figures, recent activity, shortcuts to transaction entry, global page/transaction search, and sidebar navigation. The workspace header exposes quick actions such as Add Sale, Add Purchase, and other document types. Navigation items can be hidden by business settings.

**Main data:** Selected business, subscription state, transaction and financial summaries, navigation preferences.

**Connections:** Summaries draw from sales, purchases, payments, inventory, and other workspace records. Shortcuts open the relevant document entry screens.

## 3. Parties

**Screen:** `/workspace/parties`.

**Functions:** Customer and supplier records; names, contact information, address and GST details; opening balance and credit information; party search, selection, activity, and balances. A party can be chosen in sales, purchase, and payment documents.

**Main data:** Party profile, contact and tax fields, opening balance, transaction activity, outstanding balance.

**Connections:** Invoices, bills, receipts, payments, returns, and party reports reference parties. Changes to those documents can affect a party's displayed balance or history.

## 4. Items and inventory

**Screens:** `/workspace/items`, `/workspace/item-categories`, `/workspace/stock-summary`, `/workspace/low-stock`, `/workspace/stock-adjustment`.

**Functions:** Item and service catalogue; categories, item codes and barcodes; sale and purchase prices, units, tax information, opening stock and minimum stock. Stock Summary presents inventory quantities and values. Low Stock highlights items below threshold. Stock Adjustment records manual stock increases or decreases and their reason/history.

**Main data:** Item, category, unit, prices, tax settings, opening stock, stock movement and adjustment.

**Connections:** Sales and purchase documents select items and can affect stock. Item information also feeds invoice lines, barcode labels, stock reports, and import/export.

## 5. Sales documents

**Screens:** `/workspace/sale-invoices`, `/workspace/estimates`, `/workspace/proforma-invoices`, `/workspace/sale-orders`, `/workspace/delivery-challans`, `/workspace/sale-returns` and document preview routes.

**Functions:** Sale Invoice records customer sales and amounts due or received. Estimate/Quotation and Proforma Invoice prepare preliminary sales documents. Sale Order records a customer order. Delivery Challan records goods for delivery. Sale Return/Credit Note records returned goods or customer credit. Document entry includes party and item selection, quantity, rate, discount, tax, totals, dates, and document numbers. Lists and previews expose the stored documents; conversion, printing, or sharing appears where provided by a screen.

**Main data:** Sales header, document number/date, party, item lines, tax and discounts, charges, paid/due amount, document status, related source document.

**Connections:** Draws on Parties and Items. Invoices and returns relate to stock, customer balances, Payment-In, dashboard totals, and sales/tax reports. Orders, estimates, proforma invoices, and challans may lead to later sales documents.

## 6. Purchases and expenses

**Screens:** `/workspace/purchase-bills`, `/workspace/purchase-orders`, `/workspace/purchase-returns`, `/workspace/expenses` and available document previews.

**Functions:** Purchase Bill records supplier invoices and purchased items. Purchase Order records planned procurement. Purchase Return/Debit Note records goods returned to a supplier. Expenses record non-inventory spending with category, date, payee, amount, and payment method. The document pages include lists, entry, and previews where available.

**Main data:** Supplier, bill/order number, date, item lines, cost, tax, paid/due amount, return link, expense category and payment mode.

**Connections:** Draws on Parties and Items. Bills and returns relate to stock, supplier balances, Payment-Out, cash/bank history, dashboard totals, and purchase/expense reports.

## 7. Receipts, payments, and transaction history

**Screens:** `/workspace/payment-in`, `/workspace/payment-out`, `/workspace/payment-transactions`, `/workspace/transactions`; receipt/payment previews where available.

**Functions:** Payment-In records money received, usually from a customer. Payment-Out records money paid, usually to a supplier. Records can carry a date, amount, payment mode, reference, party, and allocation to a document where offered. Payment Transactions and Transactions show consolidated histories and transaction actions.

**Main data:** Payment record, direction, party, amount, mode, account/reference, allocation, date, status.

**Connections:** Connects invoices and bills to party balances and cash/bank activity. Transaction history also supports dashboard and reports.

## 8. Cash, bank, cheques, and loans

**Screens:** `/workspace/bank-accounts`, `/workspace/cash-in-hand`, `/workspace/cashbook`, `/workspace/cheques`, `/workspace/loan-accounts`.

**Functions:** Bank Accounts maintains account details and bank transaction history, including transfers. Cash In Hand and Cashbook show cash accounts, opening amounts, adjustments, and cash movements. Cheques tracks cheque records and their status/transfer actions. Loan Accounts manages loan balances and transactions.

**Main data:** Bank/cash account, opening balance, movement, transfer, cheque, loan account and loan transaction.

**Connections:** Payments and expenses can create cash or bank effects. Cheque activity can link to payments or bank transactions. Financial reports use balances and movements from this module.

## 9. Reports and financial views

**Screen:** `/workspace/reports`.

**Functions:** Report browser with report selection and applicable filters such as date range, firm, party, and item. Groups visible in the current report menu are Transaction, Party, GST, Item/Stock, Business Status, Taxes, Expense, Sale/Purchase Order, and Loan Accounts. Named views include Sale, Purchase, Day Book, Profit and Loss, Cash Flow, Trial Balance, Balance Sheet, Party Statement, Stock Summary, GSTR views, Bank Statement, and Loan Statement. Individual report screens may include export or print controls.

**Main data:** Aggregated transactions, tax values, balances, inventory, orders, and loans.

**Connections:** Reads from nearly every operational module. A report's figures depend on the selected business/firm and the source documents or account movements.

## 10. Data utilities and sharing

**Screens:** `/workspace/import-data`, `/workspace/export-data`, `/workspace/backup-restore`, `/workspace/share-data`, `/workspace/barcode-utility`.

**Functions:** Import Data handles uploaded files and record preview/import. Export Data produces selected business data. Backup & Restore provides data snapshot and restore controls. Share Data presents data-sharing actions and history. Barcode Utility uses item data to create printable labels. Some of these routes exist but are not currently shown in the main sidebar.

**Main data:** Import file and mapping, export selection, backup snapshot, share record, item barcode/label settings.

**Connections:** Import/export and backup/restore span parties, items, and transaction records. Barcode Utility reads Items. Share actions may include documents from Sales.

## 11. Business settings and subscriptions

**Screens:** `/workspace/settings`, `/workspace/plans`.

**Functions:** Settings is organized into General, Transaction, Print, Taxes & GST, Party, Item, and Accounting sections. It holds business details, document behavior, print preferences, tax defaults, and feature toggles. Plans displays available plans, subscription state, and purchase/upgrade controls. An expired or read-only subscription can limit record creation or editing.

**Main data:** Business profile, preferences, document and print settings, tax settings, plan, subscription, usage limits.

**Connections:** Settings affects navigation and document entry. Subscription state gates write actions across the workspace. Live checkout depends on payment gateway configuration.

## 12. Platform administration and external connections

**Screens:** `/admin`, `/workspace/whatsapp-connect`, `/workspace/vyapar-network`.

**Functions:** The platform administration screen covers overview, businesses, users, plans, payments, requests, and subscriptions for authorized administrators. WhatsApp Connect and Vyapar Network provide connection and network-related screens; their provider-dependent behavior needs the relevant service configuration.

**Main data:** Platform user/business, plan, subscription, payment/request record, connection or network state.

**Connections:** Administration controls the SaaS account and plan context used by workspace businesses. External connection screens relate to sharing or messaging business information.

