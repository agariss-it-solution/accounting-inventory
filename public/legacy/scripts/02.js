const sidebar = document.getElementById("sidebar");
function toggleQuick() {
  document.getElementById("quickMenu").classList.toggle("show");
  document.getElementById("overflowMenu").classList.remove("show");
}
function toggleOverflow() {
  document.getElementById("overflowMenu").classList.toggle("show");
  document.getElementById("quickMenu").classList.remove("show");
}
const dashboardWidgetOptions = [
  { id: "purchases", name: "Purchases", value: "₹ 0", period: "This Month" },
  { id: "expenses", name: "Expenses", value: "₹ 0" },
  { id: "stock-value", name: "Stock Value", value: "₹ 0" },
  { id: "cash-in-hand", name: "Cash In Hand", value: "₹ 1,000" },
  { id: "bank-balance", name: "Total Bank Balance", value: "₹ 0" },
  {
    id: "low-stock",
    name: "Low Stocks Items",
    value: "View Items Low on Stock",
    href: "#",
  },
];

function getSelectedDashboardWidgets() {
  try {
    const saved = JSON.parse(localStorage.getItem("vf_dashboard_widgets_v2") || "null");
    if (Array.isArray(saved)) {
      return saved.filter((id) => dashboardWidgetOptions.some((item) => item.id === id));
    }
  } catch {}
  return [];
}

let selectedDashboardWidgets = getSelectedDashboardWidgets();

function renderDashboardWidgets() {
  const widgetContainer = document.getElementById("dashboardWidgets");
  const optionContainer = document.getElementById("widgetModalList");
  const emptyState = document.getElementById("dashboardWidgetEmpty");
  if (!widgetContainer || !optionContainer) return;

  widgetContainer.innerHTML = selectedDashboardWidgets
    .map((id) => {
      const item = dashboardWidgetOptions.find((widget) => widget.id === id);
      if (!item) return "";
      const value = item.href
        ? `<a href="${item.href}" onclick="showToast('Opening low stock items'); return false">${item.value}</a>`
        : item.value;
      return `<article class="dashboard-widget-card"><div class="dashboard-widget-heading"><span>${item.name}</span>${item.period ? `<span>${item.period}</span>` : ""}</div><strong class="dashboard-widget-value">${value}</strong></article>`;
    })
    .join("");
  if (emptyState) emptyState.classList.toggle("show", selectedDashboardWidgets.length === 0);

  optionContainer.innerHTML = dashboardWidgetOptions
    .map((item) => {
      const selected = selectedDashboardWidgets.includes(item.id);
      return `<div class="widget-modal-row"><div class="widget-modal-copy">${item.name}<strong>${item.value}</strong></div><button class="widget-modal-toggle ${selected ? "selected" : ""}" type="button" aria-label="${selected ? "Remove" : "Add"} ${item.name}" aria-pressed="${selected}" onclick="toggleDashboardWidget('${item.id}')">${selected ? "−" : "+"}</button></div>`;
    })
    .join("");
}

function toggleDashboardWidget(id) {
  selectedDashboardWidgets = selectedDashboardWidgets.includes(id)
    ? selectedDashboardWidgets.filter((selectedId) => selectedId !== id)
    : [...selectedDashboardWidgets, id];
  localStorage.setItem("vf_dashboard_widgets_v2", JSON.stringify(selectedDashboardWidgets));
  renderDashboardWidgets();
}

function toggleWidgets() {
  const modal = document.getElementById("widgetModalOverlay");
  if (!modal) return;
  const opening = !modal.classList.contains("open");
  modal.classList.toggle("open", opening);
  document.body.classList.toggle("widget-modal-open", opening);
  if (opening) renderDashboardWidgets();
}

function closeWidgetModal(event) {
  if (event.target !== document.getElementById("widgetModalOverlay")) return;
  toggleWidgets();
}

renderDashboardWidgets();
function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
}
function openSearch() {
  document.getElementById("searchModal").classList.add("show");
  setTimeout(() => document.getElementById("searchInput").focus(), 50);
}
function closeSearch() {
  document.getElementById("searchModal").classList.remove("show");
}
document.querySelectorAll(".expandable").forEach((el) =>
  el.addEventListener("click", (e) => {
    e.preventDefault();
    const isOpen = el.nextElementSibling.classList.toggle("open");
    el.classList.toggle("open", isOpen);
    el.setAttribute("aria-expanded", String(isOpen));
  }),
);
document.querySelectorAll(".nav-item:not(.expandable)").forEach((el) =>
  el.addEventListener("click", (e) => {
    e.preventDefault();
    document.querySelectorAll(".nav-item").forEach((n) => n.classList.remove("active"));
    el.classList.add("active");
    showToast(el.dataset.name || el.innerText.trim());
  }),
);
document.addEventListener("click", (e) => {
  if (!e.target.closest(".more-wrap")) {
    document.getElementById("quickMenu").classList.remove("show");
    document.getElementById("overflowMenu").classList.remove("show");
  }
});
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey && e.key.toLowerCase() === "f") {
    e.preventDefault();
    openSearch();
  }
  if (e.ctrlKey && e.key === "Enter") {
    e.preventDefault();
    toggleQuick();
  }
  if (e.key === "Escape") {
    closeSearch();
    document.getElementById("quickMenu").classList.remove("show");
    document.getElementById("overflowMenu").classList.remove("show");
    document.getElementById("widgetModalOverlay").classList.remove("open");
    document.body.classList.remove("widget-modal-open");
  }
});
document.getElementById("rangeSelect").addEventListener("change", (e) => {
  const totals = {
    "This Month": "₹ 1,555",
    "Last Month": "₹ 8,420",
    "Last 7 Days": "₹ 1,555",
    "This Year": "₹ 42,650",
  };
  document.getElementById("salesTotal").textContent = totals[e.target.value];
  showToast("Showing " + e.target.value.toLowerCase() + " sales");
});
