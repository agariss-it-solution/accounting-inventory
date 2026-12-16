/* Rebuilds the Reports menu without inline onclick (the old one broke on the quotes
   in selectReport("Profit And Loss")) and wires clicks with one delegated listener. */
(function () {
  "use strict";
  const host = document.getElementById("reportMenu");
  if (!host) return;
  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  const ymd = (d) =>
    d.getFullYear() +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0");
  function markActive() {
    const cur = typeof currentReport !== "undefined" ? currentReport : "";
    host
      .querySelectorAll(".rc-link")
      .forEach((b) => b.classList.toggle("active", b.dataset.report === cur));
  }
  function build() {
    if (typeof reportGroups === "undefined") return;
    host.innerHTML = Object.entries(reportGroups)
      .map(
        ([g, items]) =>
          '<div class="rc-group-title">' +
          esc(g) +
          "</div>" +
          items
            .map(
              (n) =>
                '<button type="button" class="rc-link" data-report="' +
                esc(n) +
                '">' +
                esc(n) +
                "</button>",
            )
            .join(""),
      )
      .join("");
    markActive();
  }
  window.initReports = function () {
    build();
    const f = document.getElementById("reportFrom"),
      t = document.getElementById("reportTo"),
      now = new Date();
    if (f && !f.value) f.value = ymd(new Date(now.getFullYear(), now.getMonth(), 1));
    if (t && !t.value) t.value = ymd(now);
  };
  if (!host.__vfWired) {
    host.__vfWired = true;
    host.addEventListener("click", function (e) {
      const b = e.target.closest(".rc-link");
      if (!b) return;
      e.preventDefault();
      if (typeof selectReport === "function") selectReport(b.dataset.report);
      markActive();
    });
  }
  build();
  /* If the Reports page is already open, make sure something is rendered. */
  const page = document.getElementById("reportsPage");
  if (page && page.classList.contains("active") && typeof renderCurrentReport === "function")
    renderCurrentReport();
})();
