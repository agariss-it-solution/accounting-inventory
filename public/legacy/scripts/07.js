// Navigation and submodule interaction repair layer.
(function () {
  const routeMap = {
    "Sale Invoice": "sale-invoices",
    "Payment-In": "payment-in",
    "Sale Return": "sale-returns",
    "Sale Order": "sale-orders",
    "Estimate/Quotation": "estimates",
    "Proforma Invoice": "proforma",
    "Delivery Challan": "delivery-challan",
    "Purchase Bill": "purchase-bills",
    "Payment-Out": "payment-out",
    "Purchase Return": "purchase-returns",
    "Purchase Order": "purchase-orders",
    Expenses: "expenses",
  };
  document.querySelectorAll(".quick-link").forEach((a) =>
    a.addEventListener("click", (e) => {
      e.preventDefault();
      const label = a.textContent.replace(/ALT\s*\+.*$/, "").trim();
      const key = routeMap[label];
      if (key) openBatchPage(key);
      else showToast(label + " is not configured yet");
      document.getElementById("quickMenu")?.classList.remove("show");
    }),
  );
  // Add stable active-state and close stale overlays when switching primary pages.
  const originalGoPage = window.goPage;
  window.goPage = function (page) {
    document.getElementById("quickMenu")?.classList.remove("show");
    document.getElementById("overflowMenu")?.classList.remove("show");
    document.querySelectorAll(".nav-item").forEach((n) => n.classList.remove("active"));
    const link = [...document.querySelectorAll(".subnav a")].find(
      (a) => a.dataset.page === page || a.dataset.itemPage === page,
    );
    link?.closest(".subnav")?.previousElementSibling?.classList.add("active");
    if (originalGoPage) originalGoPage(page);
  };
  // Search can navigate to a matching module/report rather than merely showing a toast.
  const search = document.getElementById("searchInput");
  if (search) {
    const run = () => {
      const q = search.value.trim().toLowerCase();
      if (!q) return;
      const all = [...document.querySelectorAll(".subnav a[data-page],.subnav a[data-item-page]")];
      const hit = all.find((a) => a.textContent.trim().toLowerCase().includes(q));
      if (hit) {
        if (hit.dataset.page) goPage(hit.dataset.page);
        else openItemsPage(hit.dataset.itemPage);
        closeSearch();
        return;
      }
      const report = [...document.querySelectorAll(".rc-link")].find((b) =>
        b.dataset.report.toLowerCase().includes(q),
      );
      if (report) {
        openReports(report.dataset.report);
        closeSearch();
        return;
      }
      const batch = Object.entries(routeMap).find(([name]) => name.toLowerCase().includes(q));
      if (batch) {
        openBatchPage(batch[1]);
        closeSearch();
        return;
      }
      showToast("No matching module found");
    };
    search.addEventListener("keydown", (e) => {
      if (e.key === "Enter") run();
    });
    const btn = search.closest(".modal")?.querySelector(".modal-actions .primary");
    if (btn) {
      btn.onclick = () => {
        run();
        closeSearch();
      };
    }
  }
  // Date range filters on transaction list pages are now applied to their own datasets.
  const originalRenderBatch = window.renderBatchPage;
  window.renderBatchPage = function (key) {
    originalRenderBatch(key);
    const page = document.getElementById(key + "-page");
    if (!page) return;
    const selects = page.querySelectorAll(".b-filter select");
    const dates = page.querySelectorAll(".b-filter input[type=date]");
    const apply = () => {
      let rows = vfFirmRows(key);
      const period = selects[0]?.value || "This Month",
        from = dates[0]?.value,
        to = dates[1]?.value;
      const now = new Date();
      let start = from ? new Date(from + "T00:00:00") : null,
        end = to ? new Date(to + "T23:59:59") : null;
      if (!start && period === "Today")
        start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      if (!start && period === "Yesterday") {
        start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
        end = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 23, 59, 59);
      }
      if (!start && period === "Last 7 Days") start = new Date(now.getTime() - 6 * 86400000);
      if (!start && period === "This Month") start = new Date(now.getFullYear(), now.getMonth(), 1);
      if (!start && period === "Last Month") {
        start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
      }
      if (start || end) {
        const filtered = rows.filter((r) => {
          const d = new Date((r.date || "") + "T12:00:00");
          return !isNaN(d) && (!start || d >= start) && (!end || d <= end);
        });
        const table = page.querySelector("#" + key + "-table");
        if (table) {
          const cols = batchTypes[key].columns;
          table.innerHTML = filtered.length
            ? `<table class="b-table"><thead><tr>${cols.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody id="${key}-tbody">${filtered.map((r) => `<tr>${cols.map((c, j) => `<td>${escapeHtml(String(r.cells?.[j] ?? "—"))}</td>`).join("")}</tr>`).join("")}</tbody></table>`
            : '<div class="b-empty">No transactions in this date range.</div>';
        }
      }
    };
    selects[0]?.addEventListener("change", apply);
    dates.forEach((d) => d.addEventListener("change", apply));
  };
})();
