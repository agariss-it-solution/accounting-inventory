/* =========================================================================
   Agariss Bill Desk: GST split, settlement of unpaid invoices/bills, multi-firm.
   Runs last, so it can wrap the public functions defined by earlier scripts.
   ========================================================================= */
(function () {
  const by = (id) => document.getElementById(id);
  const n = (v) =>
    typeof v === "number" ? v : Number(String(v ?? "").replace(/[^0-9.-]/g, "")) || 0;
  const money = (v) =>
    "₹ " +
    Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const esc = (s) => escapeHtml(s);
  const docTotal = (d) =>
    d.amount !== undefined &&
    d.amount !== null &&
    d.amount !== "" &&
    Number.isFinite(Number(d.amount))
      ? Number(d.amount)
      : n(d.cells?.[4]);
  const docPaid = (d) => n(d.cells?.[5]);
  const docRef = (d) => d.cells?.[1] || d.ref || "—";

  /* ---------------------------------------------------------------------
    1. GST split on invoices / bills
    --------------------------------------------------------------------- */
  function supplyNote(partyId, noteId) {
    const note = by(noteId);
    if (!note) return;
    const party = by(partyId)?.value || "",
      bs = FirmService.businessState();
    if (!bs) {
      note.innerHTML =
        "Set <b>Business State</b> in Settings → General to split GST (CGST+SGST / IGST). Treated as same-state for now.";
      return;
    }
    const ps = vfPartyState(party),
      type = vfSupplyType(party);
    note.innerHTML =
      type === "inter"
        ? `Inter-state (${esc(bs)} → ${esc(ps)}): <b>IGST</b> applies`
        : `${ps ? "Same state (" + esc(bs) + ")" : "Party state unknown"}: <b>CGST + SGST</b> applies`;
  }
  function ensureNote(afterId, noteId) {
    if (by(noteId) || !by(afterId)) return;
    by(afterId).insertAdjacentHTML("afterend", `<div id="${noteId}" class="vf-supply-note"></div>`);
  }
  ensureNote("entryParty", "entrySupplyNote");
  ensureNote("purchaseParty", "purchaseSupplyNote");

  const prevRecalc = window.recalcEntry;
  window.recalcEntry = function () {
    prevRecalc && prevRecalc.apply(this, arguments);
    const b = window.activeBill?.(),
      el = by("entryCount");
    if (!b || !el) return;
    supplyNote("entryParty", "entrySupplyNote");
    const g = vfBuildGst(b.rows, by("entryParty")?.value || "");
    if (g.totalTax > 0)
      el.textContent +=
        g.type === "inter"
          ? ` · IGST ${g.igst.toFixed(2)}`
          : ` · CGST ${g.cgst.toFixed(2)} · SGST ${g.sgst.toFixed(2)}`;
  };
  const prevRenderPurchase = window.renderPurchaseRows;
  window.renderPurchaseRows = function () {
    prevRenderPurchase && prevRenderPurchase.apply(this, arguments);
    supplyNote("purchaseParty", "purchaseSupplyNote");
    const host = by("purchaseTotal")?.closest(".b-summary");
    if (!host) return;
    let el = by("purchaseTaxSplit");
    if (!el) {
      host.insertAdjacentHTML(
        "afterend",
        '<div id="purchaseTaxSplit" class="vf-supply-note" style="font-weight:600"></div>',
      );
      el = by("purchaseTaxSplit");
    }
    const g = vfBuildGst(purchaseRows, by("purchaseParty")?.value || "");
    el.textContent =
      g.totalTax > 0
        ? g.type === "inter"
          ? `IGST ${g.igst.toFixed(2)}`
          : `CGST ${g.cgst.toFixed(2)} · SGST ${g.sgst.toFixed(2)}`
        : "";
  };
  by("entryParty")?.addEventListener(
    "change",
    () => window.renderEntryRows && window.renderEntryRows(),
  );
  by("purchaseParty")?.addEventListener(
    "change",
    () => window.renderPurchaseRows && window.renderPurchaseRows(),
  );

  /* "Full Breakup" shows the tax split by rate */
  function showBreakup() {
    const b = window.activeBill?.();
    if (!b || !b.rows.length) return showToast("Add an item first");
    const g = vfBuildGst(b.rows, by("entryParty")?.value || ""),
      byRate = {};
    g.lines.forEach((l) => {
      const k = String(l.rate),
        a = byRate[k] || (byRate[k] = { rate: l.rate, taxable: 0, cgst: 0, sgst: 0, igst: 0 });
      a.taxable += l.taxable;
      a.cgst += l.cgst;
      a.sgst += l.sgst;
      a.igst += l.igst;
    });
    const rows = Object.values(byRate)
      .sort((x, y) => x.rate - y.rate)
      .map(
        (a) =>
          `<tr><td>${a.rate}%</td><td align="right">${money(a.taxable)}</td><td align="right">${money(a.cgst)}</td><td align="right">${money(a.sgst)}</td><td align="right">${money(a.igst)}</td></tr>`,
      )
      .join("");
    const sub = b.rows.reduce(
        (s, r) => s + Math.max(0, r.qty * r.price - r.discount) * (1 + (r.taxRate || 0) / 100),
        0,
      ),
      charges = Number(b.charges || 0),
      disc = Number(b.billDiscount || 0);
    vf6Modal(
      `<h2>Full Breakup</h2><p style="color:#6b7f75;margin-top:-6px">${g.type === "inter" ? "Inter-state supply — IGST" : "Same-state supply — CGST + SGST"}${g.businessState ? ` · ${esc(g.businessState)}${g.partyState ? " → " + esc(g.partyState) : ""}` : ""}</p><div style="overflow:auto"><table style="width:100%;border-collapse:collapse"><thead><tr style="text-align:right"><th align="left">GST rate</th><th>Taxable</th><th>CGST</th><th>SGST</th><th>IGST</th></tr></thead><tbody>${rows}</tbody></table></div><p>Items incl. tax: <b>${money(sub)}</b><br>Additional charges: ${money(charges)}<br>Bill discount: ${money(disc)}<br>Grand total: <b>${money(Math.max(0, sub + charges - disc))}</b></p><div class="vf6-modal-foot"><button class="vf6-btn" onclick="vf6CloseModal()">Close</button></div>`,
    );
  }
  const prevEntryPrompt = window.entryPrompt;
  window.entryPrompt = function (label) {
    if (label === "Full Breakup") return showBreakup();
    return prevEntryPrompt.apply(this, arguments);
  };

  /* Save hooks: store the GST breakup on the record and set a real payment status. */
  function finalizeDoc(rec, snapshot, partyRaw, paid, key) {
    rec.gst = vfBuildGst(snapshot, partyRaw);
    const total = docTotal(rec),
      bal = Math.max(0, total - paid),
      status = bal < 0.005 ? "Paid" : paid > 0 ? "Partially Paid" : "Unpaid";
    rec.paid = paid;
    rec.status = status;
    if (Array.isArray(rec.cells)) rec.cells[7] = status;
    persistBatchRows();
    if (activeBatchPage === key) renderBatchPage(key);
  }
  const prevSaveEntry = window.saveEntry;
  window.saveEntry = function () {
    const b = window.activeBill?.(),
      snap = b && b.rows.length ? JSON.parse(JSON.stringify(b.rows)) : null,
      party = by("entryParty")?.value || "",
      paid = Number(by("entryReceived")?.value || 0),
      before = batchRows["sale-invoices"].length;
    const res = prevSaveEntry.apply(this, arguments),
      rec = batchRows["sale-invoices"][before];
    if (snap && rec && batchRows["sale-invoices"].length > before)
      finalizeDoc(rec, snap, party, paid, "sale-invoices");
    return res;
  };
  const prevSavePurchase = window.savePurchase;
  window.savePurchase = function () {
    const snap = purchaseRows.length ? JSON.parse(JSON.stringify(purchaseRows)) : null,
      party = by("purchaseParty")?.value || "",
      paid = Number(by("purchasePaid")?.value || 0),
      before = batchRows["purchase-bills"].length;
    const res = prevSavePurchase.apply(this, arguments),
      rec = batchRows["purchase-bills"][before];
    if (snap && rec && batchRows["purchase-bills"].length > before)
      finalizeDoc(rec, snap, party, paid, "purchase-bills");
    return res;
  };

  /* ---------------------------------------------------------------------
    2. GSTR-1 / GSTR-2 / GSTR-3B
    --------------------------------------------------------------------- */
  function gstDocs(key) {
    const f = by("reportFrom")?.value || "0000-00-00",
      t = by("reportTo")?.value || "9999-99-99";
    return vfFirmRows(key).filter((r) => {
      const d = r.date || r.cells?.[0] || "";
      return !d || (d >= f && d <= t);
    });
  }
  function gstNotice(legacy) {
    const parts = [];
    if (!FirmService.businessState())
      parts.push(
        "Business State is not set (Settings → General). Every supply is treated as same-state, so tax shows as CGST + SGST.",
      );
    if (legacy > 0)
      parts.push(
        `${legacy} document${legacy > 1 ? "s were" : " was"} saved before GST breakup was recorded and ${legacy > 1 ? "are" : "is"} left out of these figures.`,
      );
    return parts.length
      ? `<div class="rc-card" style="padding:11px 14px;color:#8a5a00;background:#fff8e6;border-color:#f1dfae">${parts.map(esc).join("<br>")}</div>`
      : "";
  }
  const kpi = (l, v) => `<div class="rc-kpi"><span>${l}</span><strong>${money(v)}</strong></div>`;
  function invoiceRegister(kind) {
    const sale = kind === "sale",
      docs = gstDocs(sale ? "sale-invoices" : "purchase-bills"),
      withG = docs.filter((d) => d.gst),
      legacy = docs.length - withG.length;
    const T = { taxable: 0, cgst: 0, sgst: 0, igst: 0, tax: 0, value: 0 },
      byRate = {};
    const rows = withG.map((d) => {
      const g = d.gst,
        val = docTotal(d);
      T.taxable += g.taxable;
      T.cgst += g.cgst;
      T.sgst += g.sgst;
      T.igst += g.igst;
      T.tax += g.totalTax;
      T.value += val;
      g.lines.forEach((l) => {
        const a =
          byRate[l.rate] ||
          (byRate[l.rate] = { rate: l.rate, taxable: 0, cgst: 0, sgst: 0, igst: 0, tax: 0 });
        a.taxable += l.taxable;
        a.cgst += l.cgst;
        a.sgst += l.sgst;
        a.igst += l.igst;
        a.tax += l.tax;
      });
      const row = [
        esc(d.date || d.cells?.[0] || "—"),
        esc(docRef(d)),
        esc(d.party || "—"),
        esc(g.partyGstin || "—"),
      ];
      if (sale) row.push(g.partyGstin ? "B2B" : "B2C");
      row.push(
        esc(g.placeOfSupply || "—"),
        g.type === "inter" ? "Inter-state" : "Intra-state",
        money(g.taxable),
        money(g.cgst),
        money(g.sgst),
        money(g.igst),
        money(g.totalTax),
        money(val),
      );
      return row;
    });
    const heads = ["DATE", sale ? "INVOICE NO." : "BILL NO.", sale ? "PARTY" : "SUPPLIER", "GSTIN"];
    if (sale) heads.push("CATEGORY");
    heads.push(
      "PLACE OF SUPPLY",
      "SUPPLY",
      "TAXABLE VALUE",
      "CGST",
      "SGST",
      "IGST",
      sale ? "TOTAL TAX" : "TOTAL ITC",
      sale ? "INVOICE VALUE" : "BILL VALUE",
    );
    const rateRows = Object.values(byRate)
      .sort((a, b) => a.rate - b.rate)
      .map((a) => [
        a.rate + "%",
        money(a.taxable),
        money(a.cgst),
        money(a.sgst),
        money(a.igst),
        money(a.tax),
      ]);
    return (
      gstNotice(legacy) +
      `<div class="rc-kpis">${kpi("Taxable Value", T.taxable)}${kpi("CGST", T.cgst)}${kpi("SGST", T.sgst)}${kpi("IGST", T.igst)}${kpi(sale ? "Total Tax" : "Total ITC", T.tax)}</div>` +
      `<div class="rc-card"><div class="rc-card-head"><strong>${sale ? "Outward supplies — invoice-wise (B2B / B2C)" : "Inward supplies — bill-wise"}</strong><span style="margin-left:auto;color:#71847a">${withG.length} ${sale ? "invoices" : "bills"} · ${esc(vfActiveFirmName())}</span></div>${reportTable(heads, rows, "No " + (sale ? "invoices" : "bills") + " with GST details in the selected period.")}</div>` +
      `<div class="rc-card"><div class="rc-card-head"><strong>Rate-wise summary</strong></div>${reportTable(["GST RATE", "TAXABLE VALUE", "CGST", "SGST", "IGST", sale ? "TOTAL TAX" : "TOTAL ITC"], rateRows, "No data for the selected period.")}</div>` +
      `<div class="rc-summary"><span>Taxable: ${money(T.taxable)}</span><span>CGST: ${money(T.cgst)}</span><span>SGST: ${money(T.sgst)}</span><span>IGST: ${money(T.igst)}</span></div>`
    );
  }
  /* Output tax is set off against input credit in the statutory order:
    IGST credit → IGST, CGST, SGST;  CGST credit → CGST, IGST;  SGST credit → SGST, IGST. */
  function setOff(out, itc) {
    const liab = { igst: out.igst, cgst: out.cgst, sgst: out.sgst },
      cr = { igst: itc.igst, cgst: itc.cgst, sgst: itc.sgst },
      used = { igst: 0, cgst: 0, sgst: 0 };
    const pay = (credit, heads) =>
      heads.forEach((h) => {
        const x = Math.min(cr[credit], liab[h]);
        cr[credit] -= x;
        liab[h] -= x;
        used[h] += x;
      });
    pay("igst", ["igst", "cgst", "sgst"]);
    pay("cgst", ["cgst", "igst"]);
    pay("sgst", ["sgst", "igst"]);
    return { used, cash: liab, carry: cr };
  }
  function gstr3b() {
    const sales = gstDocs("sale-invoices"),
      purch = gstDocs("purchase-bills"),
      sg = sales.filter((d) => d.gst),
      pg = purch.filter((d) => d.gst),
      legacy = sales.length - sg.length + (purch.length - pg.length);
    const agg = (docs, pred) =>
      docs.reduce(
        (a, d) => {
          d.gst.lines.filter(pred).forEach((l) => {
            a.taxable += l.taxable;
            a.igst += l.igst;
            a.cgst += l.cgst;
            a.sgst += l.sgst;
          });
          return a;
        },
        { taxable: 0, igst: 0, cgst: 0, sgst: 0 },
      );
    const out = agg(sg, (l) => l.rate > 0),
      nil = agg(sg, (l) => !(l.rate > 0)),
      itc = agg(pg, (l) => l.rate > 0),
      so = setOff(out, itc);
    const t31 = reportTable(
      ["NATURE OF SUPPLIES", "TAXABLE VALUE", "IGST", "CGST", "SGST"],
      [
        [
          "(a) Outward taxable supplies (other than zero rated, nil rated and exempted)",
          money(out.taxable),
          money(out.igst),
          money(out.cgst),
          money(out.sgst),
        ],
        [
          "(c) Other outward supplies (nil rated, exempted)",
          money(nil.taxable),
          money(0),
          money(0),
          money(0),
        ],
      ],
    );
    const t4 = reportTable(
      ["DETAILS", "IGST", "CGST", "SGST"],
      [
        [
          "(5) All other ITC (from purchase bills)",
          money(itc.igst),
          money(itc.cgst),
          money(itc.sgst),
        ],
      ],
    );
    const heads = [
      ["IGST", "igst"],
      ["CGST", "cgst"],
      ["SGST", "sgst"],
    ];
    const t61 = reportTable(
      ["TAX HEAD", "OUTPUT TAX", "ITC UTILISED", "PAYABLE IN CASH", "ITC CARRIED FORWARD"],
      [
        ...heads.map(([l, k]) => [
          l,
          money(out[k]),
          money(so.used[k]),
          money(so.cash[k]),
          money(so.carry[k]),
        ]),
        [
          "<b>Total</b>",
          `<b>${money(out.igst + out.cgst + out.sgst)}</b>`,
          `<b>${money(so.used.igst + so.used.cgst + so.used.sgst)}</b>`,
          `<b>${money(so.cash.igst + so.cash.cgst + so.cash.sgst)}</b>`,
          `<b>${money(so.carry.igst + so.carry.cgst + so.carry.sgst)}</b>`,
        ],
      ],
    );
    const cashTotal = so.cash.igst + so.cash.cgst + so.cash.sgst;
    return (
      gstNotice(legacy) +
      `<div class="rc-kpis">${kpi("Output Tax", out.igst + out.cgst + out.sgst)}${kpi("Input Tax Credit", itc.igst + itc.cgst + itc.sgst)}${kpi("Net Tax Payable (Cash)", cashTotal)}</div>` +
      `<div class="rc-card"><div class="rc-card-head"><strong>3.1 Outward supplies</strong><span style="margin-left:auto;color:#71847a">${esc(vfActiveFirmName())}${FirmService.businessGstin() ? " · " + esc(FirmService.businessGstin()) : ""}</span></div>${t31}</div>` +
      `<div class="rc-card"><div class="rc-card-head"><strong>4. Eligible ITC</strong></div>${t4}</div>` +
      `<div class="rc-card"><div class="rc-card-head"><strong>6.1 Payment of tax</strong></div>${t61}</div>` +
      `<div class="rc-summary"><span>Net tax payable in cash: ${money(cashTotal)}</span></div>`
    );
  }
  const prevRenderReport = window.renderCurrentReport;
  window.renderCurrentReport = function () {
    const name = typeof currentReport !== "undefined" ? currentReport : "";
    if (name === "GSTR 1" || name === "GSTR 2" || name === "GSTR 3 B") {
      const box = by("reportContent");
      if (!box) return;
      box.innerHTML =
        name === "GSTR 1"
          ? invoiceRegister("sale")
          : name === "GSTR 2"
            ? invoiceRegister("purchase")
            : gstr3b();
      return;
    }
    return prevRenderReport && prevRenderReport.apply(this, arguments);
  };

  /* ---------------------------------------------------------------------
    3. Payment-In / Payment-Out: settle unpaid invoices / bills
    --------------------------------------------------------------------- */
  const PAY = {
    "payment-in": { doc: "sale-invoices", noun: "Invoice", art: "an invoice", verb: "received" },
    "payment-out": { doc: "purchase-bills", noun: "Bill", art: "a bill", verb: "paid" },
  };
  const sameName = (a, b) =>
    String(a || "")
      .trim()
      .toLowerCase() ===
    String(b || "")
      .trim()
      .toLowerCase();
  const findDoc = (docKey, id) =>
    (batchRows[docKey] || []).find((d) => String(d.id) === String(id));
  const unpaidDocs = (payKey, party) =>
    vfFirmRows(PAY[payKey].doc).filter(
      (d) =>
        sameName(d.party, party) && d.status !== "Cancelled" && docTotal(d) - docPaid(d) > 0.005,
    );

  function fillInvoices(key) {
    const m = PAY[key],
      sel = by("bmInvoice");
    if (!sel) return;
    if (vfStampRecords()) persistBatchRows();
    const party = (by("bmParty")?.value || "").trim(),
      docs = party ? unpaidDocs(key, party) : [],
      prev = sel.value;
    const first = !party
      ? `Select a party first`
      : docs.length
        ? `— Not linked to ${m.art} (on account) —`
        : `No unpaid ${m.noun.toLowerCase()}s for this party`;
    sel.innerHTML =
      `<option value="">${first}</option>` +
      docs
        .map(
          (d) =>
            `<option value="${esc(d.id)}">${esc(docRef(d))} · ${esc(d.date || "")} · Total ${money(docTotal(d))} · Due ${money(docTotal(d) - docPaid(d))}</option>`,
        )
        .join("");
    sel.disabled = !docs.length;
    if (prev && docs.some((d) => String(d.id) === prev)) sel.value = prev;
    refreshPicker(key);
  }
  function refreshPicker(key) {
    const m = PAY[key],
      sel = by("bmInvoice"),
      hint = by("bmInvoiceHint"),
      amt = by("bmAmount"),
      st = by("bmStatus");
    if (!sel || !hint) return;
    const doc = sel.value ? findDoc(m.doc, sel.value) : null;
    if (!doc) {
      if (st) st.disabled = false;
      hint.style.color = "#6f8094";
      hint.textContent =
        sel.options.length > 1 ? `Optional — pick one to mark it Paid or Partially Paid.` : "";
      return;
    }
    const total = docTotal(doc),
      paid = docPaid(doc),
      due = Math.max(0, total - paid),
      a = Number(amt?.value || 0),
      rem = due - a,
      bad = a > due + 0.005,
      next = rem <= 0.005 ? "Paid" : "Partially Paid";
    if (st) {
      st.value = next;
      st.disabled = true;
    }
    hint.style.color = bad ? "#c33" : "#176b55";
    hint.textContent = bad
      ? `Amount is more than the ₹ ${due.toFixed(2)} due on ${docRef(doc)}.`
      : `${docRef(doc)}: total ₹ ${total.toFixed(2)} · ${m.verb} ₹ ${paid.toFixed(2)} · due ₹ ${due.toFixed(2)}. After this payment → ${next}${rem > 0.005 ? ` (₹ ${rem.toFixed(2)} remaining)` : ""}.`;
  }
  const prevBatchAdd = window.batchAdd;
  window.batchAdd = function (key) {
    prevBatchAdd.apply(this, arguments);
    const m = PAY[key];
    if (!m || !by("bmParty")) return;
    by("bmParty")
      .closest("label")
      .insertAdjacentHTML(
        "afterend",
        `<label class="wide">Against ${m.noun} (unpaid)<select id="bmInvoice" disabled></select><small id="bmInvoiceHint" style="display:block;margin-top:5px;min-height:14px"></small></label>`,
      );
    const party = by("bmParty");
    ["input", "change"].forEach((ev) => party.addEventListener(ev, () => fillInvoices(key)));
    by("bmInvoice").addEventListener("change", () => {
      const d = findDoc(m.doc, by("bmInvoice").value);
      if (d) by("bmAmount").value = Math.max(0, docTotal(d) - docPaid(d)).toFixed(2); // default to the full due; edit for a part-payment
      refreshPicker(key);
    });
    by("bmAmount").addEventListener("input", () => refreshPicker(key));
    fillInvoices(key);
  };
  function applyAllocation(key, doc, pay, amount) {
    const total = docTotal(doc),
      paid = docPaid(doc) + amount,
      bal = Math.max(0, total - paid),
      status = bal < 0.005 ? "Paid" : "Partially Paid";
    doc.paid = Math.round(paid * 100) / 100;
    doc.status = status;
    if (Array.isArray(doc.cells)) {
      doc.cells[5] = "₹ " + paid.toFixed(2);
      doc.cells[6] = "₹ " + bal.toFixed(2);
      doc.cells[7] = status;
    }
    (doc.payments = doc.payments || []).push({
      paymentId: pay.id,
      type: key,
      date: pay.date,
      amount: amount,
      ref: pay.ref || "",
    });
    pay.invoiceId = doc.id;
    pay.invoiceRef = docRef(doc);
    pay.status = status;
    if (Array.isArray(pay.cells)) {
      const i = pay.cells.length - 1,
        old = String(pay.cells[i] || "").trim();
      pay.cells[i] = (old && old !== "—" ? old + " · " : "") + "Against " + docRef(doc);
    }
    return status;
  }
  const prevSaveModal = window.saveBatchModal;
  window.saveBatchModal = function () {
    const key = batchModalType,
      m = PAY[key],
      sel = by("bmInvoice");
    if (!m || !sel || !sel.value) return prevSaveModal.apply(this, arguments);
    const doc = findDoc(m.doc, sel.value),
      amount = Number(by("bmAmount")?.value || 0);
    if (!doc) {
      showToast("Selected " + m.noun.toLowerCase() + " was not found");
      return;
    }
    const due = Math.max(0, docTotal(doc) - docPaid(doc));
    if (amount > due + 0.005) {
      showToast("Amount exceeds the ₹ " + due.toFixed(2) + " due on " + docRef(doc));
      return;
    }
    const before = batchRows[key].length;
    prevSaveModal.apply(this, arguments);
    if (batchRows[key].length > before) {
      const pay = batchRows[key][before],
        status = applyAllocation(key, doc, pay, amount);
      persistBatchRows();
      if (activeBatchPage) renderBatchPage(activeBatchPage);
      window.vf6RefreshDashboard?.();
      showToast(docRef(doc) + " marked " + status);
    }
  };

  /* ---------------------------------------------------------------------
    4. Firms: sidebar company card, add / switch, firm-aware views
    --------------------------------------------------------------------- */
  const company = by("sidebar")?.querySelector(".company");
  function refreshCompanyCard() {
    if (!company) return;
    const label = company.querySelector(":scope>span:first-child");
    if (label) label.textContent = "✚\u3000" + vfActiveFirmName();
    company.title = "Switch firm or add a new firm";
  }
  window.vfFirmSyncActiveFromSettings = function (st) {
    const f = FirmService.active();
    if (!f || !st) return;
    const upd = FirmService.update(f.id, {
      name: (st.businessName || "").trim() || f.name,
      state: st.state ?? f.state,
      gstin: st.gstin ?? f.gstin,
      phone: st.phone ?? f.phone,
      email: st.email ?? f.email,
      address: st.address ?? f.address,
    });
    window.vf6ApplyFirmProfile?.(upd);
    refreshCompanyCard();
  };
  function applyActiveFirm() {
    window.vf6ApplyFirmProfile?.(FirmService.active());
    refreshCompanyCard();
  }
  window.openFirmModal = function () {
    const act = FirmService.activeId();
    const rows = FirmService.list()
      .map(
        (f) =>
          `<button type="button" class="vf-firm-row ${f.id === act ? "active" : ""}" onclick="vfSwitchFirm('${esc(f.id)}')"><span><b>${esc(f.name || "My Company")}</b><small>${esc([f.state, f.gstin].filter(Boolean).join(" · ") || "No state / GSTIN set")}</small></span>${f.id === act ? '<span class="vf-firm-badge">ACTIVE</span>' : '<span style="margin-left:auto;color:#176b55;font-weight:600">Switch ›</span>'}</button>`,
      )
      .join("");
    vf6Modal(
      `<h2>Your Firms</h2><div class="vf-firm-list">${rows}</div><h3 style="margin:0 0 10px;font-size:15px">Add a new firm</h3><div class="vf6-form-grid"><div class="vf6-field"><label class="vf6-label">Firm name</label><input class="vf6-input" id="vfNewFirmName" placeholder="e.g. Shree Traders"></div><div class="vf6-field"><label class="vf6-label">Business State</label><select class="vf6-select" id="vfNewFirmState">${vfStateOptions("")}</select></div><div class="vf6-field" style="grid-column:1/-1"><label class="vf6-label">GSTIN (optional)</label><input class="vf6-input" id="vfNewFirmGstin" placeholder="15-character GSTIN" maxlength="15"></div></div><div class="vf6-modal-foot"><button class="vf6-btn" onclick="vf6CloseModal()">Close</button><button class="vf6-btn primary" onclick="vfAddFirm()">Add &amp; Switch</button></div>`,
    );
    setTimeout(() => by("vfNewFirmName")?.focus(), 30);
  };
  function confirmDiscardDrafts() {
    const dirty =
      (typeof saleBills !== "undefined" && saleBills.some((b) => b.rows.length)) ||
      (typeof purchaseRows !== "undefined" && purchaseRows.length);
    if (!dirty) return true;
    if (
      !confirm(
        "You have an unsaved sale or purchase bill. Switching firms will discard it. Continue?",
      )
    )
      return false;
    saleBills = [{ id: 1, rows: [] }];
    activeSaleBill = 0;
    purchaseRows = [];
    return true;
  }
  window.vfSwitchFirm = function (id) {
    if (id === FirmService.activeId()) {
      vf6CloseModal();
      return;
    }
    if (!confirmDiscardDrafts()) return;
    FirmService.setActive(id);
    applyActiveFirm();
    vf6CloseModal();
    activeBatchPage = null;
    goPage("home");
    window.vf6RefreshDashboard?.();
    showToast("Switched to " + vfActiveFirmName());
  };
  window.vfAddFirm = function () {
    const name = (by("vfNewFirmName")?.value || "").trim(),
      state = by("vfNewFirmState")?.value || "",
      gstin = (by("vfNewFirmGstin")?.value || "").trim().toUpperCase();
    if (!name) return showToast("Enter a firm name");
    if (FirmService.list().some((f) => sameName(f.name, name)))
      return showToast("A firm with this name already exists");
    if (gstin && !/^\d{2}[A-Z0-9]{13}$/.test(gstin))
      return showToast("GSTIN should be 15 characters");
    if (!confirmDiscardDrafts()) return;
    const f = FirmService.add({ name, state, gstin });
    FirmService.setActive(f.id);
    applyActiveFirm();
    vf6CloseModal();
    activeBatchPage = null;
    goPage("home");
    window.vf6RefreshDashboard?.();
    showToast('Firm "' + f.name + '" added');
  };
  if (company) {
    company.setAttribute("role", "button");
    company.setAttribute("tabindex", "0");
    company.setAttribute("aria-haspopup", "dialog");
    company.addEventListener("click", (e) => {
      if (e.target.closest("#vfLogout")) return;
      window.openFirmModal();
    });
    company.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && !e.target.closest("#vfLogout")) {
        e.preventDefault();
        window.openFirmModal();
      }
    });
  }

  /* ---------------------------------------------------------------------
    Init: seed the first firm, tag legacy records, apply the active firm
    --------------------------------------------------------------------- */
  FirmService.ensureSeed();
  if (vfStampRecords(FirmService.defaultId())) persistBatchRows(); // legacy records → first firm
  applyActiveFirm();
  window.vf6RefreshDashboard?.();
  setTimeout(() => window.vf6RefreshDashboard?.(), 200);
})();
