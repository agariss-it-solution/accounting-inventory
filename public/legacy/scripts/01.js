/* =========================================================================
   Agariss Bill Desk core: firms (firmId) + GST helpers.
   Loaded before the feature scripts; everything here is resolved lazily at
   call time, so it is safe to reference globals defined further down.
   ========================================================================= */

/* ---- Indian states / UTs with GST state codes ---- */
const VF_GST_STATES = [
  ["01", "Jammu & Kashmir"],
  ["02", "Himachal Pradesh"],
  ["03", "Punjab"],
  ["04", "Chandigarh"],
  ["05", "Uttarakhand"],
  ["06", "Haryana"],
  ["07", "Delhi"],
  ["08", "Rajasthan"],
  ["09", "Uttar Pradesh"],
  ["10", "Bihar"],
  ["11", "Sikkim"],
  ["12", "Arunachal Pradesh"],
  ["13", "Nagaland"],
  ["14", "Manipur"],
  ["15", "Mizoram"],
  ["16", "Tripura"],
  ["17", "Meghalaya"],
  ["18", "Assam"],
  ["19", "West Bengal"],
  ["20", "Jharkhand"],
  ["21", "Odisha"],
  ["22", "Chhattisgarh"],
  ["23", "Madhya Pradesh"],
  ["24", "Gujarat"],
  ["26", "Dadra & Nagar Haveli and Daman & Diu"],
  ["27", "Maharashtra"],
  ["29", "Karnataka"],
  ["30", "Goa"],
  ["31", "Lakshadweep"],
  ["32", "Kerala"],
  ["33", "Tamil Nadu"],
  ["34", "Puducherry"],
  ["35", "Andaman & Nicobar Islands"],
  ["36", "Telangana"],
  ["37", "Andhra Pradesh"],
  ["38", "Ladakh"],
];
const VF_STATE_NAMES = VF_GST_STATES.map((s) => s[1]).sort((a, b) => a.localeCompare(b));
function vfStateOptions(selected, placeholder = "Select State") {
  return (
    `<option value="">${placeholder}</option>` +
    VF_STATE_NAMES.map(
      (s) =>
        `<option value="${escapeHtml(s)}"${vfNormState(s) === vfNormState(selected) ? " selected" : ""}>${escapeHtml(s)}</option>`,
    ).join("")
  );
}
function vfNormState(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/\s+/g, " ")
    .trim();
}
function vfStateFromGstin(g) {
  const m = String(g || "")
    .trim()
    .match(/^(\d{2})/);
  if (!m) return "";
  const code = m[1] === "25" ? "26" : m[1];
  return (VF_GST_STATES.find((s) => s[0] === code) || [])[1] || "";
}

/* ---- Firms. Every transaction / cash entry / ledger entry carries a firmId.
        Records saved before firms existed have no firmId and belong to the first firm. ---- */
