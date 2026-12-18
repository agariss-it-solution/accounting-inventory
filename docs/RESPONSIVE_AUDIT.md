# Responsive audit

This audit covers the current Next.js workspace components. The old page inventory describes a legacy implementation and is not the route map used for this check.

## Checked layouts

The following pages were rendered individually in Chromium at 390px and 768px with mocked API responses. The check measured document width, the workspace width, visible controls extending beyond the viewport, and whether the page threw a runtime error. Where an Add button was available, its initial form or dialog was opened and measured as well.

| Workspace pages | Result with mocked data |
| --- | --- |
| Bank Accounts, Cash In Hand, Cashbook, Cheques, Loan Accounts | No document overflow or runtime error. Cash In Hand's amount filter is inside the scrollable ledger. |
| Delivery Challans, Estimates, Proforma Invoices, Sale Invoices, Sale Orders, Sale Returns | No document overflow or runtime error. Available entry dialogs fit the viewport. |
| Purchase Bills, Purchase Orders, Purchase Returns, Payment In, Payment Out, Expenses | No document overflow or runtime error. Available entry dialogs fit the viewport. |
| Import Data, Export Data, Backup & Restore, Share Data | No document overflow or runtime error. |
| Item Categories, Low Stock, Stock Summary, Stock Adjustment, Barcode Utility | No document overflow or runtime error. |
| Payment Transactions, Plans, Settings, Vyapar Network, WhatsApp Connect | No document overflow or runtime error. Settings tabs are horizontally scrollable. |

The Items page was also checked with a populated item and transaction rows at 320px, 390px, 768px, and 1024px. Its page width stayed within the viewport. The mobile item summary and transaction cards were adjusted after inspecting a rendered screenshot. The shared shell and dashboard were checked at phone, tablet, and desktop widths. Reports, Parties, and the invoice editor have separate responsive layouts in the application.

## Remaining verification

These are browser checks with mocked data. They do not establish that every report variant, every secondary modal, long real-world value, or iOS Safari keyboard interaction has been exercised. Those states require a populated authenticated test account and device or Safari testing. The production build checks all application routes for compile and type errors.
