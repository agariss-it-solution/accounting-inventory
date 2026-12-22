export const navGroups = [
  { label: "Home", icon: "⌂", items: [["Dashboard", "dashboard"]] },
  { label: "Parties", icon: "♙", items: [["Party Details", "parties"]] },
  { label: "Items", icon: "♧", items: [["Items", "items"]] },
  {
    label: "Sale",
    icon: "▧",
    items: [
      ["Sale Invoices", "sale-invoices"],
      ["Estimate / Quotation", "estimates"],
      ["Proforma Invoice", "proforma-invoices"],
      ["Payment-In", "payment-in"],
      ["Sale Order", "sale-orders"],
      ["Delivery Challan", "delivery-challans"],
      ["Sale Return / Credit Note", "sale-returns"],
    ],
  },
  {
    label: "Purchase & Expense",
    icon: "🛒",
    items: [
      ["Purchase Bills", "purchase-bills"],
      ["Payment-Out", "payment-out"],
      ["Expenses", "expenses"],
      ["Purchase Order", "purchase-orders"],
      ["Purchase Return / Dr. Note", "purchase-returns"],
    ],
  },
  {
    label: "Cash & Bank",
    icon: "▤",
    items: [
      ["Bank Accounts", "bank-accounts"],
      ["Cash In Hand", "cash-in-hand"],
      ["Cheques", "cheques"],
      ["Loan Accounts", "loan-accounts"],
    ],
  },
  { label: "Reports", icon: "▥", items: [["Reports", "reports"]] },
  // {
  //   label: "Sync, Share & Backup",
  //   icon: "⟳",
  //   items: [
  //     ["Backup & Restore", "backup-restore"],
  //     ["Share Data", "share-data"],
  //   ],
  // },
  {
    label: "Utilities",
    icon: "⚒",
    items: [
      ["Import Data", "import-data"],
      ["Export Data", "export-data"],
      // ["Barcode Utility", "barcode-utility"],
    ],
  },
  { label: "Settings", icon: "⚙", items: [["Settings", "settings"]] },
  { label: "Plans & Pricing", icon: "♙", items: [["Plans & Pricing", "plans"]] },
] as const;
