import PaymentReceiptPreview from "@/features/payments/PaymentReceiptPreview";

export default async function PaymentOutPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PaymentReceiptPreview id={id} direction="out" />;
}
