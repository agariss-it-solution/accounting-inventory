/* Agariss Bill Desk Reports v2 — paste just before </body> (after every other <script>).
   Replaces renderCurrentReport() and the date-range logic for ALL report sub-modules.
   Reads vyaparflow_transactions / _parties / _items / _cashbook through DataService.
   GSTR 1 / GSTR 2 / GSTR 3 B are still produced by the existing GST module (search is applied on top). */
(function () {
  "use strict";
  if (window.__vfReportsV2) return;
  window.__vfReportsV2 = true;

  const $ = (id) => document.getElementById(id);
  const num = (v) => {
    if (typeof v === "number") return isFinite(v) ? v : 0;
    const x = Number(String(v == null ? "" : v).replace(/[^0-9.\-]/g, ""));
    return isFinite(x) ? x : 0;
  };
  const esc = (s) =>
    String(s == null ? "" : s).replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  const fmt = (v) => {
    v = num(v);
    if (Math.abs(v) < 0.005) v = 0;
    return "₹ " + v.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };
  const ymd = (d) =>
    d.getFullYear() +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0");
  const prevRender = window.renderCurrentReport;
  let plMode = "vyapar",
    bsLayout = "horizontal",
    stmtParty = "";

  /* ---------- data access (localStorage via DataService, falls back to in-memory globals) ---------- */
  const ds = (k, d) => {
    try {
      return DataService.get(k, d);
    } catch (e) {
      return d;
    }
  };
  const readTx = () => {
    const t = ds("vyaparflow_transactions", null);
    return t && typeof t === "object" && !Array.isArray(t)
      ? t
      : typeof batchRows !== "undefined"
        ? batchRows
        : {};
  };
  const readParties = () => {
    const a = ds("vyaparflow_parties", null);
    return Array.isArray(a) && a.length
      ? a
      : typeof partyData !== "undefined" && Array.isArray(partyData)
        ? partyData
        : [];
  };
  const readItems = () => {
    const a = ds("vyaparflow_items", null);
    return Array.isArray(a) && a.length
      ? a
      : typeof itemData !== "undefined" && Array.isArray(itemData)
        ? itemData
        : [];
  };
  const readCash = () => {
    const c = ds("vyaparflow_cashbook", null);
    return c && typeof c === "object" ? c : { opening: 0, entries: [] };
  };

  /* ---------- filters: date range, firm, search ---------- */
  let C = { from: "", to: "", firm: "ALL FIRMS", q: "" };
  const readCtl = () => ({
    from: $("reportFrom") ? $("reportFrom").value : "",
    to: $("reportTo") ? $("reportTo").value : "",
    firm: $("reportFirm") ? $("reportFirm").value : "ALL FIRMS",
    q: String($("reportSearch") ? $("reportSearch").value : "")
      .trim()
      .toLowerCase(),
  });
  const inFirm = (r) =>
    C.firm === "ALL FIRMS" || typeof vfInActiveFirm !== "function" ? true : !!vfInActiveFirm(r);
  const inRange = (d) => {
    d = String(d || "").slice(0, 10);
    if (!d) return true;
    return (!C.from || d >= C.from) && (!C.to || d <= C.to);
  };
  const upTo = (d) => {
    d = String(d || "").slice(0, 10);
    if (!d) return true;
    return !C.to || d <= C.to;
  };
  const S = (list, fn) =>
    C.q ? list.filter((x) => fn(x).join(" ").toLowerCase().includes(C.q)) : list;

  /* ---------- document helpers ---------- */
  const dateOf = (r) => String((r && (r.date || (r.cells && r.cells[0]))) || "").slice(0, 10);
  const refOf = (r) => String((r.cells && r.cells[1]) || r.ref || "—");
  const live = (r) => String(r.status || "").toLowerCase() !== "cancelled";
  const amtIdx = (key) => {
    const cols =
      (typeof batchTypes !== "undefined" && batchTypes[key] && batchTypes[key].columns) || [];
    const i = cols.findIndex((c) => c === "TOTAL" || c === "AMOUNT");
    return i < 0 ? 4 : i;
  };
  const totalOf = (r, key) =>
    r.amount !== undefined && r.amount !== null && r.amount !== "" && isFinite(Number(r.amount))
      ? Number(r.amount)
      : num(r.cells && r.cells[amtIdx(key)]);
  const paidOf = (r, key) =>
    key === "sale-invoices" || key === "purchase-bills"
      ? r.cells && r.cells[5] !== undefined
        ? num(r.cells[5])
        : num(r.paid)
      : 0;
  const partyOf = (r, key) =>
    key === "expenses"
      ? String((r.cells && r.cells[3]) || r.party || "—")
      : String(r.party || (r.cells && r.cells[2]) || "—");
  const taxOf = (r) => num(r.gst && r.gst.totalTax);
  const typeTitle = (key) =>
    (typeof batchTypes !== "undefined" && batchTypes[key] && batchTypes[key].title) || key;
  /* mode: undefined = selected date range, 'upto' = everything up to the "To" date */
  const docs = (key, mode) => {
    const t = readTx();
    return (Array.isArray(t[key]) ? t[key] : []).filter(
      (r) =>
        r &&
        typeof r === "object" &&
        inFirm(r) &&
        (mode === "upto" ? upTo(dateOf(r)) : inRange(dateOf(r))),
    );
  };
  const sumKey = (k, mode) =>
    docs(k, mode)
      .filter(live)
      .reduce((s, r) => s + totalOf(r, k), 0);
  const sumTax = (k, mode) =>
    docs(k, mode)
      .filter(live)
      .reduce((s, r) => s + taxOf(r), 0);
  const byDateDesc = (a, b) => dateOf(b).localeCompare(dateOf(a));
  const itemMap = () => {
    const m = {};
    readItems().forEach((i) => {
      m[
        String(i.name || "")
          .trim()
          .toLowerCase()
      ] = i;
    });
    return m;
  };
  const itemOf = (m, l) =>
    m[
      String(l.name || "")
        .trim()
        .toLowerCase()
    ] || null;
  const costOf = (m, l) => num(l.qty) * num((itemOf(m, l) || {}).purchasePrice);
  const lineList = (key) => {
    const out = [];
    docs(key)
      .filter(live)
      .forEach((d) => {
        ((d.gst && d.gst.lines) || []).forEach((l) =>
          out.push({ d, l, party: d.party || "—", date: dateOf(d) }),
        );
      });
    return out;
  };
  const legacyCount = (key) =>
    docs(key).filter((d) => live(d) && !(d.gst && Array.isArray(d.gst.lines) && d.gst.lines.length))
      .length;
  function group(list, kf, add) {
    const m = new Map();
    list.forEach((x) => {
      const k = kf(x);
      if (!m.has(k)) m.set(k, { key: k });
      add(m.get(k), x);
    });
    return [...m.values()];
  }

  /* ---------- financial figures ---------- */
  function fin(mode) {
    const sale = sumKey("sale-invoices", mode),
      cn = sumKey("sale-returns", mode),
      pur = sumKey("purchase-bills", mode),
      dn = sumKey("purchase-returns", mode),
      exp = sumKey("expenses", mode);
    const taxOut = sumTax("sale-invoices", mode),
      taxIn = sumTax("purchase-bills", mode);
    return {
      sale,
      cn,
      pur,
      dn,
      exp,
      taxOut,
      taxIn,
      net: sale - cn - pur + dn - exp - taxOut + taxIn,
    };
  }
  function cashInfo(mode) {
    const c = readCash(),
      dt = (e) => String(e.date || "").slice(0, 10),
      sg = (e) => (e.direction === "in" ? 1 : -1) * num(e.amount);
    const ents = (Array.isArray(c.entries) ? c.entries : []).filter(
      (e) => e && typeof e === "object" && inFirm(e),
    );
    let opening = typeof vfCashOpening === "function" ? num(vfCashOpening(c)) : num(c.opening),
      list;
    if (mode === "upto") list = ents.filter((e) => upTo(dt(e)));
    else {
      ents.forEach((e) => {
        const d = dt(e);
        if (C.from && d && d < C.from) opening += sg(e);
      });
      list = ents.filter((e) => inRange(dt(e)));
    }
    list = list.slice().sort((a, b) => dt(a).localeCompare(dt(b)));
    const cin = list.filter((e) => e.direction === "in").reduce((s, e) => s + num(e.amount), 0),
      cout = list.filter((e) => e.direction !== "in").reduce((s, e) => s + num(e.amount), 0);
    return { opening, entries: list, cin, cout, closing: opening + cin - cout };
  }
  function recvPay() {
    if (C.firm === "ALL FIRMS" || typeof vfFirmPartyTotals !== "function") {
      let r = 0,
        p = 0;
      readParties().forEach((x) => {
        const b = num(x.balance);
        if (b > 0) r += b;
        else p += -b;
      });
      return { receivable: r, payable: p };
    }
    const t = vfFirmPartyTotals();
    return { receivable: num(t.receivable), payable: num(t.payable) };
  }
  const stockValue = () => readItems().reduce((s, i) => s + num(i.stock) * num(i.purchasePrice), 0);

  /* ---------- html builders ---------- */
  const cellH = (v) => (v && typeof v === "object" && "h" in v ? v.h : esc(v));
  function tbl(heads, rows, foot, empty) {
    if (!rows.length)
      return (
        '<div class="rc-empty">' +
        esc(empty || "No data available for the selected period.") +
        "</div>"
      );
    return (
      '<div style="overflow:auto"><table class="rc-table"><thead><tr>' +
      heads.map((h) => "<th>" + esc(h) + "</th>").join("") +
      "</tr></thead><tbody>" +
      rows
        .map(
          (r) =>
            "<tr>" +
            r
              .map(
                (v) =>
                  "<td" +
                  (String(v).indexOf("₹ -") === 0 ? ' class="negative"' : "") +
                  ">" +
                  cellH(v) +
                  "</td>",
              )
              .join("") +
            "</tr>",
        )
        .join("") +
      "</tbody>" +
      (foot
        ? "<tfoot><tr>" +
          foot.map((v) => "<td><b>" + cellH(v) + "</b></td>").join("") +
          "</tr></tfoot>"
        : "") +
      "</table></div>"
    );
  }
  const kpis = (a) =>
    '<div class="rc-kpis">' +
    a
      .map(
        (k) =>
          '<div class="rc-kpi"><span>' +
          esc(k[0]) +
          "</span><strong>" +
          (typeof k[1] === "number" ? fmt(k[1]) : esc(k[1])) +
          "</strong></div>",
      )
      .join("") +
    "</div>";
  const card = (title, body, right) =>
    '<div class="rc-card"><div class="rc-card-head"><strong>' +
    esc(title) +
    "</strong>" +
    (right ? '<span style="margin-left:auto;color:#71847a">' + right + "</span>" : "") +
    "</div>" +
    body +
    "</div>";
  const summ = (a) =>
    '<div class="rc-summary">' + a.map((x) => "<span>" + esc(x) + "</span>").join("") + "</div>";
  const note = (t) =>
    '<div class="rc-card" style="padding:11px 14px;color:#8a5a00;background:#fff8e6;border-color:#f1dfae">' +
    esc(t) +
    "</div>";
  const empty = (t, m) => card(t, '<div class="rc-empty">' + esc(m) + "</div>");
  const sumBy = (a, f) => a.reduce((s, x) => s + f(x), 0);
  const qty = (v) => String(Math.round(num(v) * 1000) / 1000);

  /* ---------- report builders ---------- */
  const R = {};

  function docReport(key, title, partyHead, paidHead) {
    const all = docs(key).sort(byDateDesc);
    const list = S(all, (d) => [dateOf(d), refOf(d), d.party, d.status, d.cells && d.cells[3]]);
    const lv = list.filter(live),
      tot = sumBy(lv, (d) => totalOf(d, key)),
      paid = sumBy(lv, (d) => paidOf(d, key));
    const rows = list.map((d) => {
      const t = totalOf(d, key),
        p = paidOf(d, key);
      return [
        dateOf(d) || "—",
        refOf(d),
        d.party || "—",
        (d.cells && d.cells[3]) || "—",
        fmt(t),
        fmt(p),
        fmt(Math.max(0, t - p)),
        d.status || "Recorded",
      ];
    });
    return (
      kpis([
        ["Total " + title, tot],
        [paidHead, paid],
        ["Balance Due", Math.max(0, tot - paid)],
        ["Documents", String(list.length)],
      ]) +
      card(
        title + " Report",
        tbl(
          [
            "DATE",
            "REF NO.",
            partyHead,
            "PAYMENT TYPE",
            "TOTAL",
            paidHead.toUpperCase(),
            "BALANCE",
            "STATUS",
          ],
          rows,
        ),
        esc(list.length) + " records",
      )
    );
  }
  R["Sale"] = () => docReport("sale-invoices", "Sales", "PARTY", "Received");
  R["Purchase"] = () => docReport("purchase-bills", "Purchases", "SUPPLIER", "Paid");

  const IN_KEYS = ["sale-invoices", "payment-in", "pos", "purchase-returns"],
    OUT_KEYS = ["purchase-bills", "payment-out", "expenses", "sale-returns"];
  function txnList(keys) {
    const out = [];
    keys.forEach((k) => docs(k).forEach((d) => out.push({ k, d })));
    return out.sort((a, b) => byDateDesc(a.d, b.d));
  }
  R["Day book"] = () => {
    const list = S(txnList(IN_KEYS.concat(OUT_KEYS)), (x) => [
      dateOf(x.d),
      typeTitle(x.k),
      refOf(x.d),
      partyOf(x.d, x.k),
      x.d.status,
    ]);
    const lv = list.filter((x) => live(x.d)),
      inn = sumBy(
        lv.filter((x) => IN_KEYS.includes(x.k)),
        (x) => totalOf(x.d, x.k),
      ),
      out = sumBy(
        lv.filter((x) => OUT_KEYS.includes(x.k)),
        (x) => totalOf(x.d, x.k),
      );
    const rows = list.map((x) => {
      const t = totalOf(x.d, x.k),
        isIn = IN_KEYS.includes(x.k);
      return [
        dateOf(x.d) || "—",
        typeTitle(x.k),
        refOf(x.d),
        partyOf(x.d, x.k),
        isIn ? fmt(t) : fmt(0),
        isIn ? fmt(0) : fmt(t),
        x.d.status || "Recorded",
      ];
    });
    return (
      kpis([
        ["Total In", inn],
        ["Total Out", out],
        ["Net", inn - out],
      ]) +
      card(
        "Day Book",
        tbl(["DATE", "TYPE", "REF NO.", "PARTY", "MONEY IN", "MONEY OUT", "STATUS"], rows),
        esc(list.length) + " records",
      )
    );
  };
  R["All Transactions"] = () => {
    const keys =
      typeof batchTypes !== "undefined" ? Object.keys(batchTypes) : IN_KEYS.concat(OUT_KEYS);
    const list = S(txnList(keys), (x) => [
      dateOf(x.d),
      typeTitle(x.k),
      refOf(x.d),
      partyOf(x.d, x.k),
      x.d.status,
    ]);
    const rows = list.map((x) => [
      dateOf(x.d) || "—",
      typeTitle(x.k),
      refOf(x.d),
      partyOf(x.d, x.k),
      fmt(totalOf(x.d, x.k)),
      x.d.status || "Recorded",
    ]);
    return card(
      "All Transactions",
      tbl(["DATE", "TYPE", "REF NO.", "PARTY", "AMOUNT", "STATUS"], rows),
      esc(list.length) + " records",
    );
  };

  R["Profit And Loss"] = () => {
    const f = fin();
    const toggle =
      '<div class="rc-toggle"><button class="' +
      (plMode === "vyapar" ? "active" : "") +
      '" onclick="vfRptPL(\'vyapar\')">Vyapar</button><button class="' +
      (plMode === "accounting" ? "active" : "") +
      '" onclick="vfRptPL(\'accounting\')">Accounting</button></div>';
    let lines;
    if (plMode === "vyapar")
      lines = [
        ["Sale (+)", f.sale],
        ["Credit Note (-)", -f.cn],
        ["Purchase (-)", -f.pur],
        ["Debit Note (+)", f.dn],
        ["Direct Expenses (-)", -f.exp],
        ["Tax Payable (-)", -f.taxOut],
        ["Tax Receivable (+)", f.taxIn],
      ];
    else {
      const inc = f.sale - f.cn - f.taxOut,
        cogs = f.pur - f.dn - f.taxIn;
      lines = [
        ["Net Sales (excl. tax)", inc],
        ["Cost of Goods Purchased (-)", -cogs],
        ["Gross Profit", inc - cogs],
        ["Operating Expenses (-)", -f.exp],
      ];
    }
    const rows = S(lines, (l) => [l[0]]).map((l) => [l[0], fmt(l[1])]);
    return (
      kpis([
        ["Total Sale", f.sale - f.cn],
        ["Total Purchase", f.pur - f.dn],
        ["Expenses", f.exp],
        ["Net Profit / Loss", f.net],
      ]) +
      '<div class="rc-card"><div class="rc-card-head"><strong>Profit &amp; Loss Statement</strong>' +
      toggle +
      '<span style="margin-left:auto;color:#71847a">For selected period</span></div>' +
      tbl(
        ["PARTICULARS", "AMOUNT"],
        rows,
        ["Net Profit / Loss", fmt(f.net)],
        "No lines match your search.",
      ) +
      "</div>"
    );
  };

  function billProfits() {
    const im = itemMap();
    return docs("sale-invoices")
      .filter(live)
      .sort(byDateDesc)
      .map((d) => {
        const ls = d.gst && d.gst.lines,
          has = Array.isArray(ls) && ls.length;
        const taxable = has ? num(d.gst.taxable) : null,
          cost = has ? sumBy(ls, (l) => costOf(im, l)) : null;
        return {
          d,
          total: totalOf(d, "sale-invoices"),
          taxable,
          cost,
          profit: has ? taxable - cost : null,
        };
      });
  }
  R["Bill Wise Profit"] = () => {
    const list = S(billProfits(), (b) => [dateOf(b.d), refOf(b.d), b.d.party]);
    const withP = list.filter((b) => b.profit !== null),
      skipped = list.length - withP.length;
    const rows = list.map((b) => [
      dateOf(b.d) || "—",
      refOf(b.d),
      b.d.party || "—",
      fmt(b.total),
      b.cost === null ? "—" : fmt(b.cost),
      b.profit === null ? "—" : fmt(b.profit),
    ]);
    return (
      kpis([
        ["Total Sale Amount", sumBy(list, (b) => b.total)],
        ["Total Cost (at purchase price)", sumBy(withP, (b) => b.cost)],
        ["Total Profit (+) / Loss (-)", sumBy(withP, (b) => b.profit)],
      ]) +
      (skipped
        ? note(
            skipped +
              ' invoice(s) saved before item details were recorded show "—" and are left out of profit.',
          )
        : "") +
      card(
        "Bill Wise Profit",
        tbl(["DATE", "INVOICE NO.", "PARTY", "SALE AMOUNT", "COST", "PROFIT (+) / LOSS (-)"], rows),
      )
    );
  };

  R["Cash flow"] = () => {
    const c = cashInfo();
    let run = c.opening;
    const all = c.entries.map((e) => {
      const a = num(e.amount),
        isIn = e.direction === "in";
      run += isIn ? a : -a;
      return { e, a, isIn, run };
    });
    const list = S(all, (x) => [x.e.date, x.e.note, x.e.type]);
    const rows = list.map((x) => [
      String(x.e.date || "—").slice(0, 10),
      x.e.note || "—",
      x.e.type || "—",
      x.isIn ? fmt(x.a) : fmt(0),
      x.isIn ? fmt(0) : fmt(x.a),
      fmt(x.run),
    ]);
    return (
      kpis([
        ["Opening Cash-in Hand", c.opening],
        ["Total Cash-in", c.cin],
        ["Total Cash-out", c.cout],
        ["Closing Cash-in Hand", c.closing],
      ]) +
      card(
        "Cash Flow",
        tbl(
          ["DATE", "DESCRIPTION", "TYPE", "CASH IN", "CASH OUT", "RUNNING CASH"],
          rows,
          null,
          "No cash transactions in the selected period.",
        ),
        "Cash-mode payments only",
      )
    );
  };

  function balances() {
    const st = fin("upto"),
      cash = cashInfo("upto"),
      rp = recvPay(),
      stock = stockValue();
    const assets = cash.closing + stock + rp.receivable,
      liab = rp.payable,
      equity = assets - liab;
    return {
      st,
      cash: cash.closing,
      stock,
      recv: rp.receivable,
      pay: rp.payable,
      assets,
      liab,
      equity,
      capital: equity - st.net,
    };
  }
  R["Trial Balance Report"] = () => {
    const b = balances();
    const acc = [
      ["Cash in Hand", b.cash],
      ["Inventory / Stock", b.stock],
      ["Trade Receivables", b.recv],
      ["Trade Payables", -b.pay],
      ["Capital & Retained Earnings", -b.equity],
    ];
    let dr = 0,
      cr = 0;
    acc.forEach((a) => {
      if (a[1] >= 0) dr += a[1];
      else cr += -a[1];
    });
    const rows = S(acc, (a) => [a[0]]).map((a) => [
      a[0],
      a[1] > 0 ? fmt(a[1]) : "—",
      a[1] < 0 ? fmt(-a[1]) : "—",
    ]);
    return (
      card(
        "Trial Balance",
        tbl(
          ["ACCOUNT", "DEBIT", "CREDIT"],
          rows,
          ["Total", fmt(dr), fmt(cr)],
          "No accounts match your search.",
        ),
        "As on " + esc(C.to || "today"),
      ) + summ(["DEBIT: " + fmt(dr), "CREDIT: " + fmt(cr), "Difference: " + fmt(dr - cr)])
    );
  };
  R["Balance Sheet"] = () => {
    const b = balances();
    const toggle =
      '<div class="rc-toggle"><button class="' +
      (bsLayout === "horizontal" ? "active" : "") +
      '" onclick="vfRptBS(\'horizontal\')">Horizontal</button><button class="' +
      (bsLayout === "vertical" ? "active" : "") +
      '" onclick="vfRptBS(\'vertical\')">Vertical</button></div>';
    const el = [
      ["Trade Payables", b.pay],
      ["Capital Account (balancing)", b.capital],
      ["Net Income (Profit)", b.st.net],
    ];
    const as = [
      ["Cash in Hand", b.cash],
      ["Inventory", b.stock],
      ["Trade Receivables", b.recv],
    ];
    const t = (h, l, total, label) =>
      tbl(
        [h, "AMOUNT"],
        S(l, (x) => [x[0]]).map((x) => [x[0], fmt(x[1])]),
        [label, fmt(total)],
        "No lines match your search.",
      );
    const left =
      '<div><div class="rc-statement-title">Equities &amp; Liabilities</div>' +
      t("PARTICULARS", el, b.liab + b.equity, "Total Equities & Liabilities") +
      "</div>";
    const right =
      '<div><div class="rc-statement-title">Assets</div>' +
      t("PARTICULARS", as, b.assets, "Total Assets") +
      "</div>";
    return (
      '<div class="rc-card"><div class="rc-card-head"><strong>Balance Sheet</strong>' +
      toggle +
      '<span style="margin-left:auto;color:#71847a">As on ' +
      esc(C.to || "today") +
      '</span></div><div class="' +
      (bsLayout === "horizontal" ? "rc-two-col" : "") +
      '">' +
      left +
      right +
      "</div></div>" +
      summ([
        "Total Equities & Liabilities: " + fmt(b.liab + b.equity),
        "Total Assets: " + fmt(b.assets),
      ])
    );
  };

  /* ----- party reports ----- */
  R["Party Statement"] = () => {
    const ps = readParties();
    if (!ps.length) return empty("Party Statement", "No parties found. Add a party first.");
    if (!ps.some((p) => p.name === stmtParty)) stmtParty = ps[0].name;
    const p = ps.find((x) => x.name === stmtParty),
      dt = (e) => String(e.date || "").slice(0, 10),
      sg = (e) => num(e.debit) - num(e.credit);
    const ents = (Array.isArray(p.transactions) ? p.transactions : [])
      .filter((e) => e && typeof e === "object")
      .slice()
      .sort((a, b) => dt(a).localeCompare(dt(b)));
    const opening = num(p.balance) - ents.reduce((s, e) => s + sg(e), 0);
    let run = opening,
      openRange = opening;
    const all = [];
    ents.forEach((e) => {
      if (C.from && dt(e) && dt(e) < C.from) openRange += sg(e);
      run += sg(e);
      if (inFirm(e) && inRange(dt(e))) all.push({ e, run });
    });
    if (!C.from) openRange = opening;
    const list = S(all, (x) => [dt(x.e), x.e.type, x.e.invoice, x.e.status]);
    const bal = (v) => fmt(Math.abs(v)) + (v > 0.004 ? " Dr" : v < -0.004 ? " Cr" : "");
    const rows = list.map((x) => [
      dt(x.e) || "—",
      x.e.type || "—",
      x.e.invoice || "—",
      num(x.e.debit) > 0 ? fmt(num(x.e.debit)) : "—",
      num(x.e.credit) > 0 ? fmt(num(x.e.credit)) : "—",
      bal(x.run),
      x.e.status || "Recorded",
    ]);
    const dr = sumBy(list, (x) => num(x.e.debit)),
      cr = sumBy(list, (x) => num(x.e.credit));
    const sel =
      '<select onchange="vfRptParty(this.value)" style="margin-left:auto;padding:6px 8px">' +
      ps
        .map(
          (x) =>
            '<option value="' +
            esc(x.name) +
            '"' +
            (x.name === stmtParty ? " selected" : "") +
            ">" +
            esc(x.name) +
            "</option>",
        )
        .join("") +
      "</select>";
    return (
      kpis([
        ["Opening Balance", bal(openRange)],
        ["Total Debit", dr],
        ["Total Credit", cr],
        ["Closing Balance", bal(all.length ? all[all.length - 1].run : openRange)],
      ]) +
      '<div class="rc-card"><div class="rc-card-head"><strong>Party Statement — ' +
      esc(p.name) +
      "</strong>" +
      sel +
      "</div>" +
      tbl(
        ["DATE", "TYPE", "REF NO.", "DEBIT", "CREDIT", "BALANCE", "STATUS"],
        rows,
        null,
        "No ledger entries for this party in the selected period.",
      ) +
      "</div>"
    );
  };
  R["Party wise Profit & Loss"] = () => {
    const g = group(
      billProfits(),
      (b) => b.d.party || "—",
      (a, b) => {
        a.sale = (a.sale || 0) + b.total;
        a.cost = (a.cost || 0) + (b.cost || 0);
        a.profit = (a.profit || 0) + (b.profit || 0);
        a.n = (a.n || 0) + 1;
      },
    );
    const list = S(g, (x) => [x.key]).sort((a, b) => b.profit - a.profit);
    const rows = list.map((x) => [x.key, String(x.n), fmt(x.sale), fmt(x.cost), fmt(x.profit)]);
    return (
      kpis([
        ["Total Sale", sumBy(list, (x) => x.sale)],
        ["Total Profit (+) / Loss (-)", sumBy(list, (x) => x.profit)],
      ]) +
      card(
        "Party wise Profit & Loss",
        tbl(["PARTY", "INVOICES", "SALE AMOUNT", "COST", "PROFIT (+) / LOSS (-)"], rows),
        "Cost at current purchase price",
      )
    );
  };
  R["All parties"] = () => {
    const list = S(readParties(), (p) => [p.name, p.phone, p.gstin, p.state, p.status]);
    const rows = list.map((p) => {
      const b = num(p.balance);
      return [
        p.name || "—",
        p.phone || "—",
        p.gstin || "—",
        p.state || "—",
        fmt(Math.abs(b)),
        b > 0 ? "To Receive" : b < 0 ? "To Pay" : "Settled",
        p.status || "Active",
      ];
    });
    return (
      kpis([
        ["Parties", String(list.length)],
        ["To Receive", sumBy(list, (p) => Math.max(0, num(p.balance)))],
        ["To Pay", sumBy(list, (p) => Math.max(0, -num(p.balance)))],
      ]) +
      card(
        "All Parties",
        tbl(["PARTY NAME", "PHONE", "GSTIN", "STATE", "BALANCE", "BALANCE TYPE", "STATUS"], rows),
      )
    );
  };
  function partyItem(title) {
    const rows0 = [];
    [
      ["sale-invoices", "Sale"],
      ["purchase-bills", "Purchase"],
    ].forEach(([k, t]) =>
      lineList(k).forEach((x) =>
        rows0.push({
          party: x.party,
          name: x.l.name || "—",
          type: t,
          qty: num(x.l.qty),
          amt: num(x.l.taxable),
        }),
      ),
    );
    const g = group(
      rows0,
      (x) => x.party + "||" + x.name,
      (a, x) => {
        a.party = x.party;
        a.name = x.name;
        a.sq = (a.sq || 0) + (x.type === "Sale" ? x.qty : 0);
        a.sa = (a.sa || 0) + (x.type === "Sale" ? x.amt : 0);
        a.pq = (a.pq || 0) + (x.type === "Purchase" ? x.qty : 0);
        a.pa = (a.pa || 0) + (x.type === "Purchase" ? x.amt : 0);
      },
    );
    const list = S(g, (x) => [x.party, x.name]).sort((a, b) => a.party.localeCompare(b.party));
    const leg = legacyCount("sale-invoices") + legacyCount("purchase-bills");
    return (
      (leg
        ? note(leg + " document(s) saved before item details were recorded are not included.")
        : "") +
      card(
        title,
        tbl(
          ["PARTY", "ITEM", "SALE QTY", "SALE AMOUNT", "PURCHASE QTY", "PURCHASE AMOUNT"],
          list.map((x) => [x.party, x.name, qty(x.sq), fmt(x.sa), qty(x.pq), fmt(x.pa)]),
          [
            "Total",
            "",
            qty(sumBy(list, (x) => x.sq)),
            fmt(sumBy(list, (x) => x.sa)),
            qty(sumBy(list, (x) => x.pq)),
            fmt(sumBy(list, (x) => x.pa)),
          ],
        ),
        "Amounts exclude tax",
      )
    );
  }
  R["Party Report By Item"] = () => partyItem("Party Report By Item");
  R["Item Report By Party"] = () => partyItem("Item Report By Party");
  function salePurchaseBy(title, kf, head) {
    const rows0 = [];
    docs("sale-invoices")
      .filter(live)
      .forEach((d) => rows0.push({ g: kf(d.party), s: totalOf(d, "sale-invoices"), p: 0 }));
    docs("purchase-bills")
      .filter(live)
      .forEach((d) => rows0.push({ g: kf(d.party), s: 0, p: totalOf(d, "purchase-bills") }));
    const list = S(
      group(
        rows0,
        (x) => x.g,
        (a, x) => {
          a.s = (a.s || 0) + x.s;
          a.p = (a.p || 0) + x.p;
        },
      ),
      (x) => [x.key],
    ).sort((a, b) => b.s + b.p - (a.s + a.p));
    return card(
      title,
      tbl(
        [head, "SALE AMOUNT", "PURCHASE AMOUNT"],
        list.map((x) => [x.key, fmt(x.s), fmt(x.p)]),
        ["Total", fmt(sumBy(list, (x) => x.s)), fmt(sumBy(list, (x) => x.p))],
      ),
    );
  }
  R["Sale Purchase By Party"] = () =>
    salePurchaseBy("Sale Purchase By Party", (n) => n || "—", "PARTY");
  R["Sale Purchase By Party Group"] = () => {
    const pm = {};
    readParties().forEach((p) => {
      pm[
        String(p.name || "")
          .trim()
          .toLowerCase()
      ] = p.group || p.partyGroup || "Ungrouped";
    });
    return salePurchaseBy(
      "Sale Purchase By Party Group",
      (n) =>
        pm[
          String(n || "")
            .trim()
            .toLowerCase()
        ] || "Ungrouped",
      "PARTY GROUP",
    );
  };

  /* ----- GST (the GSTR 1 / 2 / 3B reports are delegated to the existing GST module) ----- */
  function gstAgg(key) {
    const a = { taxable: 0, cgst: 0, sgst: 0, igst: 0, tax: 0, n: 0, byRate: {} };
    docs(key)
      .filter((d) => live(d) && d.gst)
      .forEach((d) => {
        const g = d.gst;
        a.n++;
        a.taxable += num(g.taxable);
        a.cgst += num(g.cgst);
        a.sgst += num(g.sgst);
        a.igst += num(g.igst);
        a.tax += num(g.totalTax);
        (g.lines || []).forEach((l) => {
          const r =
            a.byRate[l.rate] || (a.byRate[l.rate] = { rate: num(l.rate), taxable: 0, tax: 0 });
          r.taxable += num(l.taxable);
          r.tax += num(l.tax);
        });
      });
    return a;
  }
  function gstSummary(title, sub) {
    const s = gstAgg("sale-invoices"),
      p = gstAgg("purchase-bills"),
      leg = legacyCount("sale-invoices") + legacyCount("purchase-bills");
    const lines = [
      ["Sales (Output tax)", s],
      ["Purchases (Input tax credit)", p],
    ];
    const rows = S(lines, (l) => [l[0]]).map((l) => [
      l[0],
      fmt(l[1].taxable),
      fmt(l[1].cgst),
      fmt(l[1].sgst),
      fmt(l[1].igst),
      fmt(l[1].tax),
    ]);
    return (
      (leg ? note(leg + " document(s) saved before GST breakup was recorded are left out.") : "") +
      kpis([
        ["Output Tax", s.tax],
        ["Input Tax Credit", p.tax],
        ["Net GST Payable", s.tax - p.tax],
      ]) +
      card(
        title,
        tbl(["PARTICULARS", "TAXABLE VALUE", "CGST", "SGST", "IGST", "TOTAL TAX"], rows, [
          "Net GST Payable",
          "",
          "",
          "",
          "",
          fmt(s.tax - p.tax),
        ]),
        sub || "",
      )
    );
  }
  R["GST Report"] = () => gstSummary("GST Report");
  R["GSTR 9"] = () =>
    gstSummary("GSTR 9 — Annual summary", "Set the period to the full financial year");
  R["GST Rate Report"] = () => {
    const s = gstAgg("sale-invoices"),
      p = gstAgg("purchase-bills"),
      rates = [...new Set(Object.keys(s.byRate).concat(Object.keys(p.byRate)))]
        .map(Number)
        .sort((a, b) => a - b);
    const list = S(rates, (r) => [r + "%"]);
    const rows = list.map((r) => {
      const a = s.byRate[r] || { taxable: 0, tax: 0 },
        b = p.byRate[r] || { taxable: 0, tax: 0 };
      return [r + "%", fmt(a.taxable), fmt(a.tax), fmt(b.taxable), fmt(b.tax)];
    });
    return card(
      "GST Rate Report",
      tbl(["GST RATE", "SALE TAXABLE", "OUTPUT TAX", "PURCHASE TAXABLE", "INPUT TAX"], rows, [
        "Total",
        fmt(s.taxable),
        fmt(s.tax),
        fmt(p.taxable),
        fmt(p.tax),
      ]),
    );
  };
  function hsnReport(title, onlyServices) {
    const im = itemMap(),
      rows0 = [];
    lineList("sale-invoices").forEach((x) => {
      const it = itemOf(im, x.l);
      if (
        onlyServices &&
        !String((it && it.type) || "")
          .toLowerCase()
          .includes("serv")
      )
        return;
      rows0.push(x.l);
    });
    const g = group(
      rows0,
      (l) => (l.hsn || (itemOf(im, l) || {}).hsn || l.name || "—") + "|" + num(l.rate),
      (a, l) => {
        a.hsn = l.hsn || (itemOf(im, l) || {}).hsn || "—";
        a.desc = a.desc || l.name || "—";
        a.unit = a.unit || l.unit || "—";
        a.rate = num(l.rate);
        a.q = (a.q || 0) + num(l.qty);
        a.t = (a.t || 0) + num(l.taxable);
        a.c = (a.c || 0) + num(l.cgst);
        a.s = (a.s || 0) + num(l.sgst);
        a.i = (a.i || 0) + num(l.igst);
        a.x = (a.x || 0) + num(l.tax);
      },
    );
    const list = S(g, (x) => [x.hsn, x.desc]);
    return card(
      title,
      tbl(
        [
          onlyServices ? "SAC" : "HSN",
          "DESCRIPTION",
          "UQC",
          "TOTAL QTY",
          "RATE",
          "TAXABLE VALUE",
          "CGST",
          "SGST",
          "IGST",
          "TOTAL TAX",
        ],
        list.map((x) => [
          x.hsn,
          x.desc,
          x.unit,
          qty(x.q),
          x.rate + "%",
          fmt(x.t),
          fmt(x.c),
          fmt(x.s),
          fmt(x.i),
          fmt(x.x),
        ]),
        [
          "Total",
          "",
          "",
          qty(sumBy(list, (x) => x.q)),
          "",
          fmt(sumBy(list, (x) => x.t)),
          fmt(sumBy(list, (x) => x.c)),
          fmt(sumBy(list, (x) => x.s)),
          fmt(sumBy(list, (x) => x.i)),
          fmt(sumBy(list, (x) => x.x)),
        ],
      ),
      "From sale invoices",
    );
  }
  R["Sale Summary By HSN"] = () => hsnReport("Sale Summary By HSN", false);
  R["SAC Report"] = () => hsnReport("SAC Report (service items)", true);
  ["Form No. 27EQ", "TCS Receivable", "TDS Payable", "TDS Receivable"].forEach((n) => {
    R[n] = () =>
      empty(
        n,
        "TCS / TDS entries are not recorded in Agariss Bill Desk yet, so there is nothing to report here.",
      );
  });

  /* ----- item / stock reports ----- */
  const stockRow = (i) => [
    i.name || "—",
    i.code || "—",
    i.category || "—",
    i.baseUnit || "—",
    qty(i.stock),
    qty(i.minStock),
    fmt(i.salePrice),
    fmt(i.purchasePrice),
    fmt(num(i.stock) * num(i.purchasePrice)),
  ];
  const STOCK_HEAD = [
    "ITEM",
    "CODE",
    "CATEGORY",
    "UNIT",
    "STOCK",
    "MIN STOCK",
    "SALE PRICE",
    "PURCHASE PRICE",
    "STOCK VALUE",
  ];
  const itemSearch = (i) => [i.name, i.code, i.category, i.baseUnit, i.hsn];
  function stockReport(title, lowOnly) {
    const arr = S(
      readItems().filter((i) => !lowOnly || num(i.stock) <= num(i.minStock)),
      itemSearch,
    );
    return (
      kpis([
        ["Total Items", String(arr.length)],
        ["Total Stock Units", qty(sumBy(arr, (i) => num(i.stock)))],
        ["Stock Value", sumBy(arr, (i) => num(i.stock) * num(i.purchasePrice))],
      ]) +
      card(
        title,
        tbl(
          STOCK_HEAD,
          arr.map(stockRow),
          null,
          lowOnly ? "No items are at or below minimum stock." : "No items found.",
        ),
      )
    );
  }
  R["Stock summary"] = () => stockReport("Stock Summary", false);
  R["Low Stock Summary"] = () => stockReport("Low Stock Summary", true);
  function itemMovement() {
    const sq = {},
      pq = {},
      sa = {},
      pa = {};
    lineList("sale-invoices").forEach((x) => {
      const k = String(x.l.name || "")
        .trim()
        .toLowerCase();
      sq[k] = (sq[k] || 0) + num(x.l.qty);
      sa[k] = (sa[k] || 0) + num(x.l.taxable);
    });
    lineList("purchase-bills").forEach((x) => {
      const k = String(x.l.name || "")
        .trim()
        .toLowerCase();
      pq[k] = (pq[k] || 0) + num(x.l.qty);
      pa[k] = (pa[k] || 0) + num(x.l.taxable);
    });
    return { sq, pq, sa, pa };
  }
  function itemDetail(title, withPrices) {
    const m = itemMovement(),
      arr = S(readItems(), itemSearch),
      k = (i) =>
        String(i.name || "")
          .trim()
          .toLowerCase();
    const rows = arr.map((i) => [
      i.name || "—",
      i.code || "—",
      i.category || "—",
      qty(m.sq[k(i)] || 0),
      fmt(m.sa[k(i)] || 0),
      qty(m.pq[k(i)] || 0),
      fmt(m.pa[k(i)] || 0),
      qty(i.stock),
      withPrices ? fmt(i.salePrice) : fmt(num(i.stock) * num(i.purchasePrice)),
    ]);
    return card(
      title,
      tbl(
        [
          "ITEM",
          "CODE",
          "CATEGORY",
          "SALE QTY",
          "SALE AMOUNT",
          "PURCHASE QTY",
          "PURCHASE AMOUNT",
          "CLOSING STOCK",
          withPrices ? "SALE PRICE" : "STOCK VALUE",
        ],
        rows,
        null,
        "No items found.",
      ),
      "Movement for selected period",
    );
  }
  R["Stock Detail"] = () => itemDetail("Stock Detail", false);
  R["Item Detail"] = () => itemDetail("Item Detail", true);
  function itemPL(title, kf, head) {
    const im = itemMap(),
      leg = legacyCount("sale-invoices");
    const g = group(
      lineList("sale-invoices"),
      (x) => kf(x, im),
      (a, x) => {
        a.q = (a.q || 0) + num(x.l.qty);
        a.s = (a.s || 0) + num(x.l.taxable);
        a.c = (a.c || 0) + costOf(im, x.l);
      },
    );
    const list = S(g, (x) => [x.key]).sort((a, b) => b.s - b.c - (a.s - a.c));
    return (
      (leg
        ? note(leg + " invoice(s) saved before item details were recorded are not included.")
        : "") +
      kpis([
        ["Total Sale (excl. tax)", sumBy(list, (x) => x.s)],
        ["Total Cost", sumBy(list, (x) => x.c)],
        ["Total Profit (+) / Loss (-)", sumBy(list, (x) => x.s - x.c)],
      ]) +
      card(
        title,
        tbl(
          [head, "QTY SOLD", "SALE AMOUNT", "COST", "PROFIT (+) / LOSS (-)"],
          list.map((x) => [x.key, qty(x.q), fmt(x.s), fmt(x.c), fmt(x.s - x.c)]),
          null,
        ),
        "Cost at current purchase price",
      )
    );
  }
  R["Item Wise Profit And Loss"] = () =>
    itemPL("Item Wise Profit And Loss", (x) => x.l.name || "—", "ITEM");
  R["Item Category Wise Profit And Loss"] = () =>
    itemPL(
      "Item Category Wise Profit And Loss",
      (x, im) => (itemOf(im, x.l) || {}).category || "Uncategorised",
      "CATEGORY",
    );
  R["Sale/ Purchase Report By Item Category"] = () => {
    const im = itemMap(),
      rows0 = [];
    [
      ["sale-invoices", "S"],
      ["purchase-bills", "P"],
    ].forEach(([k, t]) =>
      lineList(k).forEach((x) =>
        rows0.push({
          c: (itemOf(im, x.l) || {}).category || "Uncategorised",
          t,
          q: num(x.l.qty),
          a: num(x.l.taxable),
        }),
      ),
    );
    const list = S(
      group(
        rows0,
        (x) => x.c,
        (a, x) => {
          a.sq = (a.sq || 0) + (x.t === "S" ? x.q : 0);
          a.sa = (a.sa || 0) + (x.t === "S" ? x.a : 0);
          a.pq = (a.pq || 0) + (x.t === "P" ? x.q : 0);
          a.pa = (a.pa || 0) + (x.t === "P" ? x.a : 0);
        },
      ),
      (x) => [x.key],
    );
    return card(
      "Sale / Purchase Report By Item Category",
      tbl(
        ["CATEGORY", "SALE QTY", "SALE AMOUNT", "PURCHASE QTY", "PURCHASE AMOUNT"],
        list.map((x) => [x.key, qty(x.sq), fmt(x.sa), qty(x.pq), fmt(x.pa)]),
      ),
    );
  };
  R["Stock Summary Report By Item Category"] = () => {
    const list = S(
      group(
        readItems(),
        (i) => i.category || "Uncategorised",
        (a, i) => {
          a.n = (a.n || 0) + 1;
          a.u = (a.u || 0) + num(i.stock);
          a.v = (a.v || 0) + num(i.stock) * num(i.purchasePrice);
        },
      ),
      (x) => [x.key],
    );
    return card(
      "Stock Summary By Item Category",
      tbl(
        ["CATEGORY", "ITEMS", "TOTAL STOCK", "STOCK VALUE"],
        list.map((x) => [x.key, String(x.n), qty(x.u), fmt(x.v)]),
        [
          "Total",
          String(sumBy(list, (x) => x.n)),
          qty(sumBy(list, (x) => x.u)),
          fmt(sumBy(list, (x) => x.v)),
        ],
      ),
    );
  };
  R["Item Wise Discount"] = () => {
    const m = itemMovement(),
      k = (i) =>
        String(i.name || "")
          .trim()
          .toLowerCase(),
      arr = S(readItems(), itemSearch);
    return (
      note(
        "Discounts given on individual invoices are not stored per item; this shows each item's default sale discount.",
      ) +
      card(
        "Item Wise Discount",
        tbl(
          ["ITEM", "CATEGORY", "DEFAULT DISCOUNT", "SALE QTY", "SALE AMOUNT"],
          arr.map((i) => [
            i.name || "—",
            i.category || "—",
            num(i.saleDiscount) + "%",
            qty(m.sq[k(i)] || 0),
            fmt(m.sa[k(i)] || 0),
          ]),
          null,
          "No items found.",
        ),
      )
    );
  };

  /* ----- expense / order reports ----- */
  const expCat = (r) => String(r.category || (r.cells && r.cells[2]) || "General");
  function expenseReport(title, mode) {
    const all = docs("expenses").filter(live).sort(byDateDesc);
    let body;
    if (mode === "list") {
      const list = S(all, (r) => [dateOf(r), expCat(r), partyOf(r, "expenses"), r.status]);
      body =
        kpis([
          ["Total Expenses", sumBy(list, (r) => totalOf(r, "expenses"))],
          ["Records", String(list.length)],
        ]) +
        card(
          title,
          tbl(
            ["DATE", "CATEGORY", "PAID TO", "PAYMENT MODE", "AMOUNT", "STATUS"],
            list.map((r) => [
              dateOf(r) || "—",
              expCat(r),
              partyOf(r, "expenses"),
              (r.cells && r.cells[4]) || r.mode || "—",
              fmt(totalOf(r, "expenses")),
              r.status || "Recorded",
            ]),
            null,
          ),
        );
    } else {
      const kf =
        mode === "category" ? expCat : (r) => String(r.notes || partyOf(r, "expenses") || "—");
      const list = S(
          group(all, kf, (a, r) => {
            a.n = (a.n || 0) + 1;
            a.t = (a.t || 0) + totalOf(r, "expenses");
          }),
          (x) => [x.key],
        ).sort((a, b) => b.t - a.t),
        tot = sumBy(list, (x) => x.t);
      body =
        kpis([["Total Expenses", tot]]) +
        card(
          title,
          tbl(
            [mode === "category" ? "CATEGORY" : "EXPENSE ITEM", "ENTRIES", "AMOUNT", "% OF TOTAL"],
            list.map((x) => [
              x.key,
              String(x.n),
              fmt(x.t),
              (tot ? (x.t / tot) * 100 : 0).toFixed(1) + "%",
            ]),
            ["Total", String(sumBy(list, (x) => x.n)), fmt(tot), ""],
          ),
        );
    }
    return body;
  }
  R["Expense"] = () => expenseReport("Expense", "list");
  R["Expense Category Report"] = () => expenseReport("Expense Category Report", "category");
  R["Expense Item Report"] = () => expenseReport("Expense Item Report", "item");
  R["Sale Orders"] = () => {
    const list = S(docs("sale-orders").sort(byDateDesc), (d) => [
      dateOf(d),
      refOf(d),
      d.party,
      d.status,
    ]);
    return (
      kpis([
        ["Total Orders", String(list.length)],
        ["Order Value", sumBy(list.filter(live), (d) => totalOf(d, "sale-orders"))],
      ]) +
      card(
        "Sale Orders",
        tbl(
          ["DATE", "ORDER NO.", "PARTY", "DELIVERY DATE", "TOTAL", "STATUS"],
          list.map((d) => [
            dateOf(d) || "—",
            refOf(d),
            d.party || "—",
            (d.cells && d.cells[3]) || "—",
            fmt(totalOf(d, "sale-orders")),
            d.status || "Open",
          ]),
        ),
      )
    );
  };
  R["Sale Order Item"] = () => {
    const g = group(
      docs("sale-orders").filter(live),
      (d) => d.party || "—",
      (a, d) => {
        a.n = (a.n || 0) + 1;
        a.t = (a.t || 0) + totalOf(d, "sale-orders");
        a.c = (a.c || 0) + (String(d.status).toLowerCase() === "converted" ? 1 : 0);
      },
    );
    const list = S(g, (x) => [x.key]);
    return (
      note("Sale orders do not store item lines, so this summarises orders by party.") +
      card(
        "Sale Order Item",
        tbl(
          ["PARTY", "ORDERS", "CONVERTED", "PENDING", "ORDER VALUE"],
          list.map((x) => [x.key, String(x.n), String(x.c), String(x.n - x.c), fmt(x.t)]),
          [
            "Total",
            String(sumBy(list, (x) => x.n)),
            String(sumBy(list, (x) => x.c)),
            String(sumBy(list, (x) => x.n - x.c)),
            fmt(sumBy(list, (x) => x.t)),
          ],
        ),
      )
    );
  };

  /* ---------- main renderer ---------- */
  function render() {
    const box = $("reportContent");
    if (!box) return;
    C = readCtl();
    const name = typeof currentReport !== "undefined" ? currentReport : "Sale";
    if (name === "GSTR 1" || name === "GSTR 2" || name === "GSTR 3 B") {
      try {
        if (typeof prevRender === "function") prevRender.call(window);
        else box.innerHTML = empty(name, "GST module is not loaded.");
      } catch (e) {
        console.error("Report error", name, e);
        box.innerHTML = empty(name, "Could not build this report: " + e.message);
      }
      if (C.q)
        box.querySelectorAll("tbody tr").forEach((tr) => {
          tr.style.display = tr.textContent.toLowerCase().includes(C.q) ? "" : "none";
        });
      return;
    }
    let html;
    try {
      html = R[name] ? R[name]() : empty(name, "This report is not available yet.");
    } catch (e) {
      console.error("Report error", name, e);
      html = empty(name, "Could not build this report: " + e.message);
    }
    box.innerHTML = html;
  }
  window.renderCurrentReport = render;
  window.vfRptPL = (m) => {
    plMode = m;
    render();
  };
  window.vfRptBS = (m) => {
    bsLayout = m;
    render();
  };
  window.vfRptParty = (n) => {
    stmtParty = n;
    render();
  };

  /* ---------- date range presets (local dates; avoids the UTC off-by-one-day bug) ---------- */
  function applyPreset(p) {
    const now = new Date(),
      y = now.getFullYear(),
      m = now.getMonth(),
      d = now.getDate();
    let f = new Date(y, m, 1),
      t = new Date(y, m, d);
    if (p === "Last Month") {
      f = new Date(y, m - 1, 1);
      t = new Date(y, m, 0);
    } else if (p === "Last 7 Days") {
      f = new Date(y, m, d - 6);
    } else if (p === "This Year") {
      f = new Date(y, 0, 1);
    }
    if ($("reportFrom")) $("reportFrom").value = ymd(f);
    if ($("reportTo")) $("reportTo").value = ymd(t);
  }
  window.updateReportDates = function () {
    const p = $("reportPeriod") ? $("reportPeriod").value : "This Month";
    if (p !== "Custom") applyPreset(p);
    render();
  };
  ["reportFrom", "reportTo"].forEach((id) => {
    const el = $(id);
    if (el)
      el.addEventListener("change", () => {
        if ($("reportPeriod")) $("reportPeriod").value = "Custom";
      });
  });
  applyPreset($("reportPeriod") ? $("reportPeriod").value : "This Month");
  if ($("reportsPage") && $("reportsPage").classList.contains("active")) render();
})();
