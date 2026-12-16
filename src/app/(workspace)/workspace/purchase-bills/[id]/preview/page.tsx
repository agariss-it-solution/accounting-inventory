import InvoicePreview from "@/features/invoices/InvoicePreview";

export default async function PurchaseBillPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <InvoicePreview invoiceId={id} resource="purchase-bills" documentTitle="Purchase Bill" />;
}
