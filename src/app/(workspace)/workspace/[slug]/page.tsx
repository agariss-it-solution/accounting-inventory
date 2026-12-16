import { notFound } from "next/navigation";
export default async function DynamicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  notFound();
}
