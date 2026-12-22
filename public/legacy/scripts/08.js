(() => {
  const $ = (s) => document.querySelector(s),
    money = (n) =>
      "₹ " +
      Number(n || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
  const read = (k, d) => DataService.get(k, d);
  const write = (k, v) => DataService.set(k, v);
  const safe = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  let cashState = read("vyaparflow_cashbook", { opening: 0, entries: [] });
  if (!Array.isArray(cashState.entries)) cashState.entries = [];
  let vf6Settings = read("vyaparflow_settings", {
    businessName: "",
    phone: "",
    email: "",
    address: "",
    gstin: "",
    state: "",
    salePrefix: "SI-",
    purchasePrefix: "PI-",
    terms: "",
    gstRate: 18,
    invoiceFooter: "",
    paper: "A4",
    thermalWidth: "80mm",
    showLogo: true,
  });
  let currentRoute = "";
  function saveCash() {
    write("vyaparflow_cashbook", cashState);
  }
  function workspace(route) {
    currentRoute = route;
    document.getElementById("dashboard").style.display = "none";
    document.getElementById("itemsWorkspace")?.classList.remove("active");
    document.getElementById("itemEditor")?.classList.remove("active");
    document.getElementById("batchWorkspace")?.classList.remove("active");
    document.getElementById("saleEntry")?.classList.remove("active");
    document.getElementById("purchaseEntry")?.classList.remove("active");
    document.querySelectorAll(".page-view").forEach((x) => x.classList.remove("active"));
    document.getElementById("vf6Workspace").classList.add("active");
    render(route);
    document
      .querySelectorAll("[data-vf-route]")
      .forEach((a) => (a.style.color = a.dataset.vfRoute === route ? "#fff" : ""));
  }
  function header(title, sub = "", actions = "") {
    return `<div class="vf6-head"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ""}</div><div class="vf6-actions">${actions}</div></div>`;
  }
  function card(title, value, sub = "") {
    return `<div class="vf6-card vf6-kpi"><span>${title}</span><strong>${value}</strong><small>${sub}</small></div>`;
  }
  function table(head, rows) {
    return `<div class="vf6-table-wrap"><table class="vf6-table"><thead><tr>${head.map((x) => `<th>${x}</th>`).join("")}</tr></thead><tbody>${rows.length ? rows.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join("")}</tr>`).join("") : `<tr><td colspan="${head.length}" class="vf6-empty">No records to display.</td></tr>`}</tbody></table></div>`;
  }
  function render(route) {
    const el = $("#vf6Workspace");
    if (route === "cash-accounts") return renderCash();
    if (route === "transactions") return renderTransactions();
    if (route === "cloud-backup") return renderBackup();
    if (route === "share-data") return renderShare();
    if (route === "import-data" || route === "export-data") return renderImportExport(route);
    if (route === "barcode-utility") return renderBarcode();
    if (route === "settings") return renderSettings();
    if (route === "plans") return renderPlans();
    if (route === "network") return renderNetwork();
  }
  const firmCash = () => cashState.entries.filter((x) => window.vfInActiveFirm(x));
  function cashTotals() {
    const FE = firmCash(),
      inc = FE.filter((x) => x.direction === "in").reduce((s, x) => s + Number(x.amount), 0),
      out = FE.filter((x) => x.direction === "out").reduce((s, x) => s + Number(x.amount), 0);
    return { inc, out, close: vfCashOpening(cashState) + inc - out };
  }
  function renderCash() {
    const t = cashTotals(),
      rows = firmCash()
        .slice()
        .reverse()
        .map((x) => [
          safe(x.date),
          safe(x.type),
          safe(x.note || "—"),
          x.direction === "in" ? money(x.amount) : "—",
          x.direction === "out" ? money(x.amount) : "—",
          money(x.amount),
        ]);
    $("#vf6Workspace").innerHTML =
      header(
        "Cashbook / Cash Accounts",
        "Manage opening cash, cash receipts, cash payments and adjustments.",
        `<button class="vf6-btn" onclick="vf6EditOpening()">Edit Opening Balance</button><button class="vf6-btn primary" onclick="vf6AdjustCash()">＋ Adjust Cash</button>`,
      ) +
      `<div class="vf6-grid">${card("Cash-In", money(t.inc), "Total cash received")}${card("Cash-Out", money(t.out), "Total cash paid")}${card("Expected Closing Cash", money(t.close), "Opening + Cash-In − Cash-Out")}</div><div class="vf6-card"><div class="vf6-toolbar"><b>Cash Ledger</b><span style="margin-left:auto;color:#7b8c84">Opening balance: ${money(vfCashOpening(cashState))}</span></div></div>${table(["DATE", "TYPE", "DESCRIPTION", "CASH IN", "CASH OUT", "AMOUNT"], rows)}`;
  }
  window.vf6EditOpening = () =>
    vf6Modal(
      `<h2>Edit Opening Cash Balance</h2><label class="vf6-label">Opening balance (₹)</label><input class="vf6-input" id="vf6Opening" type="number" step=".01" value="${vfCashOpening(cashState)}"><div class="vf6-modal-foot"><button class="vf6-btn" onclick="vf6CloseModal()">Cancel</button><button class="vf6-btn primary" onclick="vfSetCashOpening(cashState,Number(document.getElementById('vf6Opening').value||0));saveCash();vf6CloseModal();render('cash-accounts')">Save</button></div>`,
    );
  window.vf6AdjustCash = () =>
    vf6Modal(
      `<h2>Adjust Cash</h2><div class="vf6-form-grid"><div class="vf6-field"><label class="vf6-label">Adjustment Type</label><select class="vf6-select" id="vf6Direction"><option value="in">Cash-In</option><option value="out">Cash-Out</option></select></div><div class="vf6-field"><label class="vf6-label">Amount (₹)</label><input class="vf6-input" id="vf6Amount" type="number" min=".01" step=".01"></div><div class="vf6-field"><label class="vf6-label">Date</label><input class="vf6-input" id="vf6Date" type="date" value="${new Date().toISOString().slice(0, 10)}"></div><div class="vf6-field"><label class="vf6-label">Reason</label><input class="vf6-input" id="vf6Note" placeholder="Cash adjustment reason"></div></div><div class="vf6-modal-foot"><button class="vf6-btn" onclick="vf6CloseModal()">Cancel</button><button class="vf6-btn primary" onclick="vf6SaveAdjustment()">Save Adjustment</button></div>`,
    );
  window.vf6SaveAdjustment = () => {
    const amount = Number($("#vf6Amount").value);
    if (!(amount > 0)) return showToast("Enter a valid amount");
    cashState.entries.push({
      id: Date.now(),
      date: $("#vf6Date").value,
      direction: $("#vf6Direction").value,
      amount,
      type: "Adjustment",
      note: $("#vf6Note").value,
      firmId: vfActiveFirmId(),
    });
    saveCash();
    vf6CloseModal();
    render("cash-accounts");
    showToast("Cash adjustment saved");
  };
  function allPaymentRows() {
    const src = read("vyaparflow_transactions", {}),
      rows = [];
    Object.entries(src || {}).forEach(([key, list]) =>
      (Array.isArray(list) ? list : [])
        .filter((r) => window.vfInActiveFirm(r))
        .forEach((r) =>
          rows.push({
            date: r.date || "",
            ref: r.cells?.[1] || r.ref || "",
            party: r.party || "",
            type: key,
            amount: Number(r.amount || 0),
            mode: r.cells?.[3] || "Cash",
            status: r.status || "",
          }),
        ),
    );
    firmCash().forEach((r) =>
      rows.push({
        date: r.date,
        ref: "CASH-" + r.id,
        party: r.note || "Cash adjustment",
        type: r.direction === "in" ? "Cash-In" : "Cash-Out",
        amount: Number(r.amount),
        mode: "Cash",
        status: "Recorded",
      }),
    );
    return rows;
  }
  function renderTransactions() {
    const rows = allPaymentRows();
    $("#vf6Workspace").innerHTML =
      header(
        "Payment-mode Transactions",
        "Unified payment ledger. No bank account or bank statement data is included.",
      ) +
      `<div class="vf6-card vf6-toolbar"><label>From <input class="vf6-input" id="vf6From" type="date"></label><label>To <input class="vf6-input" id="vf6To" type="date"></label><label>Mode <select class="vf6-select" id="vf6Mode"><option value="">All modes</option><option>Cash</option><option>UPI</option><option>Card</option></select></label><button class="vf6-btn primary" onclick="vf6ExportPayments()">Export CSV</button></div><div id="vf6PaymentTable"></div>`;
    const apply = () => {
      const f = $("#vf6From").value,
        t = $("#vf6To").value,
        m = $("#vf6Mode").value;
      const a = rows.filter(
        (r) => (!f || r.date >= f) && (!t || r.date <= t) && (!m || r.mode === m),
      );
      $("#vf6PaymentTable").innerHTML = table(
        ["DATE", "REFERENCE", "NAME / DESCRIPTION", "TRANSACTION", "MODE", "AMOUNT", "STATUS"],
        a.map((r) => [
          safe(r.date),
          safe(r.ref),
          safe(r.party),
          safe(r.type),
          safe(r.mode),
          money(r.amount),
          safe(r.status),
        ]),
      );
      window.vf6FilteredPayments = a;
    };
    ["vf6From", "vf6To", "vf6Mode"].forEach((id) => $("#" + id).addEventListener("change", apply));
    apply();
  }
  window.vf6ExportPayments = () =>
    downloadCsv(
      "payment-mode-transactions.csv",
      ["Date", "Reference", "Name", "Transaction", "Mode", "Amount", "Status"],
      (window.vf6FilteredPayments || allPaymentRows()).map((r) => [
        r.date,
        r.ref,
        r.party,
        r.type,
        r.mode,
        r.amount,
        r.status,
      ]),
    );
  function backupObject() {
    return {
      app: "VyaparFlow",
      version: 1,
      createdAt: new Date().toISOString(),
      vyaparflow_parties: read("vyaparflow_parties", []),
      vyaparflow_items: read("vyaparflow_items", []),
      vyaparflow_transactions: read("vyaparflow_transactions", {}),
      settings: read("vyaparflow_settings", vf6Settings),
      cashbook: read("vyaparflow_cashbook", cashState),
      itemCategories: read("vyaparflow_item_categories", []),
      stockAdjustments: read("vyaparflow_stock_adjustments", []),
      firms: read("vyaparflow_firms", []),
      activeFirm: read("vyaparflow_active_firm", null),
    };
  }
  function renderBackup() {
    const hist = read("vyaparflow_backup_history", []);
    $("#vf6Workspace").innerHTML =
      header(
        "Backup & Restore",
        "Create a complete local JSON backup or restore a validated backup file.",
        `<button class="vf6-btn primary" onclick="vf6DownloadBackup()">Download Full JSON Backup</button>`,
      ) +
      `<div class="vf6-card"><h3>Restore from backup</h3><div class="vf6-drop" id="vf6Drop" onclick="$('#vf6File').click()">Drop an Agariss Bill Desk JSON backup here or click to browse<input id="vf6File" type="file" accept=".json,application/json" hidden></div><div id="vf6RestorePreview"></div></div><div class="vf6-card"><h3>Local auto-snapshot history</h3><p style="color:#7b8c84">Snapshots are stored in this browser on this device.</p>${table(
        ["DATE", "BACKUP CONTENT", "ACTION"],
        hist.map((h, i) => [
          safe(h.date),
          safe(h.summary),
          `<button class="vf6-btn" onclick="vf6RestoreSnapshot(${i})">Restore</button>`,
        ]),
      )}</div>`;
    const file = $("#vf6File"),
      drop = $("#vf6Drop");
    file.addEventListener("change", () => previewBackup(file.files[0]));
    drop.addEventListener("dragover", (e) => {
      e.preventDefault();
      drop.style.background = "#ddf3e9";
    });
    drop.addEventListener("drop", (e) => {
      e.preventDefault();
      previewBackup(e.dataTransfer.files[0]);
    });
  }
  window.vf6DownloadBackup = () => {
    const obj = backupObject(),
      hist = read("vyaparflow_backup_history", []);
    hist.unshift({
      date: new Date().toLocaleString(),
      summary: `${obj.vyaparflow_parties.length} parties · ${obj.vyaparflow_items.length} items · ${Object.values(obj.vyaparflow_transactions).reduce((s, a) => s + (Array.isArray(a) ? a.length : 0), 0)} transaction groups`,
      data: obj,
    });
    write("vyaparflow_backup_history", hist.slice(0, 10));
    downloadFile(
      "agariss-bill-desk-backup-" + new Date().toISOString().slice(0, 10) + ".json",
      JSON.stringify(obj, null, 2),
      "application/json",
    );
    showToast("Full backup downloaded");
    renderBackup();
  };
  function previewBackup(file) {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) return showToast("Backup exceeds 25 MB limit");
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const d = JSON.parse(reader.result);
        if (
          !d ||
          !Array.isArray(d.vyaparflow_parties) ||
          !Array.isArray(d.vyaparflow_items) ||
          typeof d.vyaparflow_transactions !== "object"
        )
          throw Error("Missing required backup sections");
        window.vf6PendingRestore = d;
        $("#vf6RestorePreview").innerHTML =
          `<div class="vf6-card" style="margin-top:12px;background:#f7fcf9"><b>Backup validated</b><p>${d.vyaparflow_parties.length} parties · ${d.vyaparflow_items.length} items · ${Object.keys(d.vyaparflow_transactions).length} transaction groups</p><button class="vf6-btn primary" onclick="vf6ApplyRestore()">Restore this backup</button></div>`;
      } catch (e) {
        $("#vf6RestorePreview").textContent = "Invalid backup: " + e.message;
      }
    };
    reader.readAsText(file);
  }
  window.vf6ApplyRestore = () => {
    const d = window.vf6PendingRestore;
    if (!d) return;
    ["vyaparflow_parties", "vyaparflow_items", "vyaparflow_transactions"].forEach((k) =>
      write(k, d[k]),
    );
    if (d.settings) write("vyaparflow_settings", d.settings);
    if (d.cashbook) write("vyaparflow_cashbook", d.cashbook);
    if (d.itemCategories) write("vyaparflow_item_categories", d.itemCategories);
    if (d.stockAdjustments) write("vyaparflow_stock_adjustments", d.stockAdjustments);
    if (Array.isArray(d.firms) && d.firms.length) {
      write("vyaparflow_firms", d.firms);
      if (d.activeFirm) write("vyaparflow_active_firm", d.activeFirm);
    }
    showToast("Backup restored. Reloading data…");
    setTimeout(() => location.reload(), 500);
  };
  window.vf6RestoreSnapshot = (i) => {
    const h = read("vyaparflow_backup_history", [])[i];
    if (!h?.data) return;
    window.vf6PendingRestore = h.data;
    vf6ApplyRestore();
  };
  function renderShare() {
    $("#vf6Workspace").innerHTML =
      header(
        "Share Data",
        "Prepare a portable data package to share with another Agariss Bill Desk workspace.",
      ) +
      `<div class="vf6-card"><h3>Share your business data</h3><p>Export a complete JSON package. Only share it with trusted recipients because it may contain customer and transaction information.</p><button class="vf6-btn primary" onclick="vf6DownloadBackup()">Create Share Package</button></div><div class="vf6-card"><h3>Shared data history</h3><p style="color:#7b8c84">Share packages are created locally; secure cloud sharing is not connected in this standalone file.</p></div>`;
  }
  function downloadFile(name, data, type) {
    const a = document.createElement("a"),
      u = URL.createObjectURL(new Blob([data], { type }));
    a.href = u;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
  }
  function downloadCsv(name, heads, rows) {
    const csv = [heads, ...rows]
      .map((r) => r.map((v) => '"' + String(v ?? "").replaceAll('"', '""') + '"').join(","))
      .join("\r\n");
    downloadFile(name, "\ufeff" + csv, "text/csv;charset=utf-8");
  }
  function renderImportExport(route) {
    $("#vf6Workspace").innerHTML =
      header(
        route === "import-data" ? "Import Data" : "Export Data",
        "CSV tools for Parties, Items and Transactions.",
      ) +
      `<div class="vf6-grid">${["Parties", "Items", "Transactions"].map((x) => `<div class="vf6-card"><h3>${x}</h3><p style="color:#7b8c84">Download a CSV file containing your current ${x.toLowerCase()}.</p><button class="vf6-btn mint" onclick="vf6ExportDataset('${x.toLowerCase()}')">Export ${x} CSV</button></div>`).join("")}</div><div class="vf6-card"><h3>Bulk CSV Import</h3><div class="vf6-toolbar"><select class="vf6-select" id="vf6ImportType"><option value="items">Items</option><option value="parties">Parties</option></select><button class="vf6-btn" onclick="vf6Template()">Download CSV Template</button><input class="vf6-input" type="file" id="vf6CsvFile" accept=".csv,text/csv"><button class="vf6-btn primary" onclick="vf6ImportCsv()">Preview &amp; Import</button></div><div id="vf6ImportPreview" style="margin-top:12px"></div></div>`;
  }
  window.vf6ExportDataset = (k) => {
    if (k === "parties") {
      const a = read("vyaparflow_parties", []);
      downloadCsv(
        "parties.csv",
        ["Name", "Phone", "Email", "GSTIN", "State", "Address", "Balance"],
        a.map((x) => [x.name, x.phone, x.email, x.gstin, x.state, x.address, x.balance]),
      );
    } else if (k === "items") {
      const a = read("vyaparflow_items", []);
      downloadCsv(
        "items.csv",
        [
          "Name",
          "Code",
          "Barcode",
          "HSN",
          "Category",
          "Unit",
          "SalePrice",
          "PurchasePrice",
          "Tax",
          "Stock",
          "MinStock",
        ],
        a.map((x) => [
          x.name,
          x.code,
          x.barcode,
          x.hsn,
          x.category,
          x.baseUnit,
          x.salePrice,
          x.purchasePrice,
          x.tax,
          x.stock,
          x.minStock,
        ]),
      );
    } else {
      const a = allPaymentRows();
      downloadCsv(
        "transactions.csv",
        ["Date", "Reference", "Party", "Type", "Mode", "Amount", "Status"],
        a.map((x) => [x.date, x.ref, x.party, x.type, x.mode, x.amount, x.status]),
      );
    }
  };
  window.vf6Template = () => {
    const k = $("#vf6ImportType").value;
    downloadCsv(
      k + "-template.csv",
      k === "items"
        ? [
            "Name",
            "Code",
            "Barcode",
            "HSN",
            "Category",
            "Unit",
            "SalePrice",
            "PurchasePrice",
            "Tax",
            "Stock",
            "MinStock",
          ]
        : ["Name", "Phone", "Email", "GSTIN", "State", "Address", "Balance"],
      [],
    );
  };
  function parseCsv(text) {
    const rows = [];
    let row = [],
      v = "",
      q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i],
        n = text[i + 1];
      if (c === '"' && q && n === '"') {
        v += '"';
        i++;
      } else if (c === '"') q = !q;
      else if (c === "," && !q) {
        row.push(v);
        v = "";
      } else if ((c === "\n" || c === "\r") && !q) {
        if (c === "\r" && n === "\n") i++;
        row.push(v);
        if (row.some((x) => x !== "")) rows.push(row);
        row = [];
        v = "";
      } else v += c;
    }
    row.push(v);
    if (row.some((x) => x !== "")) rows.push(row);
    return rows;
  }
  window.vf6ImportCsv = () => {
    const f = $("#vf6CsvFile").files[0],
      kind = $("#vf6ImportType").value;
    if (!f) return showToast("Choose a CSV file");
    const r = new FileReader();
    r.onload = () => {
      const rows = parseCsv(r.result);
      if (rows.length < 2) return showToast("CSV has no data rows");
      const heads = rows.shift().map((x) => x.trim().toLowerCase()),
        records = rows.map((row) => Object.fromEntries(heads.map((h, i) => [h, row[i] ?? ""])));
      window.vf6PendingCsv = { kind, records };
      $("#vf6ImportPreview").innerHTML =
        `<b>${records.length} rows ready to import</b><p>Columns: ${heads.join(", ")}</p><button class="vf6-btn primary" onclick="vf6CommitCsv()">Confirm Import</button>`;
    };
    r.readAsText(f);
  };
  window.vf6CommitCsv = () => {
    const p = window.vf6PendingCsv;
    if (!p) return;
    const get = (r, k) => r[k.toLowerCase()] || "";
    if (p.kind === "items") {
      const a = read("vyaparflow_items", []);
      p.records.forEach((r) =>
        a.push({
          id: Date.now() + Math.random(),
          name: get(r, "name"),
          code: get(r, "code"),
          barcode: get(r, "barcode"),
          hsn: get(r, "hsn"),
          category: get(r, "category") || "General",
          baseUnit: get(r, "unit") || "Pcs",
          salePrice: Number(get(r, "saleprice") || 0),
          purchasePrice: Number(get(r, "purchaseprice") || 0),
          tax: Number(get(r, "tax") || 0),
          stock: Number(get(r, "stock") || 0),
          minStock: Number(get(r, "minstock") || 0),
          type: "Product",
        }),
      );
      write("vyaparflow_items", a);
    } else {
      const a = read("vyaparflow_parties", []);
      p.records.forEach((r) =>
        a.push({
          id: Date.now() + Math.random(),
          name: get(r, "name"),
          phone: get(r, "phone"),
          email: get(r, "email"),
          gstin: get(r, "gstin"),
          state: get(r, "state"),
          address: get(r, "address"),
          balance: Number(get(r, "balance") || 0),
          transactions: [],
        }),
      );
      write("vyaparflow_parties", a);
    }
    showToast(`${p.records.length} ${p.kind} imported`);
    $("#vf6ImportPreview").textContent =
      "Import complete. Refresh the relevant module to see the new records.";
  };
  function renderBarcode() {
    const items = read("vyaparflow_items", []);
    $("#vf6Workspace").innerHTML =
      header("Barcode Utility", "Create printable item barcode labels.") +
      `<div class="vf6-card vf6-toolbar"><label>Label size <select class="vf6-select" id="vf6LabelSize"><option>A4 3-col</option><option>50x25mm</option><option>38x25mm</option></select></label><input class="vf6-input" id="vf6BarcodeSearch" placeholder="Search item" oninput="vf6FilterBarcode()"><button class="vf6-btn primary" onclick="vf6GenerateBarcodes()">Generate Labels</button><button class="vf6-btn" onclick="vf6PrintBarcodes()">Print</button></div><div class="vf6-card"><div id="vf6BarcodeItems">${items.map((i) => `<label style="display:flex;gap:9px;padding:8px;border-bottom:1px solid #edf2ef"><input type="checkbox" class="vf6-barcode-check" value="${safe(i.id)}"><span style="flex:1">${safe(i.name)} <small style="color:#819188">(${safe(i.code || i.barcode || "No code")})</small></span><input class="vf6-input vf6-copies" type="number" min="1" max="200" value="1" style="width:72px" aria-label="Copies"></label>`).join("") || '<div class="vf6-empty">Add items to your catalogue before creating barcode labels.</div>'}</div></div><div id="vf6PrintArea" class="vf6-card"><div id="vf6BarcodeOutput" class="vf6-barcode-sheet"></div></div>`;
  }
  window.vf6FilterBarcode = () => {
    const q = $("#vf6BarcodeSearch").value.toLowerCase();
    document
      .querySelectorAll("#vf6BarcodeItems label")
      .forEach(
        (l) => (l.style.display = l.textContent.toLowerCase().includes(q) ? "flex" : "none"),
      );
  };
  function code128B(text) {
    const patterns = [
      "212222",
      "222122",
      "222221",
      "121223",
      "121322",
      "131222",
      "122213",
      "122312",
      "132212",
      "221213",
      "221312",
      "231212",
      "112232",
      "122132",
      "122231",
      "113222",
      "123122",
      "123221",
      "223211",
      "221132",
      "221231",
      "213212",
      "223112",
      "312131",
      "311222",
      "321122",
      "321221",
      "312212",
      "322112",
      "322211",
      "212123",
      "212321",
      "232121",
      "111323",
      "131123",
      "131321",
      "112313",
      "132113",
      "132311",
      "211313",
      "231113",
      "231311",
      "112133",
      "112331",
      "132131",
      "113123",
      "113321",
      "133121",
      "313121",
      "211331",
      "231131",
      "213113",
      "213311",
      "213131",
      "311123",
      "311321",
      "331121",
      "312113",
      "312311",
      "332111",
      "314111",
      "221411",
      "431111",
      "111224",
      "111422",
      "121124",
      "121421",
      "141122",
      "141221",
      "112214",
      "112412",
      "122114",
      "122411",
      "142112",
      "142211",
      "241211",
      "221114",
      "413111",
      "241112",
      "134111",
      "111242",
      "121142",
      "121241",
      "114212",
      "124112",
      "124211",
      "411212",
      "421112",
      "421211",
      "212141",
      "214121",
      "412121",
      "111143",
      "111341",
      "131141",
      "114113",
      "114311",
      "411113",
      "411311",
      "113141",
      "114131",
      "311141",
      "411131",
      "211412",
      "211214",
      "211232",
      "2331112",
    ];
    let codes = [104, ...[...text].map((c) => Math.max(0, Math.min(95, c.charCodeAt(0) - 32)))];
    let sum = 104;
    codes.slice(1).forEach((c, i) => (sum += c * (i + 1)));
    codes.push(sum % 103, 106);
    let x = 0,
      rects = "";
    codes.forEach((code) => {
      let pat = patterns[code],
        black = true;
      for (const n of pat) {
        const w = Number(n) * 2;
        if (black) rects += `<rect x="${x}" y="0" width="${w}" height="42" fill="#14211f"/>`;
        x += w;
        black = !black;
      }
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${x} 42" role="img">${rects}</svg>`;
  }
  window.vf6GenerateBarcodes = () => {
    const items = read("vyaparflow_items", []),
      selected = [...document.querySelectorAll(".vf6-barcode-check:checked")],
      out = [];
    selected.forEach((ch) => {
      const it = items.find((x) => String(x.id) === ch.value);
      if (!it) return;
      const copies = Math.max(
          1,
          Math.min(200, Number(ch.parentElement.querySelector(".vf6-copies").value) || 1),
        ),
        code = String(it.barcode || it.code || it.id);
      for (let n = 0; n < copies; n++)
        out.push(
          `<div class="vf6-tag">${code128B(safe(code))}<strong>${safe(it.name)}</strong><small>${safe(code)} · ${money(it.salePrice)}</small></div>`,
        );
    });
    $("#vf6BarcodeOutput").innerHTML =
      out.join("") || '<div class="vf6-empty">Select at least one item.</div>';
    const size = $("#vf6LabelSize").value;
    $("#vf6PrintArea").dataset.size = size;
    $("#vf6PrintArea").style.setProperty("--tag-size", size);
    showToast(out.length + " barcode labels generated");
  };
  window.vf6PrintBarcodes = () => {
    document.body.classList.add("vf6-printing");
    window.print();
    setTimeout(() => document.body.classList.remove("vf6-printing"), 500);
  };
  function renderSettings() {
    const s = vf6Settings;
    $("#vf6Workspace").innerHTML =
      header(
        "Settings",
        "Business profile, invoice preferences, taxes and print configuration.",
        `<button class="vf6-btn primary" onclick="vf6SaveSettings()">Save Settings</button>`,
      ) +
      `<div class="vf6-card"><div class="vf6-tabs">${[
        ["general", "General & Business Profile"],
        ["invoice", "Transaction & Invoice Prefix/Terms"],
        ["tax", "Taxes & GST"],
        ["print", "Print & Thermal Settings"],
      ]
        .map(
          (x, i) =>
            `<button class="${i === 0 ? "active" : ""}" onclick="vf6SettingsTab('${x[0]}',this)">${x[1]}</button>`,
        )
        .join("")}</div><div id="vf6SettingsPanel" style="padding-top:18px"></div></div>`;
    vf6SettingsTab("general", $(".vf6-tabs button"));
  }
  window.vf6SettingsTab = (tab, btn) => {
    document.querySelectorAll(".vf6-tabs button").forEach((x) => x.classList.remove("active"));
    btn?.classList.add("active");
    const s = vf6Settings,
      p = $("#vf6SettingsPanel");
    const field = (label, id, val, type = "text") =>
      `<div class="vf6-field"><label class="vf6-label">${label}</label><input class="vf6-input" id="${id}" type="${type}" value="${safe(val)}"></div>`;
    if (tab === "general")
      p.innerHTML = `<div class="vf6-form-grid">${field("Business Name", "sBusiness", s.businessName)}${field("Phone", "sPhone", s.phone)}${field("Email", "sEmail", s.email, "email")}${field("GSTIN", "sGstin", s.gstin)}<div class="vf6-field"><label class="vf6-label">Business State</label><select class="vf6-select" id="sState">${vfStateOptions(s.state)}</select></div><p style="grid-column:1/-1;margin:-4px 0 0;font-size:12px;color:#718279">Editing firm: <b>${safe(vfActiveFirmName())}</b>. Sales to a party in the same state are taxed as CGST + SGST; sales to a party in a different state are taxed as IGST.</p><div class="vf6-field" style="grid-column:1/-1"><label class="vf6-label">Business Address</label><textarea class="vf6-input" id="sAddress">${safe(s.address)}</textarea></div></div>`;
    if (tab === "invoice")
      p.innerHTML = `<div class="vf6-form-grid">${field("Sale Invoice Prefix", "sSalePrefix", s.salePrefix)}${field("Purchase Bill Prefix", "sPurchasePrefix", s.purchasePrefix)}<div class="vf6-field" style="grid-column:1/-1"><label class="vf6-label">Default Terms & Conditions</label><textarea class="vf6-input" id="sTerms">${safe(s.terms)}</textarea></div></div>`;
    if (tab === "tax")
      p.innerHTML = `<div class="vf6-form-grid">${field("Default GST Rate (%)", "sGstRate", s.gstRate, "number")}${field("Invoice Footer Note", "sFooter", s.invoiceFooter)}</div>`;
    if (tab === "print")
      p.innerHTML = `<div class="vf6-form-grid"><div class="vf6-field"><label class="vf6-label">Paper Size</label><select class="vf6-select" id="sPaper"><option>A4</option><option ${s.paper === "A5" ? "selected" : ""}>A5</option><option>Thermal</option></select></div><div class="vf6-field"><label class="vf6-label">Thermal Width</label><select class="vf6-select" id="sThermal"><option>58mm</option><option ${s.thermalWidth === "80mm" ? "selected" : ""}>80mm</option></select></div><label><input id="sLogo" type="checkbox" ${s.showLogo ? "checked" : ""}> Show business logo on print</label></div>`;
  };
  window.vf6SaveSettings = () => {
    const val = (id, old) => $("#" + id)?.value ?? old;
    vf6Settings = {
      ...vf6Settings,
      businessName: val("sBusiness", vf6Settings.businessName),
      phone: val("sPhone", vf6Settings.phone),
      email: val("sEmail", vf6Settings.email),
      gstin: val("sGstin", vf6Settings.gstin),
      state: val("sState", vf6Settings.state),
      address: val("sAddress", vf6Settings.address),
      salePrefix: val("sSalePrefix", vf6Settings.salePrefix),
      purchasePrefix: val("sPurchasePrefix", vf6Settings.purchasePrefix),
      terms: val("sTerms", vf6Settings.terms),
      gstRate: Number(val("sGstRate", vf6Settings.gstRate)),
      invoiceFooter: val("sFooter", vf6Settings.invoiceFooter),
      paper: val("sPaper", vf6Settings.paper),
      thermalWidth: val("sThermal", vf6Settings.thermalWidth),
      showLogo: $("#sLogo")?.checked ?? vf6Settings.showLogo,
    };
    write("vyaparflow_settings", vf6Settings);
    window.vfFirmSyncActiveFromSettings?.(vf6Settings);
    const name = $(".business-name");
    if (name) name.textContent = vf6Settings.businessName || "Enter Business Name";
    showToast("Settings saved");
  };
  function renderPlans() {
    $("#vf6Workspace").innerHTML =
      header("Plans & Pricing", "Choose a plan as your business grows.") +
      `<div class="vf6-price-grid"><div class="vf6-plan current"><span class="vf6-badge">CURRENT PLAN</span><h3>Starter</h3><div class="price">Free</div><p>For getting started</p><ul><li>Core billing</li><li>Parties and items</li><li>Basic reports</li><li>Local data storage</li></ul><button class="vf6-btn mint" disabled>Current Plan</button></div><div class="vf6-plan"><h3>Growth</h3><div class="price">₹999 <small>/month</small></div><p>For growing teams</p><ul><li>Advanced inventory</li><li>Expanded reports</li><li>Team workflows</li><li>Priority support</li></ul><button class="vf6-btn primary" onclick="showToast('Plan enquiry noted')">Choose Growth</button></div><div class="vf6-plan"><h3>Business</h3><div class="price">₹1,999 <small>/month</small></div><p>For multi-location operations</p><ul><li>Multi-user access</li><li>Advanced controls</li><li>Business insights</li><li>Assisted onboarding</li></ul><button class="vf6-btn primary" onclick="showToast('Plan enquiry noted')">Choose Business</button></div></div><p style="color:#829188">Illustrative pricing for UI demonstration; subscription checkout is not connected.</p>`;
  }
  function renderNetwork() {
    $("#vf6Workspace").innerHTML =
      header("Vyapar Network", "Connected business partners and shared invoice workspace.") +
      `<div class="vf6-split"><div class="vf6-card"><h3>Connected Partners</h3><div class="vf6-toolbar"><input class="vf6-input" id="vf6PartnerName" placeholder="Partner business name"><button class="vf6-btn primary" onclick="vf6AddPartner()">＋ Add</button></div><div id="vf6Partners" style="margin-top:12px"></div></div><div class="vf6-card"><h3>Shared Invoices</h3><p style="color:#7b8c84">Invoices shared with connected partners appear here.</p><div id="vf6SharedInvoices"></div><button class="vf6-btn mint" onclick="vf6ShareInvoice()">＋ Add Shared Invoice Reference</button></div></div>`;
    const a = read("vyaparflow_network_partners", []),
      b = read("vyaparflow_shared_invoices", []);
    $("#vf6Partners").innerHTML =
      a
        .map(
          (x, i) =>
            `<div style="padding:10px;border-bottom:1px solid #edf2ef">${safe(x.name)} <button class="vf6-btn" style="float:right" onclick="vf6RemovePartner(${i})">Remove</button></div>`,
        )
        .join("") || '<p class="vf6-empty">No partners connected yet.</p>';
    $("#vf6SharedInvoices").innerHTML = table(
      ["INVOICE REF", "PARTNER", "DATE", "STATUS"],
      b.map((x) => [safe(x.ref), safe(x.partner), safe(x.date), safe(x.status)]),
    );
  }
  window.vf6AddPartner = () => {
    const n = $("#vf6PartnerName").value.trim();
    if (!n) return;
    const a = read("vyaparflow_network_partners", []);
    a.push({ id: Date.now(), name: n });
    write("vyaparflow_network_partners", a);
    renderNetwork();
  };
  window.vf6RemovePartner = (i) => {
    const a = read("vyaparflow_network_partners", []);
    a.splice(i, 1);
    write("vyaparflow_network_partners", a);
    renderNetwork();
  };
  window.vf6ShareInvoice = () => {
    const ref = prompt("Invoice reference number");
    if (!ref) return;
    const partner = prompt("Partner business name") || "Partner";
    const a = read("vyaparflow_shared_invoices", []);
    a.push({
      ref,
      partner,
      date: new Date().toISOString().slice(0, 10),
      status: "Shared reference",
    });
    write("vyaparflow_shared_invoices", a);
    renderNetwork();
  };
  function vf6Modal(content) {
    $("#vf6ModalContent").innerHTML = content;
    $("#vf6Modal").classList.add("show");
  }
  window.vf6Modal = vf6Modal;
  window.vf6CloseModal = () => $("#vf6Modal").classList.remove("show");
  // Called by the firm switcher so Settings always edits the active firm's profile.
  window.vf6ApplyFirmProfile = (f) => {
    if (!f) return;
    vf6Settings = {
      ...vf6Settings,
      businessName: f.name || "",
      phone: f.phone || "",
      email: f.email || "",
      address: f.address || "",
      gstin: f.gstin || "",
      state: f.state || "",
    };
    write("vyaparflow_settings", vf6Settings);
    const el = $(".business-name");
    if (el) el.textContent = vf6Settings.businessName || "Enter Business Name";
  };
  window.vf6Route = workspace;
  function vf6Init() {
    document.addEventListener(
      "click",
      (e) => {
        const a = e.target.closest("a");
        if (
          a &&
          !a.hasAttribute("data-vf-route") &&
          (a.hasAttribute("data-page") ||
            a.hasAttribute("data-item-page") ||
            a.hasAttribute("data-report"))
        ) {
          document.getElementById("vf6Workspace").classList.remove("active");
        }
      },
      true,
    );
    document.querySelectorAll("[data-vf-route]").forEach((a) =>
      a.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        workspace(a.dataset.vfRoute);
      }),
    );
    document.querySelectorAll("[data-vf-route].nav-item").forEach((a) =>
      a.addEventListener("click", (e) => {
        e.preventDefault();
        workspace(a.dataset.vfRoute);
      }),
    );
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", vf6Init);
  else vf6Init();
})();