const FirmService = (() => {
  const newId = () => "firm_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const api = {
    list() {
      const a = DataService.firms.load();
      return Array.isArray(a) ? a : [];
    },
    defaultId() {
      return api.list()[0]?.id || "firm_1";
    },
    activeId() {
      const id = DataService.activeFirm.load(),
        l = api.list();
      return l.some((f) => f.id === id) ? id : l[0]?.id || "firm_1";
    },
    active() {
      const id = api.activeId();
      return api.list().find((f) => f.id === id) || null;
    },
    name() {
      return api.active()?.name || "My Company";
    },
    businessState() {
      const f = api.active();
      return f ? f.state || vfStateFromGstin(f.gstin) || "" : "";
    },
    businessGstin() {
      return api.active()?.gstin || "";
    },
    ensureSeed() {
      let l = api.list();
      if (!l.length) {
        const st = DataService.settings.load();
        l = [
          {
            id: "firm_1",
            name: (st.businessName || "").trim(),
            state: st.state || "",
            gstin: st.gstin || "",
            phone: st.phone || "",
            email: st.email || "",
            address: st.address || "",
            createdAt: Date.now(),
          },
        ];
        DataService.firms.save(l);
        DataService.activeFirm.save("firm_1");
      }
      return l;
    },
    add(data) {
      const l = api.list(),
        f = {
          id: newId(),
          name: String(data.name || "").trim(),
          state: data.state || "",
          gstin: String(data.gstin || "")
            .trim()
            .toUpperCase(),
          phone: "",
          email: "",
          address: "",
          createdAt: Date.now(),
        };
      l.push(f);
      DataService.firms.save(l);
      return f;
    },
    update(id, patch) {
      const l = api.list(),
        f = l.find((x) => x.id === id);
      if (!f) return null;
      Object.assign(f, patch);
      DataService.firms.save(l);
      return f;
    },
    setActive(id) {
      if (api.list().some((f) => f.id === id)) DataService.activeFirm.save(id);
    },
  };
  return api;
})();
window.FirmService = FirmService;
function vfActiveFirmId() {
  return FirmService.activeId();
}
function vfActiveFirmName() {
  return FirmService.name();
}
function vfInActiveFirm(r) {
  return !!r && (r.firmId || FirmService.defaultId()) === FirmService.activeId();
}
function vfFirmRows(key) {
  return (
    typeof batchRows !== "undefined" && Array.isArray(batchRows[key]) ? batchRows[key] : []
  ).filter(vfInActiveFirm);
}
/* Gives every transaction record an id, and a firmId when it has none. */
function vfStampRecords(firmId) {
  if (typeof batchRows === "undefined") return false;
  const fid = firmId || FirmService.activeId();
  let changed = false;
  Object.keys(batchRows).forEach((k) => {
    if (!Array.isArray(batchRows[k])) return;
    batchRows[k].forEach((r) => {
      if (!r || typeof r !== "object") return;
      if (r.id === undefined || r.id === null || r.id === "") {
        r.id = Date.now() * 1000 + Math.floor(Math.random() * 1000);
        changed = true;
      }
      if (!r.firmId) {
        r.firmId = fid;
        changed = true;
      }
    });
  });
  return changed;
}
/* Opening cash is kept per firm; the legacy single `opening` value belongs to the first firm. */
function vfCashOpening(cash) {
  const c = cash || {},
    id = FirmService.activeId();
  if (c.openings && Object.prototype.hasOwnProperty.call(c.openings, id))
    return Number(c.openings[id]) || 0;
  return id === FirmService.defaultId() ? Number(c.opening) || 0 : 0;
}
function vfSetCashOpening(cash, v) {
  const id = FirmService.activeId(),
    x = Number(v) || 0;
  cash.openings = cash.openings || {};
  cash.openings[id] = x;
  if (id === FirmService.defaultId()) cash.opening = x;
}
/* Receivable / payable for the active firm, from firm-tagged party-ledger entries.
   A party's opening balance counts toward the firm that created the party. */
function vfFirmPartyTotals() {
  const num = (v) => Number(String(v ?? "").replace(/[^0-9.-]/g, "")) || 0,
    def = FirmService.defaultId(),
    fid = FirmService.activeId();
  let receivable = 0,
    payable = 0;
  (typeof partyData !== "undefined" ? partyData : []).forEach((p) => {
    const entries = Array.isArray(p.transactions) ? p.transactions : [],
      signed = (e) => num(e.debit) - num(e.credit);
    const all = entries.reduce((s, e) => s + signed(e), 0),
      opening = Math.round((num(p.balance) - all) * 100) / 100;
    let bal = entries.filter((e) => (e.firmId || def) === fid).reduce((s, e) => s + signed(e), 0);
    if ((p.firmId || def) === fid) bal += opening;
    if (bal > 0.004) receivable += bal;
    else if (bal < -0.004) payable += -bal;
  });
  return { receivable, payable };
}

