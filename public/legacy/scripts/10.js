/* Agariss Bill Desk targeted completion: reports, ledgers, actions, chart and local auth */
(function () {
  const $ = (s) => document.querySelector(s),
    by = (id) => document.getElementById(id);
  const read = (k, d) => DataService.get(k, d);
  const write = (k, v) => DataService.set(k, v);
  window.batchRows =
    typeof batchRows !== "undefined" ? batchRows : read("vyaparflow_transactions", {});
  window.partyData = typeof partyData !== "undefined" ? partyData : read("vyaparflow_parties", []);
  window.itemData = typeof itemData !== "undefined" ? itemData : read("vyaparflow_items", []);
  const n = (v) => {
    if (typeof v === "number") return v;
    return Number(String(v ?? "").replace(/[^0-9.-]/g, "")) || 0;
  };
  const money = (v) =>
    "₹ " +
    Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const tx = () => window.batchRows || read("vyaparflow_transactions", {});
  const rows = (k) =>
    (Array.isArray(tx()[k]) ? tx()[k] : []).filter((r) => window.vfInActiveFirm(r));
  const partyList = () =>
    Array.isArray(window.partyData) ? window.partyData : read("vyaparflow_parties", []);
  const itemList = () =>
    Array.isArray(window.itemData) ? window.itemData : read("vyaparflow_items", []);
  const persistPartyLedger = () => {
    if (typeof persistParties === "function") persistParties();
    else write("vyaparflow_parties", partyList());
  };

  // Party ledgers: unified positive balance = receivable; negative = payable.
  window.vfSyncPartyLedger = function (kind, partyName, amount, date, ref, status) {
    const amountN = Math.max(0, n(amount));
    if (!partyName || !amountN) return;
    let list = partyList();
    let p = list.find(
      (x) =>
        String(x.name || "")
          .trim()
          .toLowerCase() === String(partyName).trim().toLowerCase(),
    );
    if (!p) {
      p = {
        id: Date.now(),
        name: partyName,
        balance: 0,
        transactions: [],
        status: "Active",
        firmId: window.vfActiveFirmId(),
      };
      list.push(p);
    }
    p.transactions = Array.isArray(p.transactions) ? p.transactions : [];
    const debit = ["sale-invoices", "payment-out"].includes(kind),
      credit = ["purchase-bills", "payment-in"].includes(kind);
    const sign = debit ? 1 : -1;
    const prior = n(p.balance),
      next = prior + sign * amountN;
    p.transactions.push({
      date: date || new Date().toISOString().slice(0, 10),
      type:
        kind === "sale-invoices"
          ? "Sale"
          : kind === "purchase-bills"
            ? "Purchase"
            : kind === "payment-in"
              ? "Payment-In"
              : "Payment-Out",
      invoice: ref || kind,
      debit: debit ? money(amountN) : "—",
      credit: credit ? money(amountN) : "—",
      balance: money(Math.abs(next)),
      status: status || "Recorded",
      firmId: window.vfActiveFirmId(),
    });
    p.balance = next;
    p.status = "Active";
    persistPartyLedger();
    if (typeof renderPartyList === "function") renderPartyList();
    if (typeof renderTransactions === "function" && window.selectedPartyId === p.id)
      renderTransactions();
  };
  const syncFromRecord = (key, r) => {
    if (!r || r._partyLedgerSynced) return;
    const amount = n(r.amount),
      paid = n(r.paid ?? r.paidAmount ?? r.cells?.[5]);
    const party = r.party || "";
    if (["sale-invoices", "purchase-bills"].includes(key)) {
      window.vfSyncPartyLedger(key, party, amount, r.date, r.ref || r.cells?.[1], r.status);
      if (paid > 0)
        window.vfSyncPartyLedger(
          key === "sale-invoices" ? "payment-in" : "payment-out",
          party,
          paid,
          r.date,
          (r.ref || r.cells?.[1]) + " payment",
          "Recorded",
        );
    } else if (["payment-in", "payment-out"].includes(key))
      window.vfSyncPartyLedger(key, party, amount, r.date, r.ref || r.cells?.[1], r.status);
    r._partyLedgerSynced = true;
  };
  // Wrap modal save so payments and other manually entered transaction types hit the party ledger.
  const oldModalSave = window.saveBatchModal;
  if (oldModalSave)
    window.saveBatchModal = function () {
      const key = typeof batchModalType !== "undefined" ? batchModalType : window.batchModalType;
      const before = rows(key).length;
      oldModalSave();
      const r = rows(key)[before];
      if (r) {
        syncFromRecord(key, r);
        const mode = r.mode || r.cells?.[3] || "Cash";
        if (["payment-in", "payment-out", "expenses"].includes(key))
          window.vf6RecordCash(
            key === "payment-in" ? "Payment-In" : key === "payment-out" ? "Payment-Out" : "Expense",
            n(r.amount ?? r.cells?.[4]),
            r.date,
            r.ref || r.party || key,
            mode,
          );
      }
      window.vf6RefreshDashboard?.();
    };
  // Patch sales/purchase save wrappers at their final public entry points.
  const oldSaleSave = window.saveEntry;
  if (oldSaleSave)
    window.saveEntry = function () {
      const before = rows("sale-invoices").length;
      oldSaleSave();
      const r = rows("sale-invoices")[before];
      if (r) syncFromRecord("sale-invoices", r);
      window.vf6RefreshDashboard?.();
    };
  const oldPurchaseSave = window.savePurchase;
  if (oldPurchaseSave)
    window.savePurchase = function () {
      const before = rows("purchase-bills").length;
      oldPurchaseSave();
      const r = rows("purchase-bills")[before];
      if (r) syncFromRecord("purchase-bills", r);
      window.vf6RefreshDashboard?.();
    };

  // Reports: render financial statements from structured totals; zero remains zero.
  const baseReport = window.renderCurrentReport;
  window.renderCurrentReport = function () {
    const reportName = typeof currentReport !== "undefined" ? currentReport : window.currentReport;
    if (
      ![
        "Profit And Loss",
        "Bill Wise Profit",
        "Cash flow",
        "Trial Balance Report",
        "Balance Sheet",
      ].includes(reportName)
    )
      return baseReport?.();
    const salesRows = rows("sale-invoices"),
      purchaseRows = rows("purchase-bills"),
      expenseRows = rows("expenses");
    const sales = salesRows.reduce((a, r) => a + n(r.amount ?? r.cells?.[4]), 0);
    const purchases = purchaseRows.reduce((a, r) => a + n(r.amount ?? r.cells?.[4]), 0);
    const expenses = expenseRows.reduce((a, r) => a + n(r.amount ?? r.cells?.[4]), 0);
    const stockValue = itemList().reduce((a, i) => a + n(i.stock) * n(i.purchasePrice), 0);
    const ft = window.vfFirmPartyTotals(),
      receivables = ft.receivable,
      payables = ft.payable;
    const cash = read("vyaparflow_cashbook", { opening: 0, entries: [] }),
      entries = (Array.isArray(cash.entries) ? cash.entries : []).filter((e) =>
        window.vfInActiveFirm(e),
      );
    const cashOpening = window.vfCashOpening(cash),
      cashIn = entries.filter((e) => e.direction === "in").reduce((a, e) => a + n(e.amount), 0),
      cashOut = entries.filter((e) => e.direction === "out").reduce((a, e) => a + n(e.amount), 0);
    const cashClosing = cashOpening + cashIn - cashOut,
      profit = sales - purchases - expenses,
      assets = stockValue + cashClosing + receivables,
      liabilities = payables,
      equity = assets - liabilities;
    const box = by("reportContent");
    if (!box) return;
    const table = (heads, data) =>
      typeof reportTable === "function"
        ? reportTable(heads, data)
        : '<table class="rc-table"><thead><tr>' +
          heads.map((h) => "<th>" + h + "</th>").join("") +
          "</tr></thead><tbody>" +
          data
            .map((row) => "<tr>" + row.map((v) => "<td>" + v + "</td>").join("") + "</tr>")
            .join("") +
          "</tbody></table>";
    if (reportName === "Profit And Loss") {
      const lines = [
        ["Sales Revenue", sales],
        ["Cost of Purchases", purchases],
        ["Gross Profit", sales - purchases],
        ["Operating Expenses", expenses],
        ["Net Profit / (Loss)", profit],
      ];
      box.innerHTML =
        '<div class="rc-card"><div class="rc-card-head"><strong>Profit &amp; Loss Statement</strong><span style="margin-left:auto">Live figures</span></div>' +
        table(
          ["PARTICULARS", "AMOUNT"],
          lines.map((x, i) => [x[0], "<b>" + money(x[1]) + "</b>"]),
        ) +
        '</div><div class="rc-kpis"><div class="rc-kpi"><span>Total Sales</span><strong>' +
        money(sales) +
        '</strong></div><div class="rc-kpi"><span>Total Expenses &amp; Purchases</span><strong>' +
        money(purchases + expenses) +
        '</strong></div><div class="rc-kpi"><span>Net Profit / (Loss)</span><strong>' +
        money(profit) +
        "</strong></div></div>";
    } else if (reportName === "Bill Wise Profit") {
      const data = salesRows.map((r) => {
        const inv = n(r.amount ?? r.cells?.[4]);
        const estimatedCost = inv && sales ? (inv / sales) * purchases : 0;
        return [
          r.date || "—",
          r.ref || r.cells?.[1] || "—",
          r.party || "—",
          money(inv),
          money(inv - estimatedCost),
        ];
      });
      box.innerHTML =
        '<div class="rc-card"><div class="rc-card-head"><strong>Bill Wise Profit</strong><span style="margin-left:auto">Estimated cost allocated proportionally from purchases</span></div>' +
        table(["DATE", "INVOICE NO", "PARTY", "TOTAL SALE", "EST. PROFIT"], data) +
        '</div><div class="rc-kpis"><div class="rc-kpi"><span>Total Sale Amount</span><strong>' +
        money(sales) +
        '</strong></div><div class="rc-kpi"><span>Total Profit (+) / Loss (-)</span><strong>' +
        money(sales - purchases) +
        "</strong></div></div>";
    } else if (reportName === "Cash flow") {
      let run = cashOpening;
      const data = entries.map((e) => {
        const amt = n(e.amount);
        if (e.direction === "in") run += amt;
        else run -= amt;
        return [
          e.date || "—",
          e.note || e.type || "—",
          e.type || "—",
          e.direction === "in" ? money(amt) : money(0),
          e.direction === "out" ? money(amt) : money(0),
          money(run),
        ];
      });
      box.innerHTML =
        '<div class="rc-kpis"><div class="rc-kpi"><span>Opening Cash</span><strong>' +
        money(cashOpening) +
        '</strong></div><div class="rc-kpi"><span>Cash In</span><strong>' +
        money(cashIn) +
        '</strong></div><div class="rc-kpi"><span>Cash Out</span><strong>' +
        money(cashOut) +
        '</strong></div></div><div class="rc-card"><div class="rc-card-head"><strong>Cash Flow</strong></div>' +
        table(["DATE", "DESCRIPTION", "TYPE", "CASH IN", "CASH OUT", "RUNNING CASH"], data) +
        '</div><div class="rc-summary"><span>Opening: ' +
        money(cashOpening) +
        "</span><span>Total In: " +
        money(cashIn) +
        "</span><span>Total Out: " +
        money(cashOut) +
        "</span><span>Closing: " +
        money(cashClosing) +
        "</span></div>";
    } else if (currentReport === "Trial Balance Report") {
      const debit = assets,
        credit = liabilities + equity;
      box.innerHTML =
        '<div class="rc-card"><div class="rc-card-head"><strong>Trial Balance</strong></div>' +
        table(
          ["ACCOUNT", "DEBIT", "CREDIT"],
          [
            ["Cash in Hand", money(cashClosing), money(0)],
            ["Inventory / Stock", money(stockValue), money(0)],
            ["Trade Receivables", money(receivables), money(0)],
            ["Trade Payables", money(0), money(payables)],
            ["Owner Equity & Retained Earnings", money(0), money(equity)],
          ],
        ) +
        '<div class="rc-summary"><span>Total Debit: ' +
        money(debit) +
        "</span><span>Total Credit: " +
        money(credit) +
        "</span><span>Difference: " +
        money(debit - credit) +
        "</span></div></div>";
    } else {
      box.innerHTML =
        '<div class="rc-card"><div class="rc-card-head"><strong>Balance Sheet</strong></div><div class="rc-two-col"><div><div class="rc-statement-title">Equities &amp; Liabilities</div>' +
        table(
          ["PARTICULARS", "AMOUNT"],
          [
            ["Trade Payables", money(payables)],
            ["Owner Equity &amp; Retained Earnings", money(equity)],
            ["Total Equities &amp; Liabilities", money(liabilities + equity)],
          ],
        ) +
        '</div><div><div class="rc-statement-title">Assets</div>' +
        table(
          ["PARTICULARS", "AMOUNT"],
          [
            ["Cash in Hand", money(cashClosing)],
            ["Inventory", money(stockValue)],
            ["Trade Receivables", money(receivables)],
            ["Total Assets", money(assets)],
          ],
        ) +
        "</div></div></div>";
    }
  };

  // Dashboard date range, totals and chart curve use actual invoice dates/amounts.
  window.vfReplayDashboardChart = function () {
    const svg = $(".chart-wrap svg"),
      line = svg?.querySelector(".trend"),
      fill = svg?.querySelector(".trend-fill");
    if (!line) return;
    const length = Math.ceil(line.getTotalLength());
    line.style.setProperty("--vf-chart-length", String(length));
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      line.style.animation = "none";
      line.style.strokeDashoffset = "0";
      if (fill) {
        fill.style.animation = "none";
        fill.style.opacity = "1";
      }
      return;
    }
    line.style.animation = "none";
    line.style.strokeDashoffset = String(length);
    if (fill) {
      fill.style.animation = "none";
      fill.style.opacity = "0";
    }
    void line.getBoundingClientRect();
    line.style.animation = "";
    if (fill) fill.style.animation = "";
  };
  window.vf6RefreshDashboard = function () {
    const all = rows("sale-invoices"),
      now = new Date(),
      range = by("rangeSelect")?.value || "This Month";
    const start = new Date(now.getFullYear(), now.getMonth(), 1),
      end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    if (range === "Last Month") {
      start.setMonth(start.getMonth() - 1);
      end.setTime(new Date(now.getFullYear(), now.getMonth(), 1).getTime());
    }
    if (range === "Last 7 Days") {
      start.setTime(now.getTime() - 6 * 86400000);
      start.setHours(0, 0, 0, 0);
      end.setTime(now.getTime() + 86400000);
    }
    if (range === "This Year") {
      start.setMonth(0, 0);
      start.setHours(0, 0, 0, 0);
      end.setTime(new Date(now.getFullYear() + 1, 0, 1).getTime());
    }
    const filtered = all.filter((r) => {
      const d = new Date((r.date || r.cells?.[0] || "") + "T00:00:00");
      return !isNaN(d) && d >= start && d < end;
    });
    const total = filtered.reduce((a, r) => a + n(r.amount ?? r.cells?.[4]), 0);
    const ft = window.vfFirmPartyTotals(),
      receivable = ft.receivable,
      payable = ft.payable;
    const vals = document.querySelectorAll(".dashboard .kpi .amount");
    if (vals[0]) vals[0].textContent = money(receivable);
    if (vals[1]) vals[1].textContent = money(payable);
    if (by("salesTotal")) by("salesTotal").textContent = money(total);
    const svg = $(".chart-wrap svg");
    if (svg) {
      const days = Math.max(1, Math.ceil((end - start) / 86400000)),
        buckets = Array.from({ length: Math.min(days, 31) }, () => 0);
      filtered.forEach((r) => {
        const d = new Date((r.date || r.cells?.[0] || "") + "T00:00:00");
        const ix = Math.floor((d - start) / 86400000);
        if (ix >= 0 && ix < buckets.length) buckets[ix] += n(r.amount ?? r.cells?.[4]);
      });
      const max = Math.max(1, ...buckets),
        left = 55,
        right = 890,
        top = 20,
        bottom = 280,
        w = right - left,
        h = bottom - top;
      const pts = buckets.map((v, i) => [
        left + (buckets.length === 1 ? 0 : (i * w) / (buckets.length - 1)),
        bottom - (v / max) * h,
      ]);
      const path = pts.length
        ? pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ")
        : `M${left} ${bottom} L${right} ${bottom}`;
      const area = path + ` L${right} ${bottom} L${left} ${bottom} Z`;
      const paths = svg.querySelectorAll(".trend,.trend-fill");
      if (paths[0]) paths[0].setAttribute("d", path);
      if (paths[1]) paths[1].setAttribute("d", area);
      window.vfReplayDashboardChart();
      const labels = svg.querySelectorAll(".axis");
      labels.forEach((el, i) => {
        if (i >= 5) {
          const ix = Math.round(((i - 5) / Math.max(1, labels.length - 5)) * (buckets.length - 1));
          el.textContent =
            range === "Last 7 Days"
              ? new Date(start.getTime() + ix * 86400000).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                })
              : String(ix + 1);
        }
      });
    }
  };
  const originalGoPage = window.goPage;
  if (originalGoPage)
    window.goPage = function (page) {
      const result = originalGoPage(page);
      if (page === "home") requestAnimationFrame(() => window.vfReplayDashboardChart());
      return result;
    };
  by("rangeSelect")?.addEventListener("change", () => window.vf6RefreshDashboard());
  // Action column on supported transaction tables.
  const originalRenderBatch = window.renderBatchPage;
  window.renderBatchPage = function (key) {
    originalRenderBatch?.(key);
    if (
      ![
        "sale-invoices",
        "purchase-bills",
        "expenses",
        "estimates",
        "sale-orders",
        "delivery-challan",
      ].includes(key)
    )
      return;
    const table = by(key + "-page")?.querySelector(".b-table");
    if (!table) return;
    const head = table.querySelector("thead tr");
    if (head && !head.querySelector("[data-actions-head]"))
      head.insertAdjacentHTML("beforeend", "<th data-actions-head>ACTIONS</th>");
    table.querySelectorAll("tbody tr").forEach((tr, i) => {
      if (tr.querySelector("[data-row-actions]")) return;
      const buttons = `<button class="vf6-btn" onclick="vf6ViewTransaction('${key}',${i})">Print / View</button>${["estimates", "sale-orders", "delivery-challan"].includes(key) ? `<button class="vf6-btn mint" onclick="vf6ConvertTransaction('${key}',${i})">Convert to Sale</button>` : ""}<button class="vf6-btn" style="color:#c33" onclick="vf6DeleteTransaction('${key}',${i})">Delete</button>`;
      tr.insertAdjacentHTML(
        "beforeend",
        `<td data-row-actions style="display:flex;gap:5px">${buttons}</td>`,
      );
    });
  };
  window.vf6ViewTransaction = function (key, i) {
    const r = rows(key)[i];
    if (!r) return;
    const lines = (r.cells || [])
      .map(
        (v, j) =>
          '<tr><th style="text-align:left;padding:6px">' +
          (batchTypes[key]?.columns[j] || "Field") +
          '</th><td style="padding:6px">' +
          String(v ?? "—") +
          "</td></tr>",
      )
      .join("");
    vf6Modal(
      "<h2>Transaction Details</h2><p><b>" +
        key +
        '</b></p><table style="width:100%">' +
        lines +
        '</table><div class="vf6-modal-foot"><button class="vf6-btn" onclick="vf6CloseModal()">Close</button><button class="vf6-btn primary" onclick="window.print()">Print</button></div>',
    );
  };
  window.vf6ConvertTransaction = function (key, i) {
    const r = rows(key)[i];
    if (!r) return;
    const dest = {
      estimates: "sale-invoices",
      "sale-orders": "sale-invoices",
      "delivery-challan": "sale-invoices",
    }[key];
    const next = {
      ...r,
      id: Date.now(),
      ref: "SI-" + (rows(dest).length + 1),
      status: "Converted",
      cells: [
        r.date || new Date().toISOString().slice(0, 10),
        "SI-" + (rows(dest).length + 1),
        r.party || "—",
        "Credit",
        money(r.amount),
        money(0),
        money(r.amount),
        "Converted",
      ],
      convertedFrom: key,
    };
    (tx()[dest] = Array.isArray(tx()[dest]) ? tx()[dest] : []).push(next);
    r.status = "Converted";
    if (r.cells) r.cells[r.cells.length - 1] = "Converted";
    persistBatchRows?.();
    renderBatchPage(key);
    window.vf6RefreshDashboard();
    showToast("Converted to Sale Invoice");
  };
  window.vf6DeleteTransaction = function (key, i) {
    if (!confirm("Delete this transaction?")) return;
    {
      const rec = rows(key)[i],
        ix = tx()[key].indexOf(rec);
      if (ix >= 0) tx()[key].splice(ix, 1);
    }
    persistBatchRows?.();
    renderBatchPage(key);
    window.vf6RefreshDashboard();
    showToast("Transaction deleted");
  };

  // Local sign-in / business registration gate.
  const authCss = `#vfAuthGate{position:fixed;inset:0;z-index:10000;background:linear-gradient(135deg,#10231d,#176b55);display:none;align-items:center;justify-content:center;padding:20px}#vfAuthGate.show{display:flex}#vfAuthGate .auth-card{width:min(470px,96vw);background:#fff;border-radius:16px;padding:28px;box-shadow:0 25px 80px #0005}#vfAuthGate h1{margin:0;color:#176b55;font-size:26px}#vfAuthGate p{color:#73857c}#vfAuthGate input{width:100%;padding:12px;border:1px solid #dce7e1;border-radius:7px;margin:6px 0 12px}#vfAuthGate button{padding:11px 14px;border-radius:7px;border:1px solid #dce7e1;background:#fff;color:#176b55;font-weight:650}#vfAuthGate .primary{background:#176b55;color:#fff;border-color:#176b55;width:100%}#vfAuthGate .auth-switch{display:flex;gap:8px;margin:15px 0}#vfAuthGate .auth-switch button{flex:1}#vfAuthGate .auth-switch .active{background:#ddf3e9}#vfAuthGate .auth-error{color:#c33;font-size:12px;min-height:18px}`;
  const style = document.createElement("style");
  style.textContent = authCss;
  document.head.append(style);
  const gate = document.createElement("div");
  gate.id = "vfAuthGate";
  gate.innerHTML = `<div class="auth-card"><div style="font-size:12px;color:#176b55;font-weight:800;letter-spacing:1.5px;margin-bottom:8px">AGARISS BILL DESK</div><h1>Welcome to Agariss Bill Desk</h1><p>Sign in or register your business to continue.</p><div class="auth-switch"><button id="vfSignTab" class="active" type="button">Sign In</button><button id="vfRegTab" type="button">Register Business</button></div><form id="vfAuthForm"><div id="vfAuthFields"><label>Username<input name="username" autocomplete="username" required></label><label>Password<input name="password" type="password" autocomplete="current-password" required></label></div><div class="auth-error" id="vfAuthError"></div><button class="primary" type="submit">Sign In</button></form><button id="vfDemoLogin" style="width:100%;margin-top:9px;background:#ddf3e9">Continue with Demo Login</button><p style="font-size:11px;margin-bottom:0">Demo access is stored locally on this device for testing.</p></div>`;
  document.body.append(gate);
  let authMode = "signin";
  const fields = by("vfAuthFields"),
    form = by("vfAuthForm");
  function setMode(mode) {
    authMode = mode;
    by("vfSignTab").classList.toggle("active", mode === "signin");
    by("vfRegTab").classList.toggle("active", mode === "register");
    fields.innerHTML =
      mode === "register"
        ? '<label>Owner Name<input name="owner" required></label><label>Mobile<input name="mobile" inputmode="numeric" required></label><label>Business Name<input name="business" required></label><label>Username<input name="username" required></label><label>Password<input name="password" type="password" required></label>'
        : '<label>Username<input name="username" required autocomplete="username"></label><label>Password<input name="password" type="password" required autocomplete="current-password"></label>';
    form.querySelector(".primary").textContent =
      mode === "register" ? "Create Business Account" : "Sign In";
    by("vfAuthError").textContent = "";
  }
  by("vfSignTab").onclick = () => setMode("signin");
  by("vfRegTab").onclick = () => setMode("register");
  function enterApp(a) {
    write("vyaparflow_session", { username: a.username, at: Date.now() });
    gate.classList.remove("show");
    const st = read("vyaparflow_settings", {});
    if (a.businessName && (authMode === "register" || !st.businessName)) {
      st.businessName = a.businessName;
      write("vyaparflow_settings", st);
      $(".business-name").textContent = a.businessName;
      window.vfFirmSyncActiveFromSettings?.(st);
    }
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form).entries()),
      a = read("vyaparflow_auth", null);
    if (authMode === "register") {
      if (!/^\d{10}$/.test(d.mobile.replace(/\D/g, ""))) {
        by("vfAuthError").textContent = "Enter a valid 10-digit mobile number.";
        return;
      }
      const next = {
        ownerName: d.owner,
        mobile: d.mobile,
        username: d.username,
        password: d.password,
        businessName: d.business,
      };
      write("vyaparflow_auth", next);
      enterApp(next);
    } else if (a && a.username === d.username && a.password === d.password) enterApp(a);
    else
      by("vfAuthError").textContent =
        "Invalid login. Use your registered credentials or Demo Login.";
  };
  by("vfDemoLogin").onclick = () => {
    let a = read("vyaparflow_auth", null);
    if (!a) {
      a = {
        ownerName: "Demo Owner",
        mobile: "9999999999",
        username: "demo",
        password: "demo123",
        businessName: "Demo Business",
      };
      write("vyaparflow_auth", a);
    }
    enterApp(a);
  };
  const company = by("sidebar")?.querySelector(".company");
  if (company) {
    company.style.cursor = "pointer";
    company.title = "Company menu";
    company.insertAdjacentHTML(
      "beforeend",
      '<button id="vfLogout" style="border:0;background:transparent;color:#fff;font-weight:700">Logout</button>',
    );
    by("vfLogout").onclick = (e) => {
      e.stopPropagation();
      DataService.remove("vyaparflow_session");
      gate.classList.add("show");
      setMode("signin");
    };
  }
  const session = read("vyaparflow_session", null);
  if (!session) gate.classList.add("show");
  else {
    gate.classList.remove("show");
    const a = read("vyaparflow_auth", null);
    if (a?.businessName && !read("vyaparflow_settings", {}).businessName) {
      const st = read("vyaparflow_settings", {});
      st.businessName = a.businessName;
      write("vyaparflow_settings", st);
      $(".business-name").textContent = a.businessName;
    }
  }
  // Hydrate business name even when the app is already authenticated.
  const settings = read("vyaparflow_settings", {});
  if (settings.businessName && $(".business-name"))
    $(".business-name").textContent = settings.businessName;
  document.addEventListener("DOMContentLoaded", () => window.vf6RefreshDashboard());
  setTimeout(() => window.vf6RefreshDashboard(), 150);
})();
