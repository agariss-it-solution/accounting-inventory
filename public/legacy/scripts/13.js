/* ===== Shared billing entry logic (Sale + Purchase) ===== */
var bwPurchaseMin = 2;
const BW = {
  sale: {
    pre: "entry",
    body: "saleItemRows",
    tot: "sale",
    priceKey: "salePrice",
    unitFn: "setSaleUnit",
    search: "entryItemSearch",
    total: "entryTotal",
    rows: () => activeBill().rows,
    min: () => activeBill().minRows || 2,
    setMin: (v) => {
      activeBill().minRows = v;
    },
    render: () => renderEntryRows(),
    dedupe: true,
    prompt: "entryPrompt",
  },
  purchase: {
    pre: "purchase",
    body: "purchaseItemRows",
    tot: "purchase",
    priceKey: "purchasePrice",
    unitFn: "setPurchaseUnit",
    search: "purchaseItemSearch",
    total: "purchaseTotal",
    rows: () => purchaseRows,
    min: () => bwPurchaseMin,
    setMin: (v) => {
      bwPurchaseMin = v;
    },
    render: () => renderPurchaseRows(),
    dedupe: false,
    prompt: "purchasePrompt",
  },
};
const BW_TAX = [0, 0.25, 3, 5, 12, 18, 28];
const BW_STATES = [
  "Andhra Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Tamil Nadu",
  "Telangana",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
];
const bwEl = (id) => document.getElementById(id);
function bwRound(kind, t) {
  const on = bwEl(kind + "RoundOn")?.checked,
    r = on ? Math.round(t) : t,
    el = bwEl(kind + "RoundAmt");
  if (el) el.value = on && t > 0 ? (r - t >= 0 ? "+" : "") + (r - t).toFixed(2) : "";
  return r;
}
function bwFillStates() {
  ["entry", "purchase"].forEach((p) => {
    const s = bwEl(p + "State");
    if (s && s.options.length < 2)
      s.innerHTML =
        '<option value="">Select</option>' + BW_STATES.map((x) => `<option>${x}</option>`).join("");
  });
}
function bwFillParties() {
  ["entry", "purchase"].forEach((p) => {
    const l = bwEl(p + "PartyList");
    if (!l) return;
    const q = (bwEl(p + "PartyBtn")?.value || "").toLowerCase(),
      sel = bwEl(p + "Party")?.value;
    const list = partyData
      .map((x, i) => ({ x, i }))
      .filter(
        (o) =>
          !q ||
          o.x.name.toLowerCase() === String(sel || "").toLowerCase() ||
          o.x.name.toLowerCase().includes(q) ||
          String(o.x.phone || "").includes(q),
      );
    l.innerHTML =
      list
        .map(
          (o) =>
            `<div class="bw-opt" role="option" onmousedown="event.preventDefault();bwPickParty('${p}',${o.i})"><span>${escapeHtml(o.x.name)}</span><span>${Number(o.x.balance || 0)}</span></div>`,
        )
        .join("") || '<div class="bw-mh">No matching party</div>';
  });
}
function bwPartyOpen(p) {
  bwEl(p + "PartyWrap").classList.add("open");
  bwEl(p + "PartyMenu").classList.add("show");
  bwFillParties();
}
function bwPartyClose() {
  document.querySelectorAll(".bw-party.open").forEach((w) => {
    w.classList.remove("open");
    w.querySelector(".bw-menu").classList.remove("show");
  });
}
function bwPickParty(p, i) {
  const x = partyData[i];
  if (!x) return;
  const sel = bwEl(p + "Party");
  sel.value = x.name;
  sel.dispatchEvent(new Event("change"));
  bwEl(p + "PartyBtn").value = x.name;
  bwEl(p + "Phone").value = x.phone || "";
  const st = typeof vfPartyState === "function" ? vfPartyState(x.name) : "";
  if (st && [...bwEl(p + "State").options].some((o) => o.value === st))
    bwEl(p + "State").value = st;
  bwPartyClose();
}
function bwAddParty() {
  bwPartyClose();
  const m = bwEl("partyModal");
  if (m) m.style.zIndex = 130;
  openPartyModal();
}
function bwAddItem() {
  const e = bwEl("itemEditor");
  if (e) e.style.zIndex = 130;
  openItemEditor();
}
function bwToggle(p) {
  const s = bwEl(p + "Switch");
  s.setAttribute("aria-checked", s.getAttribute("aria-checked") !== "true");
  bwSync(p);
}
function bwSync(p) {
  const cash = bwEl(p + "Switch")?.getAttribute("aria-checked") === "true",
    sale = p === "entry",
    sel = sale
      ? bwEl("entryPaymentMode")
      : document.querySelector("#purchaseEntry .b-payment-grid select"),
    paid = bwEl(sale ? "entryReceived" : "purchasePaid"),
    tot =
      parseFloat(
        String(bwEl(sale ? "entryTotal" : "purchaseTotal")?.textContent || "").replace(
          /[^\d.-]/g,
          "",
        ),
      ) || 0;
  if (sel) sel.value = cash ? "Cash" : "Credit";
  if (paid) paid.value = cash ? tot.toFixed(2) : 0;
}
function bwOpened(k) {
  if (k === "sale") {
    bwEl("entryInvNo").value = (batchRows["sale-invoices"] || []).length + 1;
  } else {
    bwEl("supplierInvoice").placeholder = "PB-" + ((batchRows["purchase-bills"] || []).length + 1);
  }
  bwFillStates();
  bwFillParties();
}
function bwTaxOpts(cur) {
  const l = BW_TAX.includes(Number(cur)) ? BW_TAX : [...BW_TAX, Number(cur)].sort((a, b) => a - b);
  return l
    .map((v) => `<option value="${v}" ${v === Number(cur || 0) ? "selected" : ""}>${v}%</option>`)
    .join("");
}
function bwTools(k, n) {
  return `<span class="bw-idx">${n}</span><div class="bw-tools"><svg class="bw-grip"><use href="#bw-i-grip"/></svg><button type="button" class="bw-del" aria-label="Delete row" onclick="bwDel('${k}',${n - 1})"><svg><use href="#bw-i-trash"/></svg></button><span>${n}</span></div>`;
}
function bwRender(k) {
  const c = BW[k],
    rows = c.rows(),
    total = Math.max(rows.length + 1, c.min());
  let h = "",
    tq = 0,
    td = 0,
    tt = 0,
    ta = 0;
  rows.forEach((r, i) => {
    const g = r.qty * r.price,
      disc = Number(r.discount || 0),
      taxable = Math.max(0, g - disc),
      tax = (taxable * Number(r.taxRate || 0)) / 100,
      amt = taxable + tax,
      dp = g > 0 && disc > 0 ? vfRound((disc / g) * 100, 100) : "";
    tq += Number(r.qty || 0);
    td += disc;
    tt += tax;
    ta += amt;
    const set = (key) => `onchange="bwSet('${k}',${i},'${key}',this.value)"`;
    h += `<tr><td class="bw-num">${bwTools(k, i + 1)}</td><td><input value="${escapeHtml(r.name)}" ${set("name")} aria-label="Item"></td><td><input type="number" min="0" step=".01" value="${r.qty}" ${set("qty")} aria-label="Quantity"></td><td>${vfUnitSelect(r, i, c.unitFn)}</td><td class="bw-r"><input class="price-input" type="number" min="0" step=".01" value="${r.price}" ${set("price")} aria-label="Price per unit"></td><td class="bw-r"><input type="number" min="0" step=".01" value="${dp}" ${set("dp")} aria-label="Discount percent"></td><td class="bw-r"><input type="number" min="0" step=".01" value="${disc || ""}" ${set("discount")} aria-label="Discount amount"></td><td><select ${set("taxRate")} aria-label="Tax percent">${bwTaxOpts(r.taxRate)}</select></td><td class="bw-r"><input readonly tabindex="-1" value="${tax > 0 ? tax.toFixed(2) : ""}" aria-label="Tax amount"></td><td class="bw-r"><input readonly tabindex="-1" value="${amt.toFixed(2)}" aria-label="Amount"></td></tr>`;
  });
  for (let n = rows.length + 1; n <= total; n++) {
    const first = n === rows.length + 1;
    h += `<tr class="bw-blank"><td class="bw-num">${bwTools(k, n)}</td><td><input class="bw-new" ${first ? `id="${c.search}"` : ""} autocomplete="off" aria-label="Item" onfocus="bwMenu('${k}',this)" oninput="bwMenu('${k}',this)" onkeydown="bwKey(event,'${k}',this)" onblur="bwHide(this)"><div class="bw-menu bw-item-menu"></div></td><td><input disabled></td><td><select disabled><option>NONE</option></select></td><td><input disabled></td><td><input disabled></td><td><input disabled></td><td><select disabled><option>Select</option></select></td><td><input disabled></td><td><input disabled></td></tr>`;
  }
  bwEl(c.body).innerHTML = h;
  const f = (v) => Math.round(v * 100) / 100;
  bwEl(c.tot + "TQty").textContent = f(tq);
  bwEl(c.tot + "TDisc").textContent = f(td);
  bwEl(c.tot + "TTax").textContent = f(tt);
  bwEl(c.tot + "TAmt").textContent = f(ta);
  const cnt = bwEl(c.pre + "Count");
  if (cnt && k === "purchase") cnt.textContent = `Items: ${rows.length}, Quantity: ${f(tq)}`;
}
function bwSet(k, i, key, v) {
  const r = BW[k].rows()[i];
  if (!r) return;
  if (key === "name") {
    r.name = v;
    return;
  }
  const n = Math.max(0, Number(v) || 0);
  if (key === "dp") {
    const g = r.qty * r.price;
    r.discount = Math.min(g, vfRound((g * n) / 100, 100));
  } else if (key === "discount") r.discount = Math.min(n, r.qty * r.price || n);
  else r[key] = n;
  BW[k].render();
}
function bwDel(k, i) {
  const rows = BW[k].rows();
  if (i < rows.length) rows.splice(i, 1);
  else if (BW[k].min() > 2) BW[k].setMin(BW[k].min() - 1);
  BW[k].render();
}
function bwAddRow(k) {
  BW[k].setMin(Math.max(BW[k].rows().length + 1, BW[k].min()) + 1);
  BW[k].render();
  const l = document.querySelectorAll("#" + BW[k].body + " .bw-new");
  l[l.length - 1]?.focus();
}
function bwMenu(k, inp) {
  const m = inp.parentElement.querySelector(".bw-menu"),
    q = inp.value.trim().toLowerCase(),
    b = inp.getBoundingClientRect();
  const list = itemData
    .filter(
      (x) =>
        !q ||
        [x.name, x.code, x.barcode].some((v) =>
          String(v || "")
            .toLowerCase()
            .includes(q),
        ),
    )
    .slice(0, 8);
  m.innerHTML =
    `<div class="bw-mh"><button type="button" class="bw-add" onmousedown="event.preventDefault();bwAddItem()"><svg><use href="#bw-i-plus"/></svg>Add Item</button><span>SALE PRICE</span><span>PURCHASE PRICE</span><span>STOCK</span></div>` +
    list
      .map(
        (x) =>
          `<div class="bw-opt" onmousedown="event.preventDefault();bwPick('${k}','${String(x.id).replace(/'/g, "\\'")}')"><span>${escapeHtml(x.name)}</span><span>${Number(x.salePrice || 0)}</span><span>${Number(x.purchasePrice || 0)}</span><span style="color:${Number(x.stock || 0) > 0 ? "#2e7d32" : "#e53935"}">${x.type === "Service" ? "—" : Number(x.stock || 0)}</span></div>`,
      )
      .join("");
  m.style.left = b.left + "px";
  m.style.top = b.bottom - 1 + "px";
  m.style.width = Math.min(640, window.innerWidth - b.left - 12) + "px";
  m.classList.add("show");
}
function bwHide(inp) {
  setTimeout(() => inp.parentElement?.querySelector(".bw-menu")?.classList.remove("show"), 150);
}
function bwKey(e, k, inp) {
  if (e.key === "Enter") {
    e.preventDefault();
    bwAdd(k, inp.value);
  } else if (e.key === "Escape") inp.blur();
}
function bwPick(k, id) {
  const it = itemData.find((x) => String(x.id) === String(id));
  if (it) bwAdd(k, it.name, it);
}
function bwAdd(k, qArg, pre) {
  const c = BW[k],
    q = String(qArg || "").trim();
  if (!q) {
    showToast("Scan or enter an item name, code or barcode");
    return;
  }
  const lq = q.toLowerCase(),
    has = (x) => [x.name, x.code, x.barcode].some((v) => String(v || "").toLowerCase() === lq),
    found =
      pre ||
      itemData.find(has) ||
      itemData.find((x) =>
        [x.name, x.code, x.barcode].some((v) =>
          String(v || "")
            .toLowerCase()
            .includes(lq),
        ),
      ),
    rows = c.rows();
  if (c.dedupe) {
    const dup = rows.findIndex((r) =>
      found
        ? r.itemId === found.id
        : String(r.name || "").toLowerCase() === lq ||
          (r.code && String(r.code).toLowerCase() === lq),
    );
    if (dup >= 0) {
      rows[dup].qty = vfRound(Number(rows[dup].qty || 0) + 1);
      c.render();
      showToast(rows[dup].name + " quantity: " + rows[dup].qty);
      bwEl(c.search)?.focus();
      return;
    }
  }
  rows.push(
    found
      ? vfItemRow(found, c.priceKey)
      : k === "sale"
        ? { code: "", name: q, qty: 1, unit: "Pcs", price: 0, discount: 0, taxRate: 0 }
        : { name: q, qty: 1, unit: "Pcs", price: 0, discount: 0, taxRate: 0 },
  );
  c.render();
  const pr = [...document.querySelectorAll("#" + c.body + " tr:not(.bw-blank) .price-input")];
  pr[pr.length - 1]?.focus();
}
function bwTabsHtml() {
  return `<button type="button" class="bw-icon" onclick="newSaleTab()" aria-label="New bill"><svg><use href="#bw-i-plus"/></svg></button>`;
}
document.addEventListener("click", (e) => {
  if (!e.target.closest(".bw-party")) bwPartyClose();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") bwPartyClose();
});
document.addEventListener(
  "scroll",
  () => document.querySelectorAll(".bw-item-menu.show").forEach((m) => m.classList.remove("show")),
  true,
);
document.addEventListener("DOMContentLoaded", () => {
  bwFillStates();
});
bwFillStates();
/* Hook into the existing entry functions (runs last, wraps what earlier scripts defined) */
(function () {
  const rc = window.recalcEntry;
  window.recalcEntry = function () {
    rc && rc.apply(this, arguments);
    bwSync("entry");
  };
  const rp = window.renderPurchaseRows;
  window.renderPurchaseRows = function () {
    rp && rp.apply(this, arguments);
    bwSync("purchase");
  };
  const sp = window.saveParty;
  if (sp)
    window.saveParty = function () {
      const r = sp.apply(this, arguments);
      try {
        populateEntryParties();
      } catch (_) {}
      return r;
    };
})();
