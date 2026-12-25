import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { listAdminUsers } from "@/lib/admin-users";
import { UsersAdmin } from "@/components/admin/users-admin";

export default async function AdminUsersPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "ADMIN") redirect("/");

  const users = await listAdminUsers();

  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl text-foreground">Uživatelé</h1>
      <p className="text-muted-foreground">
        Jen admin může přidávat a spravovat účty. Aktivita se aktualizuje při
        přihlášení a během používání aplikace.
      </p>
      <UsersAdmin initial={users} currentUserId={session.user.id} />
    </div>
  );
}
