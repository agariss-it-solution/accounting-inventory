import EstimatesPage from "./EstimatesPage";

export default function ProformaInvoicesPage() {
  return (
    <EstimatesPage
      resource="proforma-invoices"
      entryKind="proforma"
      title="Proforma Invoice"
      addLabel="Add Proforma"
      summaryLabel="Total Proforma Invoices"
    />
  );
}