/* ---- GST: CGST+SGST (same state) or IGST (different state) ---- */
function vfFindParty(name) {
  const k = String(name || "")
    .trim()
    .toLowerCase();
  if (!k || typeof partyData === "undefined") return null;
  return (
    partyData.find(
      (p) =>
        String(p.name || "")
          .trim()
          .toLowerCase() === k,
    ) || null
  );
}
function vfPartyState(name) {
  const p = vfFindParty(name);
  return p ? p.state || vfStateFromGstin(p.gstin) || "" : "";
}
/* 'inter' only when both states are known and differ; otherwise treated as intra-state. */
function vfSupplyType(partyName) {
  const b = FirmService.businessState(),
    p = vfPartyState(partyName);
  return b && p && vfNormState(b) !== vfNormState(p) ? "inter" : "intra";
}
function vfBuildGst(rows, partyName) {
  const type = vfSupplyType(partyName),
    party = vfFindParty(partyName),
    q4 = (v) => Math.round(v * 10000) / 10000;
  const lines = (rows || []).map((r) => {
    const qty = Number(r.qty) || 0,
      taxable = Math.max(0, qty * (Number(r.price) || 0) - (Number(r.discount) || 0)),
      rate = Number(r.taxRate) || 0,
      tax = (taxable * rate) / 100;
    const it = (typeof itemData !== "undefined" ? itemData : []).find((x) => x.id === r.itemId);
    return {
      name: r.name || "",
      hsn: it?.hsn || "",
      qty,
      unit: r.unit || "",
      taxable: q4(taxable),
      rate,
      cgst: type === "intra" ? q4(tax / 2) : 0,
      sgst: type === "intra" ? q4(tax / 2) : 0,
      igst: type === "inter" ? q4(tax) : 0,
      tax: q4(tax),
    };
  });
  const sum = (k) => q4(lines.reduce((s, l) => s + l[k], 0)),
    pState = vfPartyState(partyName),
    bState = FirmService.businessState();
  return {
    type,
    businessState: bState,
    partyState: pState,
    placeOfSupply: pState || bState,
    partyGstin: party?.gstin || "",
    businessGstin: FirmService.businessGstin(),
    taxable: sum("taxable"),
    cgst: sum("cgst"),
    sgst: sum("sgst"),
    igst: sum("igst"),
    totalTax: sum("tax"),
    lines,
  };
}
/* Tax cell for the invoice item grid — keeps the existing column, adds the split underneath. */
function vfTaxCell(r, partySelectId) {
  const taxable = Math.max(0, r.qty * r.price - r.discount),
    rate = Number(r.taxRate || 0),
    tax = (taxable * rate) / 100,
    head = "₹ " + tax.toFixed(2);
  if (!(rate > 0)) return head;
  const type = vfSupplyType(document.getElementById(partySelectId)?.value || ""),
    h = +(rate / 2).toFixed(2);
  const detail =
    type === "inter"
      ? `IGST ${rate}% · ₹ ${tax.toFixed(2)}`
      : `CGST ${h}% · ₹ ${(tax / 2).toFixed(2)}<br>SGST ${h}% · ₹ ${(tax / 2).toFixed(2)}`;
  return `${head}<small style="display:block;margin-top:2px;color:#6b7f75;font-size:10.5px;line-height:1.35;white-space:nowrap">${detail}</small>`;
}
function vfTaxLineHtml(l, type) {
  if (!l || !(l.rate > 0)) return "";
  const split =
    type === "inter"
      ? `IGST ${l.igst.toFixed(2)}`
      : `CGST ${l.cgst.toFixed(2)} + SGST ${l.sgst.toFixed(2)}`;
  return `<br><small style="color:#555">${l.hsn ? "HSN " + escapeHtml(l.hsn) + " · " : ""}GST ${l.rate}%: ${split}</small>`;
}
function vfTaxTotalsHtml(g) {
  if (!(g.totalTax > 0)) return "";
  return g.type === "inter"
    ? `IGST: ₹ ${g.igst.toFixed(2)}<br>`
    : `CGST: ₹ ${g.cgst.toFixed(2)}<br>SGST: ₹ ${g.sgst.toFixed(2)}<br>`;
}
function vfBizHeaderHtml() {
  const bits = [];
  if (FirmService.businessGstin()) bits.push("GSTIN: " + escapeHtml(FirmService.businessGstin()));
  if (FirmService.businessState()) bits.push("State: " + escapeHtml(FirmService.businessState()));
  return bits.length
    ? `<div style="text-align:center;font-size:11px">${bits.join(" · ")}</div>`
    : "";
}
