/* Dashboard "Most Used Reports" cards -> exact report names used by reportGroups / selectReport() */
(function () {
  "use strict";
  const MAP = {
    "sale report": "Sale",
    sale: "Sale",
    "all transactions": "All Transactions",
    "daybook report": "Day book",
    "day book": "Day book",
    "party statement": "Party Statement",
  };
  const clean = (t) =>
    String(t || "")
      .replace(/[›»>]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  const nameOf = (a) => a.dataset.reportId || MAP[clean(a.textContent)] || "";
  /* Tag each card with its exact report name (also editable in the HTML later). */
  document.querySelectorAll(".report").forEach((a) => {
    const n = nameOf(a);
    if (n) a.dataset.reportId = n;
  });
  /* Capture phase on document: runs before the old per-card listener, which is then skipped. */
  document.addEventListener(
    "click",
    function (e) {
      const a = e.target.closest && e.target.closest(".report");
      if (!a) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const n = nameOf(a);
      if (!n) {
        if (typeof showToast === "function") showToast("Report not available");
        return;
      }
      openReports(n);
    },
    true,
  );
})();

// Open the genuine WhatsApp Web client; authentication and QR linking stay with WhatsApp.
window.openWhatsAppWeb = function (phone, text) {
  let url = "https://web.whatsapp.com/";
  if (phone) {
    let number = String(phone).replace(/\D/g, "");
    if (number.length === 10) number = "91" + number;
    if (number.length < 8 || number.length > 15) {
      showToast("Add a valid party mobile number first");
      return;
    }
    url =
      "https://web.whatsapp.com/send?phone=" +
      encodeURIComponent(number) +
      (text ? "&text=" + encodeURIComponent(text) : "");
  }
  const tab = window.open(url, "_blank");
  if (tab) tab.opener = null;
  if (!tab) showToast("Allow pop-ups to open WhatsApp Web");
};
window.openPartyWhatsApp = function () {
  const party = (typeof partyData !== "undefined" ? partyData : []).find(
    (p) => p.id === selectedPartyId,
  );
  if (!party) {
    showToast("Select a party first");
    return;
  }
  if (!party.phone) {
    showToast("Add a mobile number for this party first");
    return;
  }
  window.openWhatsAppWeb(party.phone, "Hello " + String(party.name || "").trim() + ",");
};
