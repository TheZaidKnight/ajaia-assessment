import { redirect } from "next/navigation";
import { DashboardClient } from "@/components/dashboard/DashboardClient";
import { getCurrentUser } from "@/lib/auth";
import { listDocumentsForUser } from "@/lib/documents-server";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { owned, shared } = await listDocumentsForUser(user.id);

  return (
    <DashboardClient
      user={user}
      initialOwned={owned}
      initialShared={shared}
    />
  );
}
