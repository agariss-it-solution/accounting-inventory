const reportGroups = {
  "Transaction report": [
    "Sale",
    "Purchase",
    "Day book",
    "All Transactions",
    "Profit And Loss",
    "Bill Wise Profit",
    "Cash flow",
    "Trial Balance Report",
    "Balance Sheet",
  ],
  "Party report": [
    "Party Statement",
    "Party wise Profit & Loss",
    "All parties",
    "Party Report By Item",
    "Sale Purchase By Party",
    "Sale Purchase By Party Group",
  ],
  "GST reports": ["GSTR 1", "GSTR 2", "GSTR 3 B", "GSTR 9", "Sale Summary By HSN", "SAC Report"],
  "Item/ Stock report": [
    "Stock summary",
    "Item Report By Party",
    "Item Wise Profit And Loss",
    "Item Category Wise Profit And Loss",
    "Low Stock Summary",
    "Stock Detail",
    "Item Detail",
    "Sale/ Purchase Report By Item Category",
    "Stock Summary Report By Item Category",
    "Item Wise Discount",
  ],
  Taxes: [
    "GST Report",
    "GST Rate Report",
    "Form No. 27EQ",
    "TCS Receivable",
    "TDS Payable",
    "TDS Receivable",
  ],
  "Expense report": ["Expense", "Expense Category Report", "Expense Item Report"],
  "Sale Order report": ["Sale Orders", "Sale Order Item"],
};
let currentReport = "Sale",
  reportTreeExpanded = { assets: true, current: true, equity: true };
