import ExpensesPage from "@/features/workspace-pages/ExpensesPage";
import { cookies } from "next/headers";

export default async function Page({ searchParams }: { searchParams: Promise<{ expenseEntry?: string | string[] }> }) {
  const params = await searchParams;
  const queryEntry = Array.isArray(params.expenseEntry) ? params.expenseEntry[0] : params.expenseEntry;
  const cookieStore = await cookies();
  const cookieEntry = cookieStore.get("vyaparflow-expense-entry")?.value;
  let initialBusiness: { id: string; name?: string; firms?: { id: string; name: string }[] } | null = null;
  try {
    const cachedBusiness = cookieStore.get("vyaparflow-expense-business")?.value;
    if (cachedBusiness) initialBusiness = JSON.parse(decodeURIComponent(cachedBusiness));
  } catch {
    initialBusiness = null;
  }
  const requestedEntry = queryEntry || cookieEntry || "";
  return <ExpensesPage initialExpenseEntry={requestedEntry || ""} initialBusiness={initialBusiness} />;
}
