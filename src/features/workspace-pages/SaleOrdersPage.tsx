import EstimatesPage from "./EstimatesPage";

export default function SaleOrdersPage() {
  return (
    <EstimatesPage
      resource="sale-orders"
      entryKind="sale-order"
      title="Sale Orders"
      addLabel="Add Sale Order"
      summaryLabel="Total Sale Orders"
    />
  );
}
