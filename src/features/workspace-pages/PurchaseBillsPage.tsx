import SaleInvoicesPage from "./SaleInvoicesPage";

export default function PurchaseBillsPage() {
  return (
    <SaleInvoicesPage
      resource="purchase-bills"
      kind="purchase"
      title="Purchase Bills"
      addLabel="Add Purchase"
    />
  );
}
