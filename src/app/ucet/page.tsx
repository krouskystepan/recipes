import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { ChangePasswordForm } from "@/components/account/change-password-form";

export default async function AccountPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  return (
    <div className="space-y-4">
      <p className="text-center text-sm text-muted-foreground">
        Přihlášen jako <strong className="text-foreground">{session.user.name}</strong>
      </p>
      <ChangePasswordForm />
    </div>
  );
}
