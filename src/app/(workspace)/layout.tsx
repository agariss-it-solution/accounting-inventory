import AppShell from "@/components/layout/AppShell";
import { BusinessProvider } from "@/context/BusinessContext";
import { SearchProvider } from "@/context/SearchContext";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";

export default async function WorkspaceLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const cookieStore = await cookies();
  const requestedEntry = cookieStore.get("vyaparflow-transaction-entry")?.value;
  const initialEntryKind =
    requestedEntry === "sale" || requestedEntry === "purchase" ? requestedEntry : null;
  return (
    <BusinessProvider>
      <SearchProvider>
        <AppShell initialEntryKind={initialEntryKind}>{children}</AppShell>
      </SearchProvider>
    </BusinessProvider>
  );
}
