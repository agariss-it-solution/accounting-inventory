"use client";

import { useEffect, useState } from "react";
import SalesReport from "@/features/workspace-pages/SalesReport";
import ReportDataView from "@/features/workspace-pages/ReportDataView";

const reportGroups = [
  {
    title: "Transaction report",
    reports: [
      "Sale",
      "Purchase",
      "Day book",
      "All Transactions",
      "Profit And Loss",
      "Bill Wise Profit",
      "Cash flow",
      "Trial Balance Report",
      "Balance Sheet",
    ],
  },
  {
    title: "Party report",
    reports: [
      "Party Statement",
      "Party wise Profit & Loss",
      "All parties",
      "Party Report By Item",
      "Sale Purchase By Party",
      "Sale Purchase By Party Group",
    ],
  },
  {
    title: "GST reports",
    reports: ["GSTR 1", "GSTR 2", "GSTR 3 B", "GSTR 9", "Sale Summary By HSN", "SAC Report"],
  },
  {
    title: "Item/ Stock report",
    reports: [
      "Stock summary",
      "Item Report By Party",
      "Item Wise Profit And Loss",
      "Item Category Wise Profit And Loss",
      "Low Stock Summary",
      "Stock Detail",
      "Item Detail",
      "Sale/ Purchase Report By Item Category",
      "Stock Summary Report By Item Category",
      "Item Wise Discount",
    ],
  },
  { title: "Business Status", reports: ["Bank Statement", "Discount Report"] },
  {
    title: "Taxes",
    reports: [
      "GST Report",
      "GST Rate Report",
      "Form No. 27EQ",
      "TCS Receivable",
      "TDS Payable",
      "TDS Receivable",
    ],
  },
  {
    title: "Expense report",
    reports: ["Expense", "Expense Category Report", "Expense Item Report"],
  },
  {
    title: "Sale/ Purchase Order report",
    reports: ["Sale/ Purchase Orders", "Sale/ Purchase Order Item"],
  },
  { title: "Loan Accounts", reports: ["Loan Statement"] },
];

export default function Reports() {
  const [selectedReport, setSelectedReport] = useState("");
  const [showTrialBalanceDot, setShowTrialBalanceDot] = useState(true);
  const [reportsReady, setReportsReady] = useState(false);

  useEffect(() => {
    setShowTrialBalanceDot(window.localStorage.getItem("vyaparflow-trial-balance-seen") !== "true");
    const savedReport = window.localStorage.getItem("vyaparflow-active-report");
    const validReports = reportGroups.flatMap((group) => group.reports);
    const requestedReport = new URLSearchParams(window.location.search).get("report");
    const initialReport =
      requestedReport && validReports.includes(requestedReport)
        ? requestedReport
        : savedReport && validReports.includes(savedReport)
          ? savedReport
          : "Sale";
    setSelectedReport(initialReport);
    window.localStorage.setItem("vyaparflow-active-report", initialReport);
    setReportsReady(true);
  }, []);

  function selectReport(report: string) {
    setSelectedReport(report);
    window.localStorage.setItem("vyaparflow-active-report", report);
    if (report === "Trial Balance Report") {
      setShowTrialBalanceDot(false);
      window.localStorage.setItem("vyaparflow-trial-balance-seen", "true");
    }
  }

  return (
    <main
      data-reports-page
      className="flex h-full min-h-0 w-full gap-3 overflow-hidden bg-[#f3f5f8] p-3 text-[#202b38] flex-col overflow-y-auto lg:flex-row lg:overflow-y-hidden [&_table]:text-sm [&_table_thead]:text-sm [&_table_thead]:font-semibold"
    >
      <aside
        data-print-hide
        aria-label="Reports menu"
        className="lg:h-full lg:w-[260px] shrink-0 overflow-y-auto rounded-md border border-[#dce2ea] bg-white shadow-sm max-h-48 w-full lg:max-h-none"
      >
        {reportGroups.map((group) => (
          <section key={group.title} className="py-1">
            <h2 className="m-0 bg-[#29445f] px-3 py-2 text-xs font-bold uppercase tracking-wide text-white">
              {group.title}
            </h2>
            {group.reports.map((report) => (
              <button
                key={report}
                type="button"
                aria-current={selectedReport === report ? "page" : undefined}
                onClick={() => selectReport(report)}
                className={`flex min-h-[36px] w-full items-center border-l-2 px-3 text-left text-sm transition-colors ${selectedReport === report ? "border-[#47698c] bg-[#eef3f8] font-semibold text-[#173659]" : "border-transparent text-[#475569] hover:bg-[#f8fafc]"}`}
              >
                {report}
                {report === "Trial Balance Report" && showTrialBalanceDot && (
                  <span aria-label="New" className="ml-1.5 h-1.5 w-1.5 rounded-full bg-[#991b1b]" />
                )}
              </button>
            ))}
          </section>
        ))}
      </aside>
      <section
        data-report-content
        aria-label={`${selectedReport} report`}
        className="min-w-0 flex-1 overflow-hidden rounded-md border border-[#dce2ea] bg-white shadow-sm min-h-[600px] lg:min-h-0"
      >
        {reportsReady && selectedReport === "Sale" && <SalesReport key="sale-report" kind="sale" />}
        {reportsReady && selectedReport === "Purchase" && (
          <SalesReport key="purchase-report" kind="purchase" />
        )}
        {reportsReady && !["Sale", "Purchase"].includes(selectedReport) && (
          <ReportDataView key={selectedReport} reportName={selectedReport} />
        )}
      </section>
    </main>
  );
}
