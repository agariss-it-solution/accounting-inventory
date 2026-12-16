const batchTypes = {
  "sale-invoices": {
    title: "Sale Invoices",
    button: "Add Sale",
    metric: "Total Sales Amount",
    desc: "Received",
    columns: [
      "DATE",
      "INVOICE NO.",
      "PARTY NAME",
      "PAYMENT TYPE",
      "TOTAL",
      "RECEIVED/PAID",
      "BALANCE",
      "STATUS",
    ],
  },
  estimates: {
    title: "Estimate/Quotation",
    button: "Add Estimate",
    metric: "Total Quotations",
    desc: "Converted",
    columns: ["DATE", "ESTIMATE NO.", "PARTY NAME", "VALID UNTIL", "TOTAL", "CONVERTED", "STATUS"],
  },
  proforma: {
    title: "Proforma Invoice",
    button: "Add Proforma",
    metric: "Total Quotations",
    desc: "Converted",
    columns: ["DATE", "PROFORMA NO.", "PARTY NAME", "TOTAL", "STATUS"],
  },
  "payment-in": {
    title: "Payment-In",
    button: "Add Payment-In",
    metric: "Total Amount",
    desc: "Received",
    columns: ["DATE", "RECEIPT NO.", "PARTY NAME", "PAYMENT MODE", "AMOUNT", "NOTES"],
  },
  "sale-orders": {
    title: "Sale Orders",
    button: "Add Sale Order",
    metric: "Total Orders",
    desc: "Converted",
    columns: ["DATE", "ORDER NO.", "PARTY NAME", "DELIVERY DATE", "TOTAL", "STATUS"],
  },
  "delivery-challan": {
    title: "Delivery Challan",
    button: "Add Delivery Challan",
    metric: "Total Challans",
    desc: "Converted to invoice",
    columns: ["DATE", "CHALLAN NO.", "PARTY NAME", "TOTAL", "STATUS"],
  },
  "sale-returns": {
    title: "Sale Return / Credit Note",
    button: "Add Credit Note",
    metric: "Total Credit Notes",
    desc: "Received/Paid",
    columns: [
      "DATE",
      "REF NO.",
      "PARTY NAME",
      "CATEGORY NAME",
      "TYPE",
      "TOTAL",
      "RECEIVED/PAID",
      "BALANCE",
    ],
  },
  "purchase-bills": {
    title: "Purchase Bills",
    button: "Add Purchase",
    metric: "Total Purchase Amount",
    desc: "Paid",
    columns: [
      "DATE",
      "BILL NO.",
      "PARTY NAME",
      "PAYMENT TYPE",
      "TOTAL",
      "PAID",
      "BALANCE",
      "STATUS",
    ],
  },
  "payment-out": {
    title: "Payment-Out",
    button: "Add Payment-Out",
    metric: "Total Amount",
    desc: "Paid",
    columns: ["DATE", "PAYMENT NO.", "PARTY NAME", "PAYMENT MODE", "AMOUNT", "NOTES"],
  },
  expenses: {
    title: "Expenses",
    button: "Add Expenses",
    metric: "Total Expenses",
    desc: "This period",
    columns: [
      "DATE",
      "EXPENSE NO.",
      "CATEGORY",
      "PARTY / PAID TO",
      "PAYMENT MODE",
      "AMOUNT",
      "ATTACHMENT",
    ],
  },
  "purchase-orders": {
    title: "Purchase Orders",
    button: "Add Purchase Order",
    metric: "Total Orders",
    desc: "Converted",
    columns: ["DATE", "ORDER NO.", "SUPPLIER", "DELIVERY DATE", "TOTAL", "STATUS"],
  },
  "purchase-returns": {
    title: "Purchase Return / Debit Note",
    button: "Add Debit Note",
    metric: "Total Debit Notes",
    desc: "Paid/Received",
    columns: [
      "DATE",
      "REF NO.",
      "PARTY NAME",
      "CATEGORY NAME",
      "TYPE",
      "TOTAL",
      "RECEIVED/PAID",
      "BALANCE",
    ],
  },
  pos: {
    title: "Vyapar POS",
    button: "Open POS Billing",
    metric: "POS Sales",
    desc: "Today",
    columns: ["DATE", "BILL NO.", "CUSTOMER", "ITEMS", "TOTAL", "PAYMENT MODE"],
  },
};
const batchRows = (() => {
  try {
    return DataService.get("vyaparflow_transactions", JSON.parse("null")) || {};
  } catch {
    return {};
  }
})();
Object.keys(batchTypes).forEach((k) => {
  if (!Array.isArray(batchRows[k])) batchRows[k] = [];
});
function persistBatchRows() {
  vfStampRecords();
  DataService.set("vyaparflow_transactions", batchRows);
}
let activeBatchPage = null,
  batchModalType = null;
