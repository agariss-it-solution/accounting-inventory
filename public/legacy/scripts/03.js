const partyData = (() => {
  let a = [];
  try {
    a = DataService.get("vyaparflow_parties", JSON.parse("null")) || [];
  } catch {}
  if (!a.length)
    a = [
      {
        id: 1,
        name: "bhu",
        phone: "",
        email: "",
        gstin: "",
        state: "",
        address: "",
        balance: 0,
        status: "Inactive",
        transactions: [],
      },
    ];
  return a.map((p, i) => ({
    ...p,
    id: p.id ?? Date.now() + i,
    name: String(p.name || "Unnamed Party"),
    phone: String(p.phone || ""),
    balance: Number(p.balance || 0),
    transactions: Array.isArray(p.transactions) ? p.transactions : [],
  }));
})();
let selectedPartyId = 1,
  editingPartyId = null;
function goPage(page) {
  if (window.batchTypes && window.batchTypes[page]) {
    openBatchPage(page);
    return;
  }
  document.getElementById("itemsWorkspace")?.classList.remove("active");
  document.getElementById("itemEditor")?.classList.remove("active");
  document.getElementById("batchWorkspace")?.classList.remove("active");
  document.getElementById("saleEntry")?.classList.remove("active");
  document.getElementById("purchaseEntry")?.classList.remove("active");
  document.querySelectorAll(".page-view").forEach((p) => p.classList.remove("active"));
  document.getElementById("partiesPage").classList.toggle("active", page === "parties");
  document.getElementById("whatsappPage").classList.toggle("active", page === "whatsapp");
  document.getElementById("reportsPage")?.classList.remove("active");
  document.querySelector(".dashboard").style.display = page === "home" ? "grid" : "none";
  if (page === "home") {
    document.getElementById("partiesPage").classList.remove("active");
    document.getElementById("whatsappPage").classList.remove("active");
  }
  document
    .querySelectorAll(".subnav a[data-page]")
    .forEach((a) => (a.style.color = a.dataset.page === page ? "#fff" : ""));
  if (page === "parties") {
    renderPartyList();
    renderTransactions();
  }
}
document.querySelectorAll(".subnav a[data-page]").forEach((a) =>
  a.addEventListener("click", (e) => {
    e.preventDefault();
    goPage(a.dataset.page);
  }),
);
document.querySelectorAll(".nav-item").forEach((a) => {
  if (a.textContent.includes("Home")) a.addEventListener("click", () => goPage("home"));
});
function persistParties() {
  DataService.set("vyaparflow_parties", partyData);
}
function renderPartyList() {
  const q = (document.getElementById("partySearch")?.value || "").toLowerCase();
  const list = document.getElementById("partyList");
  if (!list) return;
  list.innerHTML =
    partyData
      .filter(
        (p) =>
          String(p.name || "")
            .toLowerCase()
            .includes(q) ||
          String(p.phone || "").includes(q) ||
          String(p.email || "")
            .toLowerCase()
            .includes(q),
      )
      .map(
        (p) =>
          `<button class="party-row ${p.id === selectedPartyId ? "selected" : ""}" onclick="selectParty(${p.id})"><span>${escapeHtml(p.name)}</span><span class="balance">${Number(p.balance || 0).toFixed(2)}</span></button>`,
      )
      .join("") || '<div class="empty-transactions">No parties found.</div>';
}
function selectParty(id) {
  selectedPartyId = id;
  renderPartyList();
  renderTransactions();
}
function renderTransactions() {
  const p = partyData.find((x) => x.id === selectedPartyId);
  if (!p) return;
  document.getElementById("selectedPartyName").textContent = p.name;
  document.getElementById("partyState").textContent = p.status || "Inactive";
  const rows = document.getElementById("transactionRows");
  if (!p.transactions.length) {
    rows.innerHTML =
      '<tr><td colspan="7" class="empty-transactions">No transactions found for this party.</td></tr>';
    return;
  }
  rows.innerHTML = p.transactions
    .map(
      (t) =>
        `<tr><td>${t.date}</td><td>${t.type}</td><td>${t.invoice}</td><td>${t.debit || "—"}</td><td>${t.credit || "—"}</td><td>${t.balance || "0.00"}</td><td><span class="status-pill">${t.status || "Recorded"}</span></td></tr>`,
    )
    .join("");
  filterTransactions();
}
function openPartyModal(id = null) {
  editingPartyId = id;
  const p = id ? partyData.find((x) => x.id === id) : null;
  document.getElementById("partyModalTitle").textContent = p ? "Edit Party" : "Add Party";
  const map = {
    fName: "name",
    fPhone: "phone",
    fEmail: "email",
    fGstin: "gstin",
    fState: "state",
    fAddress: "address",
    fBalance: "balance",
  };
  Object.entries(map).forEach(
    ([field, key]) => (document.getElementById(field).value = p?.[key] ?? ""),
  );
  const extraMap = {
    fTreatment: "treatment",
    fCity: "city",
    fPin: "pin",
    fShipping: "shipping",
    fCreditDays: "creditDays",
    fCreditLimit: "creditLimit",
    fGroup: "group",
    fOpeningDate: "openingDate",
    fExtra1: "extra1",
    fExtra2: "extra2",
    fNotes: "notes",
  };
  Object.entries(extraMap).forEach(([id, key]) => {
    const el = document.getElementById(id);
    if (el) el.value = p?.[key] ?? "";
  });
  document.getElementById("fBalanceType").value = p?.balanceType || "To Receive";
  document.getElementById("sameShipping").checked = p?.sameShipping !== false;
  toggleShipping();
  document.querySelectorAll(".party-tab").forEach((b, i) => b.classList.toggle("active", i === 0));
  document.querySelectorAll(".tab-panel").forEach((b, i) => b.classList.toggle("active", i === 0));
  document.getElementById("partyModal").classList.add("show");
}
function editSelectedParty() {
  if (selectedPartyId) openPartyModal(selectedPartyId);
}
function closePartyModal() {
  document.getElementById("partyModal").classList.remove("show");
}
function saveParty(andNew) {
  const name = document.getElementById("fName").value.trim();
  if (!name) {
    showToast("Party name is required");
    document.getElementById("fName").focus();
    return;
  }
  const oldParty = editingPartyId ? partyData.find((x) => x.id === editingPartyId) : null;
  const p = {
    ...(oldParty || {}),
    name,
    phone: document.getElementById("fPhone").value,
    email: document.getElementById("fEmail").value,
    treatment: document.getElementById("fTreatment").value,
    gstin: document.getElementById("fGstin").value,
    state: document.getElementById("fState").value,
    address: document.getElementById("fAddress").value,
    city: document.getElementById("fCity").value,
    pin: document.getElementById("fPin").value,
    shipping: document.getElementById("fShipping").value,
    balance: Number(document.getElementById("fBalance").value || 0),
    balanceType: document.getElementById("fBalanceType").value,
    creditDays: document.getElementById("fCreditDays").value,
    creditLimit: Number(document.getElementById("fCreditLimit").value || 0),
    group: document.getElementById("fGroup").value,
    openingDate: document.getElementById("fOpeningDate").value,
    extra1: document.getElementById("fExtra1").value,
    extra2: document.getElementById("fExtra2").value,
    notes: document.getElementById("fNotes").value,
    status: oldParty?.status || "Inactive",
    transactions: oldParty?.transactions || [],
    sameShipping: document.getElementById("sameShipping").checked,
  };
  if (editingPartyId) {
    const old = partyData.find((x) => x.id === editingPartyId);
    Object.assign(old, p);
    selectedPartyId = old.id;
  } else {
    p.id = Date.now();
    p.firmId = vfActiveFirmId();
    partyData.push(p);
    selectedPartyId = p.id;
  }
  persistParties();
  renderPartyList();
  renderTransactions();
  showToast(editingPartyId ? "Party updated" : "Party added");
  if (andNew) {
    editingPartyId = null;
    openPartyModal();
  } else closePartyModal();
}
function toggleTransactionSearch() {
  const el = document.getElementById("transactionSearch");
  el.style.display = el.style.display === "none" ? "block" : "none";
  if (el.style.display === "block") el.focus();
  else {
    el.value = "";
    filterTransactions();
  }
}
function filterTransactions() {
  const q = (document.getElementById("transactionSearch")?.value || "").toLowerCase();
  document
    .querySelectorAll("#transactionRows tr")
    .forEach(
      (row) => (row.style.display = row.textContent.toLowerCase().includes(q) ? "" : "none"),
    );
}
function exportTransactions() {
  const p = partyData.find((x) => x.id === selectedPartyId);
  if (!p) return;
  const header = [
    "Date",
    "Transaction Type",
    "Invoice No.",
    "Debit",
    "Credit",
    "Balance",
    "Status",
  ];
  const lines = [
    header,
    ...p.transactions.map((t) => [
      t.date,
      t.type,
      t.invoice,
      t.debit,
      t.credit,
      t.balance,
      t.status,
    ]),
  ]
    .map((r) => r.map((v) => '"' + String(v ?? "").replaceAll('"', '""') + '"').join(","))
    .join("\n");
  const blob = new Blob([lines], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = (p.name.replace(/\W+/g, "_") || "party") + "_transactions.csv";
  a.click();
  URL.revokeObjectURL(a.href);
  showToast("Transactions exported");
}
function showColumnFilter(btn, label) {
  const pop = document.getElementById("columnFilter");
  const rect = btn.getBoundingClientRect();
  pop.style.display = "block";
  pop.style.position = "fixed";
  pop.style.top = rect.bottom + 5 + "px";
  pop.style.left = Math.min(rect.left, innerWidth - 190) + "px";
  pop.innerHTML = `<b>Filter ${label}</b><label><input type="checkbox" checked> All values</label><label><input type="checkbox"> Has value</label><label><input type="checkbox"> Is empty</label><button onclick="document.getElementById('columnFilter').style.display='none'">Apply</button>`;
}
document.addEventListener("click", (e) => {
  if (!e.target.closest(".table-filter") && !e.target.closest("#columnFilter"))
    document.getElementById("columnFilter")?.style.setProperty("display", "none");
});
document.querySelectorAll(".party-tab").forEach((btn) =>
  btn.addEventListener("click", () => {
    document.querySelectorAll(".party-tab").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById("tab-" + btn.dataset.tab).classList.add("active");
  }),
);
document.getElementById("sameShipping").addEventListener("change", toggleShipping);
function toggleShipping() {
  document.getElementById("shippingField").style.display = document.getElementById("sameShipping")
    .checked
    ? "none"
    : "block";
}
function escapeHtml(s) {
  return String(s).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
}
renderPartyList();
renderTransactions();
