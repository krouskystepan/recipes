import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { auth, signIn } from "@/lib/auth";
import { LoginForm } from "@/components/login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}) {
  const session = await auth();
  const params = await searchParams;
  if (session?.user) {
    redirect(params.callbackUrl || "/");
  }

  async function loginAction(formData: FormData) {
    "use server";
    const username = String(formData.get("username") || "");
    const password = String(formData.get("password") || "");
    const callbackUrl = String(formData.get("callbackUrl") || "/");
    try {
      await signIn("credentials", {
        username,
        password,
        redirectTo: callbackUrl,
      });
    } catch (error) {
      // Successful signIn throws a Next.js redirect — rethrow it.
      if (error instanceof AuthError) {
        redirect(
          `/login?error=CredentialsSignin&callbackUrl=${encodeURIComponent(callbackUrl)}`,
        );
      }
      throw error;
    }
  }

  return (
    <div className="mx-auto mt-12 max-w-md">
      <div className="rounded-2xl border border-border bg-card p-8 shadow-sm">
        <h1 className="font-display text-3xl text-foreground">Recepty</h1>
        <p className="mt-2 text-muted-foreground">
          Přihlášení pro rodinu a přátele
        </p>

        {params.error ? (
          <p className="mt-4 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            Neplatné jméno nebo heslo.
          </p>
        ) : null}

        <LoginForm action={loginAction} callbackUrl={params.callbackUrl || "/"} />
      </div>
    </div>
  );
}
