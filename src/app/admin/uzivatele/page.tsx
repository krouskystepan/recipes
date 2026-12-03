import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { UsersAdmin } from "@/components/admin/users-admin";

export default async function AdminUsersPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "ADMIN") redirect("/");

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      username: true,
      name: true,
      role: true,
      active: true,
    },
  });

  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl text-foreground">Uživatelé</h1>
      <p className="text-muted-foreground">
        Jen admin může přidávat a spravovat účty.
      </p>
      <UsersAdmin initial={users} />
    </div>
  );
}
