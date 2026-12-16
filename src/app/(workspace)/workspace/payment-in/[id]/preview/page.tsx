import PaymentReceiptPreview from "@/features/payments/PaymentReceiptPreview";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PaymentReceiptPreview id={id} />;
}