function initReports() {
  const host = document.getElementById("reportMenu");
  host.innerHTML = Object.entries(reportGroups)
    .map(
      ([g, items]) =>
        `<div class="rc-group-title">${g}</div>${items.map((n) => `<button class="rc-link" data-report="${n}" onclick="selectReport(${JSON.stringify(n)})">${n}</button>`).join("")}`,
    )
    .join("");
  const now = new Date(),
    first = new Date(now.getFullYear(), now.getMonth(), 1);
  document.getElementById("reportFrom").value = first.toISOString().slice(0, 10);
  document.getElementById("reportTo").value = now.toISOString().slice(0, 10);
}
function openReports(name = "Sale") {
  document.querySelectorAll(".page-view").forEach((p) => p.classList.remove("active"));
  document.querySelector(".dashboard").style.display = "none";
  ["itemsWorkspace", "itemEditor", "batchWorkspace", "saleEntry", "purchaseEntry"].forEach((id) =>
    document.getElementById(id)?.classList.remove("active"),
  );
  document.getElementById("reportsPage").classList.add("active");
  document.querySelectorAll(".nav-item").forEach((n) => n.classList.remove("active"));
  const nav = [...document.querySelectorAll(".nav-item")].find(
    (n) => n.querySelector(".nav-label")?.textContent.trim() === "Reports",
  );
  nav?.classList.add("active");
  selectReport(name);
}
function selectReport(name) {
  currentReport = name;
  document.getElementById("reportTitle").textContent = name;
  document
    .querySelectorAll(".rc-link")
    .forEach((b) => b.classList.toggle("active", b.dataset.report === name));
  renderCurrentReport();
}
function reportRows() {
  let all = [];
  Object.keys(batchRows).forEach((k) => {
    if (Array.isArray(batchRows[k])) all.push(...vfFirmRows(k));
  });
  return all.filter((r) => {
    const d = r.date ? new Date(r.date) : null,
      from = new Date(document.getElementById("reportFrom").value || "1900-01-01"),
      to = new Date(document.getElementById("reportTo").value || "2999-12-31");
    return !d || (!isNaN(d) && d >= from && d <= new Date(to.getTime() + 86400000 - 1));
  });
}
function money(v) {
  return (
    "₹ " +
    Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  );
}
function reportTable(headers, rows, empty = "No data available for the selected period.") {
  if (!rows.length) return `<div class="rc-empty">${empty}</div>`;
  return `<div style="overflow:auto"><table class="rc-table"><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td class="${String(c).startsWith("₹ -") ? "negative" : ""}">${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
function reportFilterRows(rows) {
  const q = (document.getElementById("reportSearch").value || "").toLowerCase();
  return rows.filter((r) => JSON.stringify(r).toLowerCase().includes(q));
}
function renderCurrentReport() {
  const box = document.getElementById("reportContent");
  if (!box) return;
  const tx = reportFilterRows(reportRows());
  const total = tx.reduce((s, r) => s + Number(r.amount || 0), 0),
    saleRows = tx.filter(
      (r) =>
        r.cells?.[1]?.startsWith("SI-") ||
        String(r.type || "")
          .toLowerCase()
          .includes("sale"),
    ),
    purchaseRowsX = tx.filter(
      (r) =>
        r.cells?.[1]?.startsWith("PB-") ||
        String(r.type || "")
          .toLowerCase()
          .includes("purchase"),
    );
  let html = "";
  if (currentReport === "Profit And Loss") {
    html = `<div class="rc-card"><div class="rc-card-head"><strong>Profit &amp; Loss Statement</strong><div class="rc-toggle"><button id="plVyapar" class="active" onclick="setPLView('vyapar')">Vyapar</button><button id="plAccounting" onclick="setPLView('accounting')">Accounting</button></div><span style="margin-left:auto;color:#71847a">For selected period</span></div><div id="plStatement">${profitLossStatement("vyapar")}</div></div>`;
  } else if (currentReport === "Bill Wise Profit") {
    const rows = saleRows.map((r) => [
      r.date || "—",
      r.cells?.[1] || "—",
      r.party || "—",
      money(r.amount),
      money(0),
      '<a class="rc-link-detail" href="#" onclick="showToast(\'Invoice details\');return false">Show ›</a>',
    ]);
    html = `<div class="rc-card"><div class="rc-card-head"><strong>Bill Wise Profit</strong><input class="rc-pill" placeholder="Filter party" oninput="filterBillParty(this)"></div><div id="billProfitTable">${reportTable(["DATE", "INVOICE NO", "PARTY", "TOTAL SALE AMOUNT", "PROFIT (+) / LOSS (-)", "DETAILS"], rows)}</div></div><div class="rc-kpis"><div class="rc-kpi"><span>Total Sale Amount</span><strong>${money(saleRows.reduce((s, r) => s + Number(r.amount || 0), 0))}</strong></div><div class="rc-kpi"><span>Total Profit (+) / Loss (-)</span><strong class="positive">${money(0)}</strong></div></div>`;
  } else if (currentReport === "Cash flow") {
    const rows = tx.map((r) => {
      const isSale = saleRows.includes(r);
      return [
        r.date || "—",
        r.cells?.[1] || "—",
        r.party || "—",
        isSale ? "Sale" : "Purchase",
        r.status || "Recorded",
        isSale ? money(r.amount) : money(0),
        !isSale ? money(r.amount) : money(0),
        money(0),
        "Print / Share",
      ];
    });
    html = `<div class="rc-kpis"><div class="rc-kpi"><span>Opening Cash-in Hand</span><strong>${money(0)}</strong></div></div><div class="rc-card"><div class="rc-card-head"><strong>Cash Flow</strong><div class="rc-options"><label><input type="checkbox" id="cashZero" onchange="renderCurrentReport()"> Show zero amount transaction</label></div></div>${reportTable(["DATE", "REF NO.", "NAME", "CATEGORY", "TYPE", "CASH IN", "CASH OUT", "RUNNING CASH", "PRINT / SHARE"], rows)}</div><div class="rc-summary"><span>Total Cash-in: ${money(saleRows.reduce((s, r) => s + Number(r.amount || 0), 0))}</span><span>Total Cash-out: ${money(purchaseRowsX.reduce((s, r) => s + Number(r.amount || 0), 0))}</span><span>Closing Cash-in Hand: ${money(total)}</span></div>`;
  } else if (currentReport === "Trial Balance Report") {
    html = `<div class="rc-card"><div class="rc-card-head"><strong>Trial Balance</strong><div class="rc-options"><label><input type="checkbox"> Show working trial balance</label><label><input type="checkbox"> Show 0 balances account</label><label><input type="checkbox" checked onchange="toggleTrialTree(this)"> Expand all accounts</label></div></div><div id="trialTree"><div class="rc-tree-row"><button onclick="toggleTree('assets')">${reportTreeExpanded.assets ? "▾" : "▸"}</button><b>Assets</b><span style="margin-left:auto">${money(0)}</span><span>${money(0)}</span></div><div class="rc-tree-row rc-indent"><button onclick="toggleTree('current')">${reportTreeExpanded.current ? "▾" : "▸"}</button><b>Current Assets</b><span style="margin-left:auto">${money(0)}</span><span>${money(0)}</span></div><div class="rc-tree-row rc-indent2"><span>Cash Accounts</span><span style="margin-left:auto">${money(0)}</span><span>${money(0)}</span></div><div class="rc-tree-row"><button onclick="toggleTree('equity')">${reportTreeExpanded.equity ? "▾" : "▸"}</button><b>Equities &amp; Liabilities</b><span style="margin-left:auto">${money(0)}</span><span>${money(0)}</span></div></div><div class="rc-summary"><span>DEBIT: ${money(0)}</span><span>CREDIT: ${money(0)}</span></div></div>`;
  } else if (currentReport === "Balance Sheet") {
    html = `<div class="rc-card"><div class="rc-card-head"><strong>Balance Sheet</strong><div class="rc-toggle"><button class="active" onclick="setBalanceLayout('horizontal',this)">Horizontal</button><button onclick="setBalanceLayout('vertical',this)">Vertical</button></div></div><div id="balanceStatements" class="rc-two-col"><div><div class="rc-statement-title">Equities &amp; Liabilities</div>${statementRows(["Capital Account", "Owner’s Equity", "Reserves & Surplus", "Net Income (Profit)"])}</div><div><div class="rc-statement-title">Assets</div>${statementRows(["Current Assets", "Cash Accounts"])}</div></div><div class="rc-summary"><span>Total Equities &amp; Liabilities: ${money(0)}</span><span>Total Assets: ${money(0)}</span></div></div>`;
  } else if (
    currentReport === "Stock summary" ||
    currentReport === "Low Stock Summary" ||
    currentReport === "Stock Detail" ||
    currentReport === "Item Detail"
  ) {
    let arr = itemData.filter(
      (i) =>
        currentReport !== "Low Stock Summary" || Number(i.stock || 0) <= Number(i.minStock || 0),
    );
    arr = arr.filter((i) =>
      JSON.stringify(i)
        .toLowerCase()
        .includes((document.getElementById("reportSearch").value || "").toLowerCase()),
    );
    html = `<div class="rc-kpis"><div class="rc-kpi"><span>Total Items</span><strong>${arr.length}</strong></div><div class="rc-kpi"><span>Total Stock Units</span><strong>${arr.reduce((s, i) => s + Number(i.stock || 0), 0)}</strong></div><div class="rc-kpi"><span>Stock Value</span><strong>${money(arr.reduce((s, i) => s + Number(i.stock || 0) * Number(i.purchasePrice || 0), 0))}</strong></div></div><div class="rc-card">${reportTable(
      ["ITEM", "CODE", "CATEGORY", "UNIT", "STOCK", "MIN STOCK", "SALE PRICE", "PURCHASE PRICE"],
      arr.map((i) => [
        i.name,
        i.code || "—",
        i.category || "—",
        i.baseUnit || "—",
        i.stock || 0,
        i.minStock || 0,
        money(i.salePrice),
        money(i.purchasePrice),
      ]),
    )}</div>`;
  } else if (
    currentReport === "All parties" ||
    currentReport === "Party Statement" ||
    currentReport === "Party wise Profit & Loss"
  ) {
    const arr = partyData || [];
    html = `<div class="rc-card">${reportTable(
      ["PARTY NAME", "PHONE", "GSTIN", "STATE", "BALANCE", "STATUS"],
      arr.map((p) => [
        p.name,
        p.phone || "—",
        p.gstin || "—",
        p.state || "—",
        money(p.balance),
        p.status || "Active",
      ]),
    )}</div>`;
  } else if (
    currentReport === "Expense" ||
    currentReport === "Expense Category Report" ||
    currentReport === "Expense Item Report"
  ) {
    const exp = vfFirmRows("expenses");
    html = `<div class="rc-kpis"><div class="rc-kpi"><span>Total Expenses</span><strong>${money(exp.reduce((s, r) => s + Number(r.amount || 0), 0))}</strong></div></div><div class="rc-card">${reportTable(
      ["DATE", "CATEGORY", "PARTY / ITEM", "AMOUNT", "STATUS"],
      exp.map((r) => [
        r.date || "—",
        r.category || "General",
        r.party || r.name || "—",
        money(r.amount),
        r.status || "Recorded",
      ]),
    )}</div>`;
  } else {
    let rows = tx.map((r) => [
      r.date || "—",
      r.cells?.[1] || "—",
      r.party || "—",
      r.status || "Recorded",
      money(r.amount),
    ]);
    if (currentReport.includes("Item"))
      rows = itemData.map((i) => [
        i.name,
        i.code || "—",
        i.category || "—",
        i.stock || 0,
        money(i.salePrice),
      ]);
    html = `<div class="rc-card"><div class="rc-card-head"><strong>${currentReport}</strong><span style="color:#81938a">${rows.length} records</span></div>${reportTable(["DATE / ITEM", "REFERENCE", "PARTY / CATEGORY", "STATUS / STOCK", "AMOUNT / PRICE"], rows)}</div>`;
  }
  box.innerHTML = html;
}
function profitLossStatement(mode) {
  const sale = saleRowsTotal(),
    purchase = purchaseRowsTotal(),
    labels =
      mode === "accounting"
        ? [
            ["Income", sale, "positive"],
            ["Cost of Goods Sold", -purchase, "negative"],
            ["Gross Profit", sale - purchase, "positive"],
            ["Expenses", 0, "negative"],
            ["Net Profit", sale - purchase, "positive"],
          ]
        : [
            ["Sale (+)", sale, "positive"],
            ["Credit Note (-)", 0, "negative"],
            ["Sale FA (+)", 0, "positive"],
            ["Purchase (-)", -purchase, "negative"],
            ["Debit Note (+)", 0, "positive"],
            ["Purchase FA (-)", 0, "negative"],
            ["Direct Expenses (-)", 0, "negative"],
            ["Tax Payable (-)", 0, "negative"],
            ["Tax Receivable (+)", 0, "positive"],
            ["Net Profit / Loss", sale - purchase, "positive"],
          ];
  return `<table class="rc-table"><thead><tr><th>PARTICULARS</th><th class="num">AMOUNT</th></tr></thead><tbody>${labels.map(([l, v, c]) => `<tr><td>${l}</td><td class="num ${c}">${money(v)}</td></tr>`).join("")}</tbody></table>`;
}
function saleRowsTotal() {
  return vfFirmRows("sale-invoices").reduce((s, r) => s + Number(r.amount || 0), 0);
}
function purchaseRowsTotal() {
  return vfFirmRows("purchase-bills").reduce((s, r) => s + Number(r.amount || 0), 0);
}
function setPLView(v) {
  document.getElementById("plVyapar").classList.toggle("active", v === "vyapar");
  document.getElementById("plAccounting").classList.toggle("active", v === "accounting");
  document.getElementById("plStatement").innerHTML = profitLossStatement(v);
}
function statementRows(names) {
  return names
    .map(
      (n) =>
        `<div class="rc-tree-row"><span>${n}</span><span style="margin-left:auto">${money(0)}</span></div>`,
    )
    .join("");
}
function setBalanceLayout(layout, btn) {
  document.querySelectorAll(".rc-toggle button").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  const el = document.getElementById("balanceStatements");
  el.classList.toggle("rc-two-col", layout === "horizontal");
  el.style.display = layout === "vertical" ? "block" : "grid";
}
function toggleTree(k) {
  reportTreeExpanded[k] = !reportTreeExpanded[k];
  renderCurrentReport();
}
function toggleTrialTree(cb) {
  Object.keys(reportTreeExpanded).forEach((k) => (reportTreeExpanded[k] = cb.checked));
  renderCurrentReport();
}
function filterBillParty(input) {
  const q = input.value.toLowerCase();
  document
    .querySelectorAll("#billProfitTable tbody tr")
    .forEach((tr) => (tr.style.display = tr.textContent.toLowerCase().includes(q) ? "" : "none"));
}
function updateReportDates() {
  const p = document.getElementById("reportPeriod").value,
    now = new Date();
  let from = new Date(now.getFullYear(), now.getMonth(), 1);
  if (p === "Last Month") from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  if (p === "Last 7 Days") from = new Date(now.getTime() - 6 * 86400000);
  if (p === "This Year") from = new Date(now.getFullYear(), 0, 1);
  if (p === "Custom") return;
  const to = p === "Last Month" ? new Date(now.getFullYear(), now.getMonth(), 0) : now;
  document.getElementById("reportFrom").value = from.toISOString().slice(0, 10);
  document.getElementById("reportTo").value = to.toISOString().slice(0, 10);
  renderCurrentReport();
}
function exportCurrentReport(kind = "csv") {
  const table = document.querySelector("#reportContent table");
  if (!table) {
    showToast("No tabular data to export");
    return;
  }
  let rows = [...table.querySelectorAll("tr")].map((tr) =>
    [...tr.children].map((td) => td.innerText.trim()),
  );
  if (kind === "pdf") {
    window.print();
    return;
  }
  const csv = rows
    .map((r) => r.map((v) => '"' + v.replaceAll('"', '""') + '"').join(","))
    .join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = currentReport.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
  showToast("Report exported");
}
// Route Reports navigation and dashboard report shortcuts into the same viewer.
document.querySelectorAll(".nav-item").forEach((a) => {
  if (a.querySelector(".nav-label")?.textContent.trim() === "Reports")
    a.addEventListener("click", (e) => {
      e.preventDefault();
      openReports();
    });
});
document.querySelectorAll(".report").forEach((a) =>
  a.addEventListener("click", (e) => {
    e.preventDefault();
    openReports(a.innerText.replace("›", "").trim().replace("Daybook Report", "Day book"));
  }),
);
initReports();
