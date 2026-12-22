/* Agariss Bill Desk keyboard shortcuts: quick-menu Alt+key and entry-screen F-keys */
(function () {
  const by = (id) => document.getElementById(id);
  const isOn = (id) => !!by(id)?.classList.contains("active");
  const altMap = {
    KeyS: "sale-invoices",
    KeyP: "purchase-bills",
    KeyI: "payment-in",
    KeyO: "payment-out",
    KeyR: "sale-returns",
    KeyL: "purchase-returns",
    KeyF: "sale-orders",
    KeyG: "purchase-orders",
    KeyM: "estimates",
    KeyK: "proforma",
    KeyD: "delivery-challan",
    KeyE: "expenses",
  };
  function runQuick(key) {
    by("quickMenu")?.classList.remove("show");
    by("overflowMenu")?.classList.remove("show");
    openBatchPage(key);
    batchAdd(key);
  }
  function focusParty(id) {
    const bw = by(id + "Btn");
    if (bw) {
      bw.focus();
      return;
    }
    const el = by(id);
    if (!el) return;
    el.focus();
    try {
      el.showPicker && el.showPicker();
    } catch (_) {}
  }
  document.addEventListener("keydown", (e) => {
    if (by("vfAuthGate")?.classList.contains("show")) return;
    if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && altMap[e.code]) {
      e.preventDefault();
      runQuick(altMap[e.code]);
      return;
    }
    if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || !/^F(3|6|8|9|11|12)$/.test(e.key))
      return;
    const sale = isOn("saleEntry"),
      purchase = !sale && isOn("purchaseEntry");
    if (!sale && !purchase) return;
    e.preventDefault();
    if (sale) {
      if (e.key === "F3") changeLastItem("discount");
      else if (e.key === "F6") changeLastItem("unit");
      else if (e.key === "F8") entryPrompt("Additional Charges");
      else if (e.key === "F9") entryPrompt("Bill Discount");
      else if (e.key === "F11") focusParty("entryParty");
      else if (e.key === "F12") entryPrompt("Remarks");
    } else {
      if (e.key === "F3") changePurchaseLast("discount");
      else if (e.key === "F6") changePurchaseLast("unit");
      else if (e.key === "F8") purchasePrompt("Additional Charges");
      else if (e.key === "F9") purchasePrompt("Bill Discount");
      else if (e.key === "F11") focusParty("purchaseParty");
      else if (e.key === "F12") purchasePrompt("Remarks");
    }
  });
})();
