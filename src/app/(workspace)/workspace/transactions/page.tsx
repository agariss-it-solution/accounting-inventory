import GlobalTransactionSearch from "@/features/search/GlobalTransactionSearch";

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const queryParam = params.q;
  const q = Array.isArray(queryParam) ? queryParam[0] ?? "" : queryParam ?? "";

  return (
    <main className="min-h-full bg-white">
      <GlobalTransactionSearch searchQuery={q} />
    </main>
  );
}