function openBatchPage(key) {
  if (!batchTypes[key]) return;
  document.getElementById("dashboard").style.display = "none";
  document.getElementById("partiesPage").classList.remove("active");
  document.getElementById("whatsappPage").classList.remove("active");
  const ws = document.getElementById("batchWorkspace");
  ws.classList.add("active");
  document.querySelectorAll(".b-page").forEach((p) => p.classList.remove("active"));
  const page = document.getElementById(key + "-page");
  page.classList.add("active");
  activeBatchPage = key;
  if (key === "pos") {
    renderBatchPage(key);
    openSaleEntry();
    return;
  }
  renderBatchPage(key);
}
function batchPageMarkup(key) {
  const t = batchTypes[key],
    isReturn = key === "sale-returns" || key === "purchase-returns";
  const kpi = key === "expenses" ? "Total Expenses" : t.metric;
  return `<div class="b-page-head"><h1>${t.title}</h1><div class="b-head-actions"><button class="b-red" onclick="batchAdd('${key}')">＋ ${t.button}</button><button class="icon-action" onclick="showToast('${t.title} settings')">⚙</button></div></div>
 <div class="b-filter"><span>Filter by :</span><select class="b-chip"><option>This Month</option><option>Today</option><option>Yesterday</option><option>This Week</option><option>Last Month</option><option>Custom Range</option></select><input type="date" value="2026-11-01"><span>To</span><input type="date" value="2026-11-30"><select class="b-chip"><option>${escapeHtml(vfActiveFirmName())}</option></select>${key === "sale-returns" || key === "purchase-returns" ? `<select id="returnKind"><option>${key === "sale-returns" ? "Credit Note" : "Debit Note"}</option><option>${key === "sale-returns" ? "Exchange" : "Purchase Return"}</option></select>` : ""}<span style="margin-left:auto;display:flex;gap:16px"><button class="icon-action" onclick="exportBatch('${key}')">▦ Excel Report</button><button class="icon-action" onclick="window.print()">▤ Print</button></span></div>
 <div class="b-kpi-strip"><div class="b-kpi"><span>${kpi}</span><strong id="${key}-metric">₹ 0.00</strong><small>${t.desc}: <b>₹ 0.00</b>　│　Balance: <b>₹ 0.00</b></small></div></div>
 <div class="b-table-panel"><div class="b-table-toolbar"><h2>${key === "sale-invoices" ? "Transactions" : t.title + " Transactions"}</h2><span class="spacer"></span><input class="b-table-search" placeholder="Search transactions" oninput="filterBatchTable('${key}',this.value)"><button class="icon-action" onclick="exportBatch('${key}')">▦</button><button class="icon-action" onclick="window.print()">▤</button></div><div class="b-table-scroll" id="${key}-table"></div><div class="b-total-foot"><span>Total Amount: <b id="${key}-total">₹ 0.00</b></span><span>Balance: ₹ 0.00</span></div></div>`;
}
function renderBatchPage(key) {
  const page = document.getElementById(key + "-page");
  if (!page) return;
  page.innerHTML = batchPageMarkup(key);
  const rows = vfFirmRows(key),
    cols = batchTypes[key].columns;
  const total = rows.reduce((s, r) => s + Number(r.amount || 0), 0);
  document.getElementById(key + "-metric").textContent = "₹ " + total.toFixed(2);
  document.getElementById(key + "-total").textContent = "₹ " + total.toFixed(2);
  if (!rows.length) {
    page.querySelector("#" + key + "-table").innerHTML =
      `<div class="b-empty"><div class="empty-icon">${key.includes("purchase") ? "🛒" : key === "expenses" ? "♧" : "▤"}</div><strong>${key === "expenses" ? "Add your 1st Expense" : "No Transactions to show"}</strong><p>${key === "expenses" ? "Record your business expenses & know your real profits." : "You haven't added any transactions yet."}</p><button class="${key === "expenses" ? "b-red" : "b-red"}" onclick="batchAdd('${key}')">＋ ${batchTypes[key].button}</button></div>`;
    return;
  }
  const data = rows
    .map(
      (r, i) =>
        `<tr>${cols.map((c, j) => `<td>${escapeHtml(String(r.cells?.[j] ?? (j === 0 ? r.date || "—" : j === cols.length - 1 ? r.status || "Recorded" : j === cols.length - 2 ? "₹ " + Number(r.amount || 0).toFixed(2) : r.party || "—")))}</td>`).join("")}</tr>`,
    )
    .join("");
  page.querySelector("#" + key + "-table").innerHTML =
    `<table class="b-table"><thead><tr>${cols.map((c) => `<th>${c}　<span style="color:#8796a5">▽</span></th>`).join("")}</tr></thead><tbody id="${key}-tbody">${data}</tbody></table>`;
}
function filterBatchTable(key, q) {
  document
    .querySelectorAll("#" + key + "-tbody tr")
    .forEach(
      (tr) =>
        (tr.style.display = tr.textContent.toLowerCase().includes(q.toLowerCase()) ? "" : "none"),
    );
}
function batchAdd(key) {
  if (key === "sale-invoices" || key === "pos") {
    openSaleEntry();
    return;
  }
  if (key === "purchase-bills") {
    openPurchaseEntry();
    return;
  }
  batchModalType = key;
  const isExpense = key === "expenses",
    isReturn = key === "sale-returns" || key === "purchase-returns";
  document.getElementById("batchModalTitle").textContent = batchTypes[key].button;
  document.getElementById("batchModalFields").innerHTML =
    `<label>Date<input id="bmDate" type="date" value="${new Date().toISOString().slice(0, 10)}"></label><label>${isExpense ? "Category" : "Party / Supplier"}${isExpense ? '<select id="bmParty"><option>Rent</option><option>Salary</option><option>Electricity</option><option>Transport</option><option>Office Supplies</option><option>Other</option></select>' : '<input id="bmParty" list="bmPartyOptions" placeholder="Select or enter party"><datalist id="bmPartyOptions">' + partyData.map((p) => '<option value="' + escapeHtml(p.name) + '">').join("") + "</datalist>"}</label><label>${isReturn ? "Reference Number" : "Document Number"}<input id="bmRef" placeholder="Auto generated"></label><label>Amount (₹)<input id="bmAmount" type="number" min="0" step="0.01" placeholder="0.00"></label><label>Payment Mode<select id="bmMode"><option>Cash</option><option>UPI</option><option>Card</option><option>Credit</option></select></label><label>Status<select id="bmStatus"><option>Paid</option><option>Pending</option><option>Partially Paid</option><option>Converted</option></select></label>${isExpense ? '<label class="wide">Receipt / Attachment<input id="bmReceipt" type="file" accept="image/*,.pdf"></label><div class="wide b-receipt" id="receiptPreview">Receipt preview will appear here</div>' : ""}<label class="wide">Notes<textarea id="bmNotes" placeholder="Add notes"></textarea></label>`;
  document.getElementById("batchModal").classList.add("show");
  const file = document.getElementById("bmReceipt");
  if (file)
    file.addEventListener("change", () => {
      const f = file.files[0];
      if (f) {
        const box = document.getElementById("receiptPreview");
        box.textContent = f.name;
        if (f.type.startsWith("image/")) {
          const img = document.createElement("img");
          img.src = URL.createObjectURL(f);
          img.style.maxWidth = "100%";
          img.style.maxHeight = "150px";
          box.innerHTML = "";
          box.append(img);
        }
      }
    });
}
function closeBatchModal() {
  document.getElementById("batchModal").classList.remove("show");
}
function saveBatchModal() {
  const key = batchModalType;
  if (!key || !batchRows[key]) return;
  const amount = Number(document.getElementById("bmAmount").value || 0),
    date = document.getElementById("bmDate").value,
    party = document.getElementById("bmParty").value.trim(),
    ref = document.getElementById("bmRef").value || "AUTO-" + (batchRows[key].length + 1),
    mode = document.getElementById("bmMode").value,
    status = document.getElementById("bmStatus").value,
    notes = document.getElementById("bmNotes")?.value || "";
  if (!date) {
    showToast("Select a date");
    return;
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    showToast("Enter an amount greater than zero");
    return;
  }
  const t = batchTypes[key],
    cells = t.columns.map((c) => {
      const x = c.toLowerCase();
      if (x.includes("date")) return date;
      if (
        x.includes("invoice") ||
        x.includes("receipt") ||
        x.includes("payment no") ||
        x.includes("order no") ||
        x.includes("challan no") ||
        x.includes("ref no")
      )
        return ref;
      if (x.includes("party") || x.includes("supplier") || x.includes("paid to"))
        return party || "—";
      if (x.includes("category")) return key === "expenses" ? party : "—";
      if (x.includes("mode") || x.includes("type")) return mode;
      if (x.includes("amount") || x === "total" || x.includes("paid") || x.includes("received"))
        return "₹ " + amount.toFixed(2);
      if (x.includes("balance")) return "₹ 0.00";
      if (x.includes("status")) return status;
      if (x.includes("note")) return notes || "—";
      if (x.includes("attachment"))
        return document.getElementById("bmReceipt")?.files?.[0]?.name || "—";
      return "—";
    });
  const receipt = document.getElementById("bmReceipt")?.files?.[0];
  const record = {
    id: Date.now(),
    date,
    party,
    amount,
    status,
    ref,
    mode,
    notes,
    cells,
    category: key === "expenses" ? party : "",
    receiptName: receipt?.name || "",
  };
  batchRows[key].push(record);
  persistBatchRows();
  closeBatchModal();
  renderBatchPage(key);
  showToast(t.title + " saved");
}
function exportBatch(key) {
  const rows = vfFirmRows(key),
    cols = batchTypes[key].columns;
  const csv = [cols, ...rows.map((r) => r.cells || [])]
    .map((r) => r.map((v) => '"' + String(v ?? "").replaceAll('"', '""') + '"').join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" }),
    a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = key + ".csv";
  a.click();
  URL.revokeObjectURL(a.href);
}
let saleBills = [{ id: 1, rows: [] }],
  activeSaleBill = 0,
  purchaseRows = [];
/* Unit helpers: item baseUnit / secondaryUnit, where 1 baseUnit = unitFactor secondaryUnit. Stock is kept in base units. */
function vfHasUnit(u) {
  return !!u && u !== "None";
}
function vfRowFactor(r) {
  const f = Number(r.unitFactor);
  return vfHasUnit(r.baseUnit) &&
    vfHasUnit(r.secondaryUnit) &&
    r.baseUnit !== r.secondaryUnit &&
    Number.isFinite(f) &&
    f > 0
    ? f
    : 1;
}
function vfRowUnits(r) {
  const list = [];
  if (vfHasUnit(r.baseUnit)) list.push(r.baseUnit);
  if (vfHasUnit(r.secondaryUnit) && !list.includes(r.secondaryUnit)) list.push(r.secondaryUnit);
  if (!list.length) list.push("Pcs", "Kg", "Box", "Mtr");
  if (r.unit && !list.includes(r.unit)) list.unshift(r.unit);
  return list;
}
function vfBaseQtyPerUnit(r, unit) {
  const u = unit === undefined ? r.unit : unit;
  return vfHasUnit(r.secondaryUnit) && u === r.secondaryUnit && u !== r.baseUnit
    ? 1 / vfRowFactor(r)
    : 1;
}
function vfBaseQty(r) {
  return Number(r.qty || 0) * vfBaseQtyPerUnit(r);
}
function vfRound(n, p = 10000) {
  return Math.round(n * p) / p;
}
function vfAdjStock(it, delta, floorAtZero) {
  const v = vfRound(Number(it.stock || 0) + delta, 1000000);
  it.stock = floorAtZero ? Math.max(0, v) : v;
}
function vfSetRowUnit(r, newUnit) {
  const oldM = vfBaseQtyPerUnit(r, r.unit),
    newM = vfBaseQtyPerUnit(r, newUnit);
  if (oldM > 0 && oldM !== newM) r.price = vfRound((Number(r.price || 0) * newM) / oldM);
  r.unit = newUnit;
}
function vfUnitSelect(r, i, fn) {
  return `<select onchange="${fn}(${i},this.value)">${vfRowUnits(r)
    .map(
      (u) =>
        `<option value="${escapeHtml(u)}" ${u === r.unit ? "selected" : ""}>${escapeHtml(u)}</option>`,
    )
    .join("")}</select>`;
}
function vfItemRow(found, priceKey) {
  const unit = vfHasUnit(found.baseUnit)
    ? found.baseUnit
    : vfHasUnit(found.secondaryUnit)
      ? found.secondaryUnit
      : "Pcs";
  return {
    itemId: found.id,
    code: found.code || "",
    name: found.name,
    qty: 1,
    baseUnit: found.baseUnit || "None",
    secondaryUnit: found.secondaryUnit || "None",
    unitFactor: Number(found.unitFactor) || 1,
    unit,
    price: Number(found[priceKey] || 0),
    discount: priceKey === "salePrice" ? Number(found.saleDiscount || 0) : 0,
    taxRate: Number(found.tax || 0),
  };
}
function vfPromptUnit(r, done) {
  const opts = vfRowUnits(r);
  if (opts.length < 2) {
    showToast("No alternate unit set for this item");
    return;
  }
  const v = prompt(
    "Select unit (number or name):\n" + opts.map((u, i) => i + 1 + ". " + u).join("\n"),
    String(opts.indexOf(r.unit) + 1),
  );
  if (v === null) return;
  const t = v.trim(),
    pick = /^\d+$/.test(t)
      ? opts[Number(t) - 1]
      : opts.find((u) => u.toLowerCase() === t.toLowerCase());
  if (!pick) {
    showToast("Unit not recognised");
    return;
  }
  vfSetRowUnit(r, pick);
  done();
}
function setSaleUnit(i, v) {
  vfSetRowUnit(activeBill().rows[i], v);
  renderEntryRows();
}
function setPurchaseUnit(i, v) {
  vfSetRowUnit(purchaseRows[i], v);
  renderPurchaseRows();
}
function openSaleEntry() {
  document.getElementById("saleEntry").classList.add("active");
  document.getElementById("dashboard").style.display = "none";
  document.getElementById("batchWorkspace").classList.remove("active");
  populateEntryParties();
  renderSaleTabs();
  renderEntryRows();
  bwOpened("sale");
}
function closeEntry() {
  document.getElementById("saleEntry").classList.remove("active");
  document.getElementById("purchaseEntry").classList.remove("active");
  if (activeBatchPage) {
    document.getElementById("batchWorkspace").classList.add("active");
    document.getElementById(activeBatchPage + "-page").classList.add("active");
  } else document.getElementById("dashboard").style.display = "grid";
}
function newSaleTab() {
  if (saleBills.length >= 10) {
    showToast("Maximum 10 bills can be open at a time");
    return;
  }
  saleBills.push({ id: Math.max(0, ...saleBills.map((b) => Number(b.id) || 0)) + 1, rows: [] });
  activeSaleBill = saleBills.length - 1;
  renderSaleTabs();
  renderEntryRows();
}
function closeSaleTab(i) {
  if (saleBills.length === 1) {
    closeEntry();
    return;
  }
  saleBills.splice(i, 1);
  activeSaleBill = Math.max(0, Math.min(activeSaleBill, saleBills.length - 1));
  renderSaleTabs();
  renderEntryRows();
}
function renderSaleTabs() {
  const bar = document.getElementById("saleTabs");
  bar.innerHTML =
    saleBills
      .map(
        (b, i) =>
          `<div class="bw-tab ${i === activeSaleBill ? "active" : ""}" onclick="activeSaleBill=${i};renderSaleTabs();renderEntryRows()">Sale #${b.id}<button type="button" aria-label="Close bill" onclick="event.stopPropagation();closeSaleTab(${i})">×</button></div>`,
      )
      .join("") + bwTabsHtml();
}
function activeBill() {
  return saleBills[activeSaleBill];
}
function populateEntryParties() {
  const sel = document.getElementById("entryParty");
  sel.innerHTML =
    '<option value="">Search for a customer by name, phone number [F11]</option>' +
    partyData
      .map((p) => `<option value="${escapeHtml(p.name)}">${escapeHtml(p.name)}</option>`)
      .join("");
  document.getElementById("purchaseParty").innerHTML =
    '<option value="">Select Supplier / Party</option>' +
    partyData.map((p) => `<option>${escapeHtml(p.name)}</option>`).join("");
  bwFillParties();
}
function addEntryRow(q) {
  bwAdd(
    "sale",
    typeof q === "string" ? q : document.getElementById("entryItemSearch")?.value || "",
  );
}
function renderEntryRows() {
  bwRender("sale");
  recalcEntry();
}
function saleLineTotal(r) {
  const taxable = Math.max(0, r.qty * r.price - r.discount);
  return taxable + (taxable * r.taxRate) / 100;
}
function setSaleField(i, k, v) {
  const r = activeBill().rows[i];
  if (k === "unit") vfSetRowUnit(r, v);
  else r[k] = ["qty", "price", "discount"].includes(k) ? Number(v || 0) : v;
  renderEntryRows();
}
function recalcEntry() {
  if (!document.getElementById("entryTotal")) return;
  const rows = activeBill().rows,
    total = rows.reduce((s, r) => s + saleLineTotal(r), 0),
    qty = rows.reduce((s, r) => s + Number(r.qty), 0),
    received = Number(document.getElementById("entryReceived").value || 0);
  document.getElementById("entryTotal").textContent = "₹ " + total.toFixed(2);
  document.getElementById("entryCount").textContent = `Items: ${rows.length}, Quantity: ${qty}`;
  document.getElementById("entryChange").textContent =
    "₹ " + Math.max(0, received - total).toFixed(2);
}
function removeLastItem() {
  activeBill().rows.pop();
  renderEntryRows();
}
function changeLastItem(kind) {
  const r = activeBill().rows.at(-1);
  if (!r) {
    showToast("Add an item first");
    return;
  }
  if (kind === "unit") {
    vfPromptUnit(r, renderEntryRows);
    return;
  }
  const v = prompt(kind === "qty" ? "Enter quantity" : "Enter discount amount", r[kind]);
  if (v !== null) {
    r[kind] = Number(v);
    renderEntryRows();
  }
}
function entryPrompt(label) {
  const v = prompt(label + ":");
  if (v !== null) showToast(label + " updated");
}
function saveEntry() {
  const rows = activeBill().rows;
  if (!rows.length) {
    showToast("Add at least one item before saving");
    return;
  }
  if (
    rows.some(
      (r) =>
        !Number.isFinite(Number(r.qty)) ||
        Number(r.qty) <= 0 ||
        Number(r.price) < 0 ||
        Number(r.discount) < 0,
    )
  ) {
    showToast("Check item quantity, price and discount");
    return;
  }
  const total = rows.reduce((s, r) => s + saleLineTotal(r), 0),
    party = document.getElementById("entryParty").value || "Walk-in Customer";
  batchRows["sale-invoices"].push({
    date: document.getElementById("entryDate").value,
    party,
    amount: total,
    status: "Saved",
    cells: [
      document.getElementById("entryDate").value,
      "SI-" + (batchRows["sale-invoices"].length + 1),
      party,
      document.getElementById("entryPaymentMode").value,
      "₹ " + total.toFixed(2),
      "₹ " + Number(document.getElementById("entryReceived").value || 0).toFixed(2),
      "₹ " +
        Math.max(0, total - Number(document.getElementById("entryReceived").value || 0)).toFixed(2),
      "Saved",
    ],
  });
  persistBatchRows();
  const paidNow = Number(document.getElementById("entryReceived").value || 0);
  saleBills[activeSaleBill].rows.forEach((r) => {
    const it = itemData.find((x) => x.id === r.itemId);
    if (it && it.type !== "Service") vfAdjStock(it, -vfBaseQty(r), true);
  });
  persistItems();
  showToast("Sale invoice saved");
  saleBills[activeSaleBill].rows = [];
  renderEntryRows();
  activeBatchPage = "sale-invoices";
  closeEntry();
  renderBatchPage("sale-invoices");
}
function openPurchaseEntry() {
  document.getElementById("purchaseEntry").classList.add("active");
  document.getElementById("batchWorkspace").classList.remove("active");
  populateEntryParties();
  purchaseRows = [];
  bwPurchaseMin = 2;
  renderPurchaseRows();
  bwOpened("purchase");
}
function addPurchaseRow(q) {
  bwAdd(
    "purchase",
    typeof q === "string" ? q : document.getElementById("purchaseItemSearch")?.value || "",
  );
}
function renderPurchaseRows() {
  bwRender("purchase");
  const total = purchaseRows.reduce((s, r) => {
    const base = Math.max(0, r.qty * r.price - r.discount);
    return s + base + (base * (r.taxRate || 0)) / 100;
  }, 0);
  document.getElementById("purchaseTotal").textContent = "₹ " + total.toFixed(2);
  document.getElementById("purchaseDue").textContent =
    "₹ " +
    Math.max(0, total - Number(document.getElementById("purchasePaid").value || 0)).toFixed(2);
}
function changePurchaseLast(kind) {
  const r = purchaseRows.at(-1);
  if (!r) {
    showToast("Add an item first");
    return;
  }
  if (kind === "unit") {
    vfPromptUnit(r, renderPurchaseRows);
    return;
  }
  const v = prompt("Enter discount amount", r.discount);
  if (v === null) return;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) {
    showToast("Enter a valid amount");
    return;
  }
  r.discount = n;
  renderPurchaseRows();
}
function removePurchaseRow() {
  purchaseRows.pop();
  renderPurchaseRows();
}
function changePurchaseQty() {
  if (!purchaseRows.length) return showToast("Add an item first");
  const q = prompt("Enter quantity", purchaseRows.at(-1).qty);
  if (q !== null) {
    purchaseRows.at(-1).qty = Number(q);
    renderPurchaseRows();
  }
}
function savePurchase() {
  if (!purchaseRows.length) {
    showToast("Add at least one item");
    return;
  }
  if (
    purchaseRows.some(
      (r) =>
        !Number.isFinite(Number(r.qty)) ||
        Number(r.qty) <= 0 ||
        Number(r.price) < 0 ||
        Number(r.discount) < 0,
    )
  ) {
    showToast("Check item quantity, price and discount");
    return;
  }
  const total = purchaseRows.reduce((s, r) => {
      const base = Math.max(0, r.qty * r.price - r.discount);
      return s + base + (base * (r.taxRate || 0)) / 100;
    }, 0),
    party = document.getElementById("purchaseParty").value || "Supplier";
  batchRows["purchase-bills"].push({
    date: document.getElementById("purchaseDate").value,
    party,
    amount: total,
    status: "Saved",
    cells: [
      document.getElementById("purchaseDate").value,
      document.getElementById("supplierInvoice").value ||
        "PB-" + (batchRows["purchase-bills"].length + 1),
      party,
      document.querySelector("#purchaseEntry .b-payment-grid select").value,
      "₹ " + total.toFixed(2),
      "₹ " + Number(document.getElementById("purchasePaid").value || 0).toFixed(2),
      "₹ " +
        Math.max(0, total - Number(document.getElementById("purchasePaid").value || 0)).toFixed(2),
      "Saved",
    ],
  });
  purchaseRows.forEach((r) => {
    const it = itemData.find((x) => x.id === r.itemId);
    if (it && it.type !== "Service") vfAdjStock(it, vfBaseQty(r), false);
  });
  persistItems();
  persistBatchRows();
  closeEntry();
  activeBatchPage = "purchase-bills";
  openBatchPage("purchase-bills");
  showToast("Purchase bill saved");
}
document.querySelectorAll(".subnav a[data-page]").forEach((a) =>
  a.addEventListener("click", (e) => {
    const key = a.dataset.page;
    if (batchTypes[key]) {
      e.preventDefault();
      openBatchPage(key);
    }
  }),
);
document.querySelectorAll(".toolbar .btn.sale").forEach((b) =>
  b.addEventListener("click", () => {
    activeBatchPage = "sale-invoices";
    openSaleEntry();
  }),
);
document.querySelectorAll(".toolbar .btn.purchase").forEach((b) =>
  b.addEventListener("click", () => {
    activeBatchPage = "purchase-bills";
    openPurchaseEntry();
  }),
);
document.getElementById("entryDate").value = new Date().toISOString().slice(0, 10);
document.getElementById("purchaseDate").value = new Date().toISOString().slice(0, 10);
document.getElementById("purchasePaid").addEventListener("input", renderPurchaseRows);
document.addEventListener("keydown", (e) => {
  if (
    e.ctrlKey &&
    e.key.toLowerCase() === "t" &&
    document.getElementById("saleEntry").classList.contains("active")
  ) {
    e.preventDefault();
    newSaleTab();
  }
  if (e.key === "F2" && document.getElementById("saleEntry").classList.contains("active")) {
    e.preventDefault();
    changeLastItem("qty");
  }
  if (e.key === "F4" && document.getElementById("saleEntry").classList.contains("active")) {
    e.preventDefault();
    removeLastItem();
  }
  if (
    e.ctrlKey &&
    e.key.toLowerCase() === "p" &&
    document.getElementById("saleEntry").classList.contains("active")
  ) {
    e.preventDefault();
    saveEntry();
  }
});
