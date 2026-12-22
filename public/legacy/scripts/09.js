/* Agariss Bill Desk final integration layer */
(function () {
  const $ = (s) => document.querySelector(s),
    by = (id) => document.getElementById(id);
  window.hideAllViews = function () {
    const dash = by("dashboard");
    if (dash) dash.style.display = "none";
    [
      "partiesPage",
      "whatsappPage",
      "itemsWorkspace",
      "itemEditor",
      "batchWorkspace",
      "reportsPage",
      "vf6Workspace",
      "saleEntry",
      "purchaseEntry",
    ].forEach((id) => by(id)?.classList.remove("active"));
    document.querySelectorAll(".page-view").forEach((x) => x.classList.remove("active"));
  };
  const oldGo = window.goPage,
    oldItems = window.openItemsPage,
    oldBatch = window.openBatchPage,
    oldReports = window.openReports;
  window.goPage = function (page) {
    hideAllViews();
    if (page === "home") {
      by("dashboard").style.display = "grid";
      document
        .querySelectorAll(".nav-item")
        .forEach((n) =>
          n.classList.toggle(
            "active",
            n.querySelector(".nav-label")?.textContent.trim() === "Home",
          ),
        );
      return;
    }
    return oldGo(page);
  };
  window.openItemsPage = function (page) {
    hideAllViews();
    return oldItems(page);
  };
  window.openBatchPage = function (key) {
    hideAllViews();
    return oldBatch(key);
  };
  window.openReports = function (name) {
    hideAllViews();
    return oldReports(name);
  };
  const oldVf6 = window.vf6Route;
  window.vf6Route = function (route) {
    hideAllViews();
    if (route === "online-store" || route === "marketing") {
      by("vf6Workspace").classList.add("active");
      by("vf6Workspace").innerHTML =
        `<div class="vf6-head"><div><h1>${route === "online-store" ? "Online Store" : "Marketing"}</h1><p>${route === "online-store" ? "Manage your online business presence." : "Promote your business and reach more customers."}</p></div></div><div class="vf6-card"><h3>${route === "online-store" ? "Online Store Setup" : "Marketing Centre"}</h3><p style="color:#6b7f75">${route === "online-store" ? "Connect a storefront and publish your product catalogue." : "Plan campaigns, manage promotions and track customer engagement."}</p><button class="vf6-btn primary" onclick="showToast('This service connection can be configured next')">${route === "online-store" ? "Configure Store" : "Create Campaign"}</button></div>`;
      return;
    }
    return oldVf6(route);
  };
  // Search modal: searchable route catalogue, keyboard navigation and direct opening.
  const routes = [
    ["Cashbook", "cash-accounts"],
    ["Payment-mode Transactions", "transactions"],
    ["Backup & Restore", "cloud-backup"],
    ["Share Data", "share-data"],
    ["Import Data", "import-data"],
    ["Export Data", "export-data"],
    ["Barcode Utility", "barcode-utility"],
    ["Settings", "settings"],
    ["Plans & Pricing", "plans"],
    ["Online Store", "online-store"],
    ["Marketing", "marketing"],
  ];
  const input = by("searchInput");
  if (input) {
    const holder = document.createElement("div");
    holder.id = "vfSearchResults";
    holder.style.cssText = "max-height:280px;overflow:auto;margin-top:8px";
    input.after(holder);
    function draw() {
      const q = input.value.trim().toLowerCase();
      const matches = routes.filter((x) => !q || x[0].toLowerCase().includes(q));
      holder.innerHTML =
        matches
          .map(
            (x) =>
              `<button type="button" data-route="${x[1]}" style="display:block;width:100%;text-align:left;padding:10px;border:0;border-bottom:1px solid #edf2ef;background:#fff;color:#234237">${x[0]} <span style="float:right;color:#829188">Open ↗</span></button>`,
          )
          .join("") || '<p style="color:#829188">No matching modules.</p>';
    }
    input.addEventListener("input", draw);
    holder.addEventListener("click", (e) => {
      const b = e.target.closest("[data-route]");
      if (!b) return;
      closeSearch();
      vf6Route(b.dataset.route);
    });
    draw();
  }
  // Grow Your Business sidebar children should be routable, not inert links.
  document.querySelectorAll("[data-vf-route]").forEach((a) =>
    a.addEventListener(
      "click",
      (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        vf6Route(a.dataset.vfRoute);
      },
      true,
    ),
  );
  // Saved business name is reflected immediately on load.
  try {
    const st = DataService.get("vyaparflow_settings", JSON.parse("{}"));
    if (st.businessName && $(".business-name")) $(".business-name").textContent = st.businessName;
  } catch {}
  // Live dashboard calculations from persisted transaction data.
  window.vf6RefreshDashboard = function () {
    try {
      const rows = window.batchRows || DataService.get("vyaparflow_transactions", JSON.parse("{}"));
      const arr = (k) => (Array.isArray(rows[k]) ? rows[k] : []);
      const num = (r) => {
        if (Number.isFinite(Number(r.amount))) return Number(r.amount);
        const t = String(r.cells?.[4] || "").replace(/[^\d.-]/g, "");
        return Number(t) || 0;
      };
      const sale = arr("sale-invoices"),
        purchase = arr("purchase-bills"),
        pin = arr("payment-in"),
        pout = arr("payment-out");
      const receivable = sale.reduce(
        (a, r) =>
          a + Math.max(0, num(r) - Number(String(r.cells?.[5] || "").replace(/[^\d.-]/g, "") || 0)),
        0,
      );
      const payable = purchase.reduce(
        (a, r) =>
          a + Math.max(0, num(r) - Number(String(r.cells?.[5] || "").replace(/[^\d.-]/g, "") || 0)),
        0,
      );
      const paidIn = pin.reduce((a, r) => a + num(r), 0),
        paidOut = pout.reduce((a, r) => a + num(r), 0);
      const totalSale = sale.reduce((a, r) => a + num(r), 0);
      const vals = [...document.querySelectorAll(".dashboard .kpi .amount")];
      if (vals[0])
        vals[0].textContent =
          "₹ " +
          (receivable - paidIn).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
      if (vals[1])
        vals[1].textContent =
          "₹ " +
          (payable - paidOut).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
      if (by("salesTotal"))
        by("salesTotal").textContent =
          "₹ " +
          totalSale.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    } catch (e) {
      console.warn("Dashboard sync:", e);
    }
  };
  // Shared cashbook recorder used by all invoice/payment/expense saves.
  window.vf6RecordCash = function (type, amount, date, note, mode) {
    if (String(mode || "Cash").toLowerCase() !== "cash" || !(Number(amount) > 0)) return;
    let c = { opening: 0, entries: [] };
    try {
      c = DataService.get("vyaparflow_cashbook", JSON.parse("null")) || c;
    } catch {}
    c.entries = Array.isArray(c.entries) ? c.entries : [];
    c.entries.push({
      id: Date.now() + Math.floor(Math.random() * 999),
      date: date || new Date().toISOString().slice(0, 10),
      direction: ["Sale", "Payment-In"].includes(type) ? "in" : "out",
      amount: Number(amount),
      type,
      note: note || type,
      firmId: window.vfActiveFirmId(),
    });
    DataService.set("vyaparflow_cashbook", c);
  };
  // Sale / purchase extras persist per current entry.
  window.entryPrompt = function (label) {
    const bill = window.activeBill?.();
    if (!bill) return;
    const key =
      label === "Additional Charges"
        ? "charges"
        : label === "Bill Discount"
          ? "billDiscount"
          : "remarks";
    const old = bill[key] ?? (key === "remarks" ? "" : 0);
    const v = prompt(label + (key === "remarks" ? "" : " (₹)") + ":", String(old));
    if (v === null) return;
    if (key === "remarks") bill[key] = v;
    else {
      const n = Number(v);
      if (!Number.isFinite(n) || n < 0) return showToast("Enter a valid non-negative amount");
      bill[key] = n;
    }
    window.recalcEntry?.();
  };
  const originalRecalc = window.recalcEntry;
  window.recalcEntry = function () {
    if (!by("entryTotal")) return;
    const b = window.activeBill?.();
    if (!b) return originalRecalc?.();
    const base = b.rows.reduce(
      (s, r) => s + Math.max(0, r.qty * r.price - r.discount) * (1 + (r.taxRate || 0) / 100),
      0,
    );
    const total = bwRound(
      "entry",
      Math.max(0, base + Number(b.charges || 0) - Number(b.billDiscount || 0)),
    );
    by("entryTotal").textContent = "₹ " + total.toFixed(2);
    by("entryCount").textContent =
      `Items: ${b.rows.length}, Quantity: ${b.rows.reduce((s, r) => s + Number(r.qty || 0), 0)} · Charges ${Number(b.charges || 0).toFixed(2)} · Discount ${Number(b.billDiscount || 0).toFixed(2)}`;
    const received = Number(by("entryReceived")?.value || 0);
    by("entryChange").textContent = "₹ " + Math.max(0, received - total).toFixed(2);
  };
  const oldSaveEntry = window.saveEntry;
  window.saveEntry = function () {
    const b = window.activeBill?.();
    if (!b || !b.rows.length) return oldSaveEntry();
    const mode = by("entryPaymentMode").value,
      paid = Number(by("entryReceived").value || 0),
      base = b.rows.reduce(
        (s, r) => s + Math.max(0, r.qty * r.price - r.discount) * (1 + (r.taxRate || 0) / 100),
        0,
      ),
      total = bwRound(
        "entry",
        Math.max(0, base + Number(b.charges || 0) - Number(b.billDiscount || 0)),
      ),
      party = by("entryParty").value || "Walk-in Customer",
      date = by("entryDate").value,
      ref = "SI-" + ((batchRows["sale-invoices"] || []).length + 1);
    batchRows["sale-invoices"].push({
      date,
      party,
      amount: total,
      charges: Number(b.charges || 0),
      billDiscount: Number(b.billDiscount || 0),
      remarks: b.remarks || "",
      status: "Saved",
      cells: [
        date,
        ref,
        party,
        mode,
        "₹ " + total.toFixed(2),
        "₹ " + paid.toFixed(2),
        "₹ " + Math.max(0, total - paid).toFixed(2),
        "Saved",
      ],
    });
    persistBatchRows();
    vf6RecordCash("Sale", Math.min(total, paid), date, ref, mode);
    b.rows.forEach((r) => {
      const it = itemData.find((x) => x.id === r.itemId);
      if (it && it.type !== "Service") vfAdjStock(it, -vfBaseQty(r), true);
    });
    persistItems();
    showToast("Sale invoice saved");
    b.rows = [];
    b.charges = 0;
    b.billDiscount = 0;
    b.remarks = "";
    closeEntry();
    openBatchPage("sale-invoices");
    vf6RefreshDashboard();
  };
  // Purchase extras and print action wiring.
  window.purchaseExtras = window.purchaseExtras || { charges: 0, billDiscount: 0, remarks: "" };
  window.purchasePrompt = function (label) {
    const k =
      label === "Additional Charges"
        ? "charges"
        : label === "Bill Discount"
          ? "billDiscount"
          : "remarks";
    const v = prompt(label + (k === "remarks" ? "" : " (₹)") + ":", String(purchaseExtras[k] ?? 0));
    if (v === null) return;
    if (k === "remarks") purchaseExtras[k] = v;
    else {
      const n = Number(v);
      if (!Number.isFinite(n) || n < 0) return showToast("Enter a valid amount");
      purchaseExtras[k] = n;
    }
    renderPurchaseRows();
  };
  const oldRenderPurchase = window.renderPurchaseRows;
  window.renderPurchaseRows = function () {
    oldRenderPurchase();
    if (!by("purchaseTotal")) return;
    const base = purchaseRows.reduce((s, r) => {
      const x = Math.max(0, r.qty * r.price - r.discount);
      return s + x + (x * (r.taxRate || 0)) / 100;
    }, 0);
    const total = bwRound(
      "purchase",
      Math.max(0, base + purchaseExtras.charges - purchaseExtras.billDiscount),
    );
    by("purchaseTotal").textContent = "₹ " + total.toFixed(2);
    by("purchaseDue").textContent =
      "₹ " + Math.max(0, total - Number(by("purchasePaid").value || 0)).toFixed(2);
  };
  const oldSavePurchase = window.savePurchase;
  window.savePurchase = function () {
    if (!purchaseRows.length) return oldSavePurchase();
    const base = purchaseRows.reduce((s, r) => {
        const x = Math.max(0, r.qty * r.price - r.discount);
        return s + x + (x * (r.taxRate || 0)) / 100;
      }, 0),
      total = bwRound(
        "purchase",
        Math.max(0, base + purchaseExtras.charges - purchaseExtras.billDiscount),
      ),
      party = by("purchaseParty").value || "Supplier",
      date = by("purchaseDate").value,
      paid = Number(by("purchasePaid").value || 0),
      mode = $("#purchaseEntry .b-payment-grid select")?.value || "Cash",
      ref = by("supplierInvoice").value || "PB-" + ((batchRows["purchase-bills"] || []).length + 1);
    batchRows["purchase-bills"].push({
      date,
      party,
      amount: total,
      charges: purchaseExtras.charges,
      billDiscount: purchaseExtras.billDiscount,
      remarks: purchaseExtras.remarks,
      status: "Saved",
      cells: [
        date,
        ref,
        party,
        mode,
        "₹ " + total.toFixed(2),
        "₹ " + paid.toFixed(2),
        "₹ " + Math.max(0, total - paid).toFixed(2),
        "Saved",
      ],
    });
    purchaseRows.forEach((r) => {
      const it = itemData.find((x) => x.id === r.itemId);
      if (it && it.type !== "Service") vfAdjStock(it, vfBaseQty(r), false);
    });
    persistItems();
    persistBatchRows();
    vf6RecordCash("Purchase", Math.min(total, paid), date, ref, mode);
    purchaseRows = [];
    purchaseExtras = { charges: 0, billDiscount: 0, remarks: "" };
    closeEntry();
    openBatchPage("purchase-bills");
    vf6RefreshDashboard();
    showToast("Purchase bill saved");
  };
  // Print preview modal with saved thermal width setting.
  window.vf6PrintInvoice = function (kind) {
    const sale = kind === "sale",
      rows = sale ? window.activeBill?.()?.rows || [] : window.purchaseRows || [],
      settings = DataService.get("vyaparflow_settings", JSON.parse("{}")),
      width = settings.paper === "Thermal" ? settings.thermalWidth || "80mm" : "210mm",
      party = by(sale ? "entryParty" : "purchaseParty")?.value || "",
      date = by(sale ? "entryDate" : "purchaseDate")?.value || "",
      subtotal = rows.reduce((s, r) => {
        const x = Math.max(0, Number(r.qty) * Number(r.price) - Number(r.discount || 0));
        return s + x + (x * Number(r.taxRate || 0)) / 100;
      }, 0),
      charges = sale
        ? Number(window.activeBill?.()?.charges || 0)
        : Number(purchaseExtras.charges || 0),
      discount = sale
        ? Number(window.activeBill?.()?.billDiscount || 0)
        : Number(purchaseExtras.billDiscount || 0),
      total = bwRound(sale ? "entry" : "purchase", Math.max(0, subtotal + charges - discount)),
      gx = vfBuildGst(rows, party);
    const html = `<div id="vf6Receipt" style="width:${width === "58mm" ? "58mm" : width === "80mm" ? "80mm" : "100%"};max-width:100%;margin:auto;font:12px Arial;color:#18251f"><h2 style="text-align:center;margin:0 0 5px">${DataService.get("vyaparflow_settings", JSON.parse("{}")).businessName || "Agariss Bill Desk"}</h2>${vfBizHeaderHtml()}<div style="text-align:center">${sale ? "SALE INVOICE" : "PURCHASE BILL"}</div><hr><p>Date: ${date}<br>Party: ${party}${gx.partyGstin ? "<br>GSTIN: " + String(gx.partyGstin).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]) : ""}${gx.partyState ? "<br>Place of supply: " + gx.partyState : ""}</p><table style="width:100%;border-collapse:collapse"><tr><th align="left">Item</th><th>Qty</th><th align="right">Amount</th></tr>${rows.map((r, ri) => `<tr><td>${String(r.name).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c])}${vfTaxLineHtml(gx.lines[ri], gx.type)}</td><td align="center">${r.qty}</td><td align="right">${(Math.max(0, r.qty * r.price - r.discount) * (1 + (r.taxRate || 0) / 100)).toFixed(2)}</td></tr>`).join("")}</table><hr><p>Taxable Value: ₹ ${gx.taxable.toFixed(2)}<br>${vfTaxTotalsHtml(gx)}Subtotal (incl. tax): ₹ ${subtotal.toFixed(2)}<br>Additional Charges: ₹ ${charges.toFixed(2)}<br>Bill Discount: ₹ ${discount.toFixed(2)}<br><b>Grand Total: ₹ ${total.toFixed(2)}</b></p><hr><div style="text-align:center">Thank you</div></div>`;
    vf6Modal(
      `<h2>Print / Thermal Receipt Preview</h2><div style="max-height:65vh;overflow:auto;background:#f4f7f5;padding:16px">${html}</div><div class="vf6-modal-foot"><button class="vf6-btn" onclick="vf6CloseModal()">Close</button><button class="vf6-btn" onclick="vf6CloseModal()">Cancel</button><button class="vf6-btn primary" onclick="vf6CommitAndPrint('${kind}')">Save &amp; Print</button><button class="vf6-btn" onclick="vf6PrintReceipt()">Print Preview</button></div>`,
    );
  };
  window.vf6CommitAndPrint = function (kind) {
    const html = by("vf6Receipt")?.outerHTML || "";
    vf6CloseModal();
    if (kind === "sale") saveEntry();
    else savePurchase();
    if (html) {
      const w = window.open("", "_blank", "width=500,height=700");
      if (!w) return showToast("Allow pop-ups to print");
      w.document.write(
        `<html><head><title>Receipt</title><style>@page{size:auto;margin:4mm}body{margin:0;padding:3mm}</style></head><body>${html}</body></html>`,
      );
      w.document.close();
      w.focus();
      w.print();
    }
  };
  window.vf6PrintReceipt = function () {
    const el = by("vf6Receipt");
    if (!el) return;
    const w = window.open("", "_blank", "width=500,height=700");
    if (!w) return showToast("Allow pop-ups to print");
    w.document.write(
      `<html><head><title>Receipt</title><style>@page{size:auto;margin:4mm}body{margin:0;padding:3mm}#vf6Receipt{width:${el.style.width};}</style></head><body>${el.outerHTML}</body></html>`,
    );
    w.document.close();
    w.focus();
    w.print();
  };
  // Replace the two entry action buttons with preview-first workflows.
  document
    .querySelector("#saleEntry .save-bill")
    ?.setAttribute("onclick", "vf6PrintInvoice('sale')");
  const purchasePrint = [
    ...document.querySelectorAll("#purchaseEntry .b-entry-footer button"),
  ].find((b) => b.textContent.trim() === "Print");
  if (purchasePrint) purchasePrint.setAttribute("onclick", "vf6PrintInvoice('purchase')");
  // Entry buttons use functional prompts; F8/F9/F12 are supported in both forms.
  document.querySelectorAll("#saleEntry .b-entry-tools button").forEach((b) => {
    if (b.textContent.includes("Additional Charges"))
      b.setAttribute("onclick", "entryPrompt('Additional Charges')");
    if (b.textContent.includes("Bill Discount"))
      b.setAttribute("onclick", "entryPrompt('Bill Discount')");
    if (b.textContent.includes("Remarks")) b.setAttribute("onclick", "entryPrompt('Remarks')");
  });
  document.querySelectorAll("#purchaseEntry .b-entry-tools button").forEach((b) => {
    if (b.textContent.includes("Additional charges"))
      b.setAttribute("onclick", "purchasePrompt('Additional Charges')");
    if (b.textContent.includes("Bill discount"))
      b.setAttribute("onclick", "purchasePrompt('Bill Discount')");
    if (b.textContent.includes("Purchase remarks"))
      b.setAttribute("onclick", "purchasePrompt('Remarks')");
  });
  // Cash expenses and payment transactions saved through transaction modal are mirrored to cashbook.
  const oldSaveBatch = window.saveBatchModal;
  if (oldSaveBatch)
    window.saveBatchModal = function () {
      const key = window.activeBatchPage;
      oldSaveBatch();
      if (["payment-in", "payment-out", "expenses"].includes(key)) {
        try {
          const list = batchRows[key] || [],
            r = list[list.length - 1];
          if (r) {
            const mode = r.cells?.[3] || "Cash";
            vf6RecordCash(
              key === "payment-in"
                ? "Payment-In"
                : key === "payment-out"
                  ? "Payment-Out"
                  : "Expense",
              Number(r.amount || String(r.cells?.[4] || "").replace(/[^\d.-]/g, "")),
              r.date,
              r.party || key,
              mode,
            );
          }
        } catch {}
      }
      vf6RefreshDashboard();
    };
  // Update dashboard after data changes and initial load.
  // Live financial report values: compute from saved rows, item stock and cashbook.
  const reportBase = window.renderCurrentReport;
  window.renderCurrentReport = function () {
    if (reportBase) reportBase();
    try {
      const tx = window.batchRows || DataService.get("vyaparflow_transactions", JSON.parse("{}")),
        sum = (k) =>
          (Array.isArray(tx[k]) ? tx[k] : []).reduce(
            (a, r) => a + Number(r.amount || String(r.cells?.[4] || "").replace(/[^\d.-]/g, "")),
            0,
          ),
        sales = sum("sale-invoices"),
        purchases = sum("purchase-bills"),
        expenses = sum("expenses"),
        items = window.itemData || [],
        cash = DataService.get("vyaparflow_cashbook", JSON.parse('{"opening":0,"entries":[]}')),
        entries = Array.isArray(cash.entries) ? cash.entries : [],
        cashIn = entries
          .filter((x) => x.direction === "in")
          .reduce((a, x) => a + Number(x.amount || 0), 0),
        cashOut = entries
          .filter((x) => x.direction === "out")
          .reduce((a, x) => a + Number(x.amount || 0), 0),
        closing = Number(cash.opening || 0) + cashIn - cashOut,
        stockValue = items.reduce(
          (a, x) => a + Number(x.stock || 0) * Number(x.purchasePrice || 0),
          0,
        ),
        net = sales - purchases - expenses;
      const box =
        by("reportContent") ||
        by("reportBody") ||
        by("reportResults") ||
        by("reportTableContainer") ||
        by("reportView");
      if (currentReport === "Cash flow") {
        document.querySelectorAll(".rc-kpi strong").forEach((x) => {
          if (x.textContent.includes("0.00"))
            x.textContent = "₹ " + Number(cash.opening || 0).toFixed(2);
        });
        document.querySelectorAll(".rc-summary span").forEach((x, i) => {
          if (i === 0) x.textContent = "Total Cash-in: ₹ " + cashIn.toFixed(2);
          if (i === 1) x.textContent = "Total Cash-out: ₹ " + cashOut.toFixed(2);
          if (i === 2) x.textContent = "Closing Cash-in Hand: ₹ " + closing.toFixed(2);
        });
      }
      if (currentReport === "Balance Sheet" || currentReport === "Trial Balance Report") {
        document
          .querySelectorAll(".rc-summary span")
          .forEach(
            (x, i) =>
              (x.textContent =
                (i === 0 ? "Total Equities & Liabilities: " : "Total Assets: ") +
                "₹ " +
                (i === 0
                  ? Math.max(0, stockValue + closing + net)
                  : Math.max(0, stockValue + closing)
                ).toFixed(2)),
          );
      }
    } catch (e) {
      console.warn("Report live sync:", e);
    }
  };
  document.addEventListener("DOMContentLoaded", vf6RefreshDashboard);
  setTimeout(vf6RefreshDashboard, 100);
})();
